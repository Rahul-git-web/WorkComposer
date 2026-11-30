# Redeploy WorkComposer to the server from PowerShell.
# Usage: .\scripts\deploy.ps1 [git-ref]
#
# Runs scripts/deploy.sh with Git Bash. Plain `bash` on Windows usually resolves
# to WSL, which does not have your Windows SSH keys.

$ErrorActionPreference = 'Stop'

$gitBash = Join-Path $env:ProgramFiles 'Git\bin\bash.exe'
if (-not (Test-Path $gitBash)) {
    throw "Git Bash not found at $gitBash. Install Git for Windows or run scripts/deploy.sh from Git Bash."
}

$script = Join-Path $PSScriptRoot 'deploy.sh'
& $gitBash $script @args
exit $LASTEXITCODE
