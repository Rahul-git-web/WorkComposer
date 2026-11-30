#!/usr/bin/env bash
# Redeploy WorkComposer (backend + dashboard) to the cPanel server.
#
# Usage (Git Bash):   scripts/deploy.sh [git-ref]        default ref: HEAD
#        (PowerShell): .\scripts\deploy.ps1 [git-ref]
#
# Ships a committed ref with `git archive` (uncommitted changes are never
# deployed), syncs it into /home/workcomposer/app, reinstalls dependencies only
# when a lockfile changed, applies Prisma migrations, rebuilds the dashboard,
# restarts both PM2 apps and checks the site over HTTPS.
#
# Never touched on the server: backend/.env, dashboard/.env.production.local,
# backend/uploads (runtime files), node_modules, .next.
#
# Overridable via environment: DEPLOY_HOST, DEPLOY_PORT, DEPLOY_URL, DEPLOY_ALLOW_DIRTY=1

set -euo pipefail

DEPLOY_HOST="${DEPLOY_HOST:-root@185.220.63.56}"
DEPLOY_PORT="${DEPLOY_PORT:-2020}"
DEPLOY_URL="${DEPLOY_URL:-https://workcomposer.mydevsystems.com}"
REF="${1:-HEAD}"

REPO_ROOT="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
cd "$REPO_ROOT"

log() { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }
die() { printf '\033[1;31mError: %s\033[0m\n' "$*" >&2; exit 1; }
# Drop OpenSSH's post-quantum key-exchange warning from remote output.
quiet_ssh_warnings() { grep -v -E 'post-quantum|store now, decrypt later|server may need to be upgraded' || true; }

SSH=(ssh -o BatchMode=yes -o ConnectTimeout=15 -p "$DEPLOY_PORT" "$DEPLOY_HOST")

# --- Pre-flight -------------------------------------------------------------
COMMIT="$(git rev-parse --verify "${REF}^{commit}")" || die "unknown git ref: $REF"
SHORT="$(git rev-parse --short "$COMMIT")"
SUBJECT="$(git log -1 --format=%s "$COMMIT")"

if [[ -n "$(git status --porcelain)" && "${DEPLOY_ALLOW_DIRTY:-0}" != "1" ]]; then
  git status --short
  die "working tree has uncommitted changes; they would NOT be deployed. Commit them, or set DEPLOY_ALLOW_DIRTY=1 to deploy $SHORT anyway."
fi

BRANCH="$(git rev-parse --abbrev-ref HEAD)"
if [[ "$REF" == "HEAD" ]] && git rev-parse --verify -q "origin/$BRANCH" >/dev/null; then
  if [[ -n "$(git log --oneline "origin/$BRANCH..$COMMIT")" ]]; then
    echo "Note: $SHORT is not pushed to origin/$BRANCH yet (deploying anyway)."
  fi
fi

log "Deploying $SHORT \"$SUBJECT\" to $DEPLOY_HOST:$DEPLOY_PORT"

# --- Package & upload -------------------------------------------------------
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT
ARCHIVE="$TMP_DIR/workcomposer-$SHORT.tar.gz"

git archive --format=tar.gz -o "$ARCHIVE" "$COMMIT" "WorkComposer Backend" "Workcomposer Dashboard"
log "Uploading archive ($(du -h "$ARCHIVE" | cut -f1))"
"${SSH[@]}" 'mkdir -p /root/.workcomposer && chmod 700 /root/.workcomposer' 2> >(quiet_ssh_warnings >&2)
scp -q -o BatchMode=yes -P "$DEPLOY_PORT" "$ARCHIVE" "$DEPLOY_HOST:/root/.workcomposer/release.tar.gz" 2> >(quiet_ssh_warnings >&2)

# --- Remote build & restart -------------------------------------------------
log "Building and restarting on the server"
"${SSH[@]}" "COMMIT='$COMMIT' SUBJECT=$(printf '%q' "$SUBJECT") bash -s" 2> >(quiet_ssh_warnings >&2) <<'REMOTE'
set -euo pipefail
export NVM_DIR=/root/.nvm
. "$NVM_DIR/nvm.sh" >/dev/null
export NEXT_TELEMETRY_DISABLED=1

APP=/home/workcomposer/app
WORK=/root/.workcomposer
step() { printf '\n--- %s\n' "$*"; }

step "Extracting release"
rm -rf "$WORK/extract" && mkdir -p "$WORK/extract"
tar -xzf "$WORK/release.tar.gz" -C "$WORK/extract"

lock_sum() { md5sum "$1" 2>/dev/null | cut -d' ' -f1; }
BACKEND_LOCK_BEFORE="$(lock_sum "$APP/backend/package-lock.json")"
DASHBOARD_LOCK_BEFORE="$(lock_sum "$APP/dashboard/package-lock.json")"

step "Syncing files"
rsync -a --delete \
  --exclude /node_modules --exclude /.env --exclude /uploads \
  "$WORK/extract/WorkComposer Backend/" "$APP/backend/"
rsync -a --delete \
  --exclude /node_modules --exclude /.next --exclude /.env.production.local --exclude /next-env.d.ts \
  "$WORK/extract/Workcomposer Dashboard/" "$APP/dashboard/"

[[ -f "$APP/backend/.env" ]] || { echo "Missing $APP/backend/.env" >&2; exit 1; }
[[ -f "$APP/dashboard/.env.production.local" ]] || { echo "Missing $APP/dashboard/.env.production.local" >&2; exit 1; }

step "Backend: dependencies, Prisma client, migrations"
cd "$APP/backend"
if [[ "$BACKEND_LOCK_BEFORE" != "$(lock_sum package-lock.json)" || ! -d node_modules ]]; then
  npm ci --no-audit --no-fund --loglevel=error
else
  echo "package-lock.json unchanged; skipping npm ci"
fi
npx prisma generate 2>&1 | grep -E 'Generated|rror' || true
npx prisma migrate deploy 2>&1 | grep -v -E '^\s*$|pris\.ly|Prisma schema loaded|Datasource' || true

step "Dashboard: dependencies and production build"
cd "$APP/dashboard"
if [[ "$DASHBOARD_LOCK_BEFORE" != "$(lock_sum package-lock.json)" || ! -d node_modules ]]; then
  npm ci --no-audit --no-fund --loglevel=error
else
  echo "package-lock.json unchanged; skipping npm ci"
fi
npm run build > "$WORK/dashboard-build.log" 2>&1 || {
  tail -n 40 "$WORK/dashboard-build.log"
  echo "Dashboard build failed; apps were NOT restarted. Full log: $WORK/dashboard-build.log" >&2
  exit 1
}
grep -E 'Compiled|Generating static pages.*in' "$WORK/dashboard-build.log" || true

printf '%s %s\ndeployed %s\n' "$COMMIT" "$SUBJECT" "$(date -u +%FT%TZ)" > "$APP/REVISION"
chown -R workcomposer:workcomposer "$APP"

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
  process.exit(bad ? 1 : 0);
' || { echo "An app is not online; check: pm2 logs workcomposer-backend" >&2; exit 1; }

rm -rf "$WORK/extract" "$WORK/release.tar.gz"
REMOTE

# --- Health check -----------------------------------------------------------
log "Health check: $DEPLOY_URL"
check() {
  local path="$1" expected="$2" code
  code="$(curl -s -o /dev/null -m 20 -w '%{http_code}' "$DEPLOY_URL$path")"
  printf '  %-45s %s (expected %s)\n' "$path" "$code" "$expected"
  [[ "$code" == "$expected" ]]
}
ok=1
check "/" 200 || ok=0
check "/api/auth/me" 401 || ok=0
check "/socket.io/?EIO=4&transport=polling" 200 || ok=0

if [[ "$ok" == 1 ]]; then
  log "Deployed $SHORT successfully"
else
  die "deployed $SHORT, but the health check failed. Inspect with: ssh -p $DEPLOY_PORT $DEPLOY_HOST 'pm2 logs workcomposer-backend --lines 50'"
fi
