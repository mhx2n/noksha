#!/usr/bin/env bash
# Save all local changes as a commit and push them to your GitHub repo.
#
# Run from the project folder:
#   tools/push-github.sh                      (uses the default message)
#   tools/push-github.sh "Added a new cover"  (your own message)
#
# It needs two things:
#   GITHUB_REPO   your repo address, for example https://github.com/USERNAME/noksha.git
#   GITHUB_TOKEN  a GitHub personal access token with "repo" access
# If they are not set, the script asks for them. The token is never saved.
set -euo pipefail
cd "$(dirname "$0")/.."

MSG="${1:-Update site files}"

# --- 1. Find the GitHub repo address -------------------------------------
if [ -z "${GITHUB_REPO:-}" ]; then
  if git remote get-url origin >/dev/null 2>&1; then
    GITHUB_REPO="$(git remote get-url origin)"
  else
    read -r -p "GitHub repo URL (https://github.com/USERNAME/REPO.git): " GITHUB_REPO
  fi
fi
case "$GITHUB_REPO" in
  https://*.git) ;;
  https://*) GITHUB_REPO="$GITHUB_REPO.git" ;;
esac

if ! git remote get-url origin >/dev/null 2>&1; then
  git remote add origin "$GITHUB_REPO"
elif [ "$(git remote get-url origin)" != "$GITHUB_REPO" ]; then
  git remote set-url origin "$GITHUB_REPO"
fi

# --- 2. Save local changes as one commit ---------------------------------
git add -A
if git diff --cached --quiet; then
  echo "No file changed since the last commit."
else
  git -c user.name="${GIT_AUTHOR_NAME:-Noksha Project}" \
      -c user.email="${GIT_AUTHOR_EMAIL:-noksha@users.noreply.github.com}" \
      commit -q -F - <<EOF
$MSG

🤖 Generated with Freebuff
Co-Authored-By: Freebuff <noreply@freebuff.com>
EOF
  echo "Saved a commit: $MSG"
fi

# --- 3. Push to the "main" branch on GitHub ------------------------------
if [ -z "${GITHUB_TOKEN:-}" ]; then
  read -r -s -p "GitHub token (typing stays hidden): " GITHUB_TOKEN
  echo
fi
export GITHUB_TOKEN

echo "Pushing to $GITHUB_REPO ..."
if ! git -c credential.helper='!f() { echo username=x-access-token; echo "password=${GITHUB_TOKEN}"; }; f' \
     push -u origin HEAD:main; then
  echo
  echo "Push failed. Check these:"
  echo "  1. The GitHub repo exists and is empty (no README or .gitignore was added)."
  echo "  2. The token is right and has \"repo\" access."
  echo "  3. Your internet connection works."
  exit 1
fi

# Let a plain "git push" work from now on.
git config push.default upstream
echo "Done. GitHub now has the latest files."
