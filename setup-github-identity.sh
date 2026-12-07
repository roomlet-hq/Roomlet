#!/usr/bin/env bash
# Makes commits and pushes in THIS repo use the roomlet-hq GitHub account.
# Run once from the project root:  bash setup-github-identity.sh
set -euo pipefail

GH_USER="roomlet-hq"
GH_REPO="Roomlet"                       # change if the repo has another name
GH_EMAIL="${1:-}"                       # pass your GitHub noreply email, see below

if [ -z "$GH_EMAIL" ]; then
  echo "Usage: bash setup-github-identity.sh <email>"
  echo "Use the noreply address from GitHub > Settings > Emails,"
  echo "e.g. 12345678+roomlet-hq@users.noreply.github.com"
  exit 1
fi

[ -d .git ] || git init -b main

# Repo-local only (no --global), so other projects keep their own account.
git config user.name  "$GH_USER"
git config user.email "$GH_EMAIL"

# Ignore any global credential helper for this repo and ask for the right account.
git config credential.useHttpPath true
git config credential."https://github.com".username "$GH_USER"

# Remote: HTTPS with the username embedded, so pushes always use roomlet-hq.
URL="https://${GH_USER}@github.com/${GH_USER}/${GH_REPO}.git"
if git remote get-url origin >/dev/null 2>&1; then
  git remote set-url origin "$URL"
else
  git remote add origin "$URL"
fi

echo "Done. This repo now commits as $GH_USER <$GH_EMAIL> and pushes to:"
git remote -v
