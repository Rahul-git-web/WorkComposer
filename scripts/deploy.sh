#!/usr/bin/env bash
# Redeploy WorkComposer (backend + dashboard) on the cPanel server.
#
# Usage (Git Bash):   scripts/deploy.sh [git-ref]        default: origin/main
#        (PowerShell): .\scripts\deploy.ps1 [git-ref]
#
# The server runs a git clone at /home/workcomposer/wc_project as the
# `workcomposer` user (own nvm Node + PM2, started on boot by the
# pm2-workcomposer systemd service). This script logs in as that user, fetches
# from GitHub, checks out the requested commit on `main`, reinstalls
# dependencies only when a lockfile changed, applies Prisma migrations,
# rebuilds the dashboard, restarts both PM2 apps and checks the site.
#
# The commit must already be pushed to GitHub: the server pulls it from there.
# Untracked server-only files (.env files, uploads/, node_modules, .next) are
# never touched.
#
# Overridable via environment: DEPLOY_HOST, DEPLOY_PORT, DEPLOY_URL, DEPLOY_VHOST_IP

set -euo pipefail

DEPLOY_HOST="${DEPLOY_HOST:-workcomposer@185.220.63.56}"
DEPLOY_PORT="${DEPLOY_PORT:-2020}"
DEPLOY_URL="${DEPLOY_URL:-https://workcomposer.mydevsystems.com}"
REF="${1:-origin/main}"

REPO_ROOT="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
cd "$REPO_ROOT"

log() { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }
die() { printf '\033[1;31mError: %s\033[0m\n' "$*" >&2; exit 1; }
# Drop OpenSSH's post-quantum key-exchange warning from remote stderr.
quiet_ssh_warnings() { grep -v -E 'post-quantum|store now, decrypt later|server may need to be upgraded' || true; }

# --- Pre-flight -------------------------------------------------------------
git fetch -q origin
COMMIT="$(git rev-parse --verify "${REF}^{commit}")" || die "unknown git ref: $REF"
SHORT="$(git rev-parse --short "$COMMIT")"
SUBJECT="$(git log -1 --format=%s "$COMMIT")"

if [[ -z "$(git branch -r --contains "$COMMIT" 2>/dev/null)" ]]; then
  die "$SHORT is not on GitHub yet; push it first (the server pulls from origin)."
fi

log "Deploying $SHORT \"$SUBJECT\" to $DEPLOY_HOST:$DEPLOY_PORT"

# --- Remote update, build & restart -----------------------------------------
ssh -o BatchMode=yes -o ConnectTimeout=15 -p "$DEPLOY_PORT" "$DEPLOY_HOST" \
  "COMMIT='$COMMIT' bash -s" 2> >(quiet_ssh_warnings >&2) <<'REMOTE'
set -euo pipefail
export NVM_DIR="$HOME/.nvm"
. "$NVM_DIR/nvm.sh" >/dev/null
export NEXT_TELEMETRY_DISABLED=1

REPO="$HOME/wc_project"
BACKEND="$REPO/WorkComposer Backend"
DASHBOARD="$REPO/Workcomposer Dashboard"
step() { printf '\n--- %s\n' "$*"; }

cd "$REPO"
step "Updating git checkout"
if [[ -n "$(git status --porcelain --untracked-files=no)" ]]; then
  git status --short --untracked-files=no
  echo "The server checkout has local edits to tracked files; commit or discard them first." >&2
  exit 1
fi
PREVIOUS="$(git rev-parse HEAD)"
git fetch -q origin
git checkout -q -B main "$COMMIT"
git branch -q --set-upstream-to=origin/main main
echo "$(git rev-parse --short "$PREVIOUS") -> $(git log -1 --format='%h %s')"

changed() { [[ "$PREVIOUS" != "$COMMIT" ]] && ! git diff --quiet "$PREVIOUS" "$COMMIT" -- "$1"; }

step "Backend: dependencies, Prisma client, migrations"
cd "$BACKEND"
[[ -f .env ]] || { echo "Missing $BACKEND/.env" >&2; exit 1; }
if changed "WorkComposer Backend/package-lock.json" || [[ ! -d node_modules ]]; then
  npm ci --no-audit --no-fund --loglevel=error
else
  echo "package-lock.json unchanged; skipping npm ci"
fi
npx prisma generate 2>&1 | grep -E 'Generated|rror' || true
npx prisma migrate deploy 2>&1 | grep -v -E '^\s*$|pris\.ly|Prisma schema loaded|Datasource' || true

step "Dashboard: dependencies and production build"
cd "$DASHBOARD"
[[ -f .env.production.local ]] || { echo "Missing $DASHBOARD/.env.production.local" >&2; exit 1; }
if changed "Workcomposer Dashboard/package-lock.json" || [[ ! -d node_modules ]]; then
  npm ci --no-audit --no-fund --loglevel=error
else
  echo "package-lock.json unchanged; skipping npm ci"
fi
npm run build > "$HOME/dashboard-build.log" 2>&1 || {
  tail -n 40 "$HOME/dashboard-build.log"
  echo "Dashboard build failed; apps were NOT restarted. Full log: ~/dashboard-build.log" >&2
  echo "To roll back: scripts/deploy.sh $(git -C "$REPO" rev-parse --short "$PREVIOUS")" >&2
  exit 1
}
grep -E 'Compiled|Generating static pages.*in' "$HOME/dashboard-build.log" || true

step "Restarting PM2 apps"
pm2 restart workcomposer-backend workcomposer-dashboard --update-env >/dev/null
pm2 save >/dev/null
sleep 8
pm2 jlist | node -e '
  let bad = 0;
  const apps = JSON.parse(require("fs").readFileSync(0, "utf8"))
    .filter(a => a.name.startsWith("workcomposer-"));
  for (const a of apps) {
    console.log(`${a.name}: ${a.pm2_env.status} (restarts: ${a.pm2_env.restart_time})`);
    if (a.pm2_env.status !== "online") bad++;
  }
  process.exit(bad || apps.length !== 2 ? 1 : 0);
' || { echo "An app is not online; check: pm2 logs workcomposer-backend" >&2; exit 1; }
REMOTE

# --- Health check -----------------------------------------------------------
# Run on the server against Apache directly: Imunify360 WebShield in front of
# the public IP may answer outside clients with a bot-check page instead.
log "Health check: $DEPLOY_URL (via the server's Apache)"
HOSTNAME_ONLY="${DEPLOY_URL#https://}"
if ! ssh -o BatchMode=yes -o ConnectTimeout=15 -p "$DEPLOY_PORT" "$DEPLOY_HOST" \
  "URL='$DEPLOY_URL' HOSTNAME_ONLY='$HOSTNAME_ONLY' VHOST_IP='${DEPLOY_VHOST_IP:-}' bash -s" 2> >(quiet_ssh_warnings >&2) <<'REMOTE'
set -uo pipefail
# Apache's vhosts listen on the server's private address (NAT behind the public IP).
[[ -n "$VHOST_IP" ]] || VHOST_IP="$(hostname -I | awk '{print $1}')"
ok=1
check() {
  local path="$1" expected="$2" code
  code="$(curl -s -o /dev/null -m 20 --resolve "$HOSTNAME_ONLY:443:$VHOST_IP" -w '%{http_code}' "$URL$path")"
  printf '  %-45s %s (expected %s)\n' "$path" "$code" "$expected"
  [[ "$code" == "$expected" ]] || ok=0
}
check "/" 200
check "/api/auth/me" 401
check "/socket.io/?EIO=4&transport=polling" 200
[[ "$ok" == 1 ]]
REMOTE
then
  die "deployed $SHORT, but the health check failed. Inspect with: ssh -p $DEPLOY_PORT $DEPLOY_HOST 'pm2 logs workcomposer-backend --lines 50'"
fi

log "Deployed $SHORT successfully"
