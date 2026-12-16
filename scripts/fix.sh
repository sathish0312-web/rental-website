#!/usr/bin/env bash
set -euo pipefail

BUG_NAME="${1:-}"
if [[ -z "$BUG_NAME" || ! "$BUG_NAME" =~ ^[a-z0-9][a-z0-9._-]*$ ]]; then
  echo "Usage: bash scripts/fix.sh <bug-name>"
  echo "Use a lowercase slug, for example: bash scripts/fix.sh checkout-error"
  exit 1
fi

REPO_ROOT="$(git rev-parse --show-toplevel)"
cd "$REPO_ROOT"

if [[ -n "$(git status --porcelain --untracked-files=all)" ]]; then
  echo "Refusing to start: commit, stash, or remove existing worktree changes first."
  git status --short
  exit 1
fi

BASE_REF="$(git symbolic-ref --quiet refs/remotes/origin/HEAD || true)"
BASE_BRANCH="${BASE_REF#refs/remotes/origin/}"
if [[ -z "$BASE_REF" || "$BASE_BRANCH" == "$BASE_REF" ]]; then
  BASE_BRANCH="$(git ls-remote --symref origin HEAD | sed -n 's|^ref: refs/heads/||p' | head -n 1)"
fi
if [[ -z "$BASE_BRANCH" ]]; then
  echo "Could not determine origin's default branch."
  exit 1
fi

FIX_BRANCH="fix/$BUG_NAME"
if git show-ref --verify --quiet "refs/heads/$FIX_BRANCH"; then
  echo "Local branch already exists: $FIX_BRANCH"
  exit 1
fi
if git ls-remote --exit-code --heads origin "refs/heads/$FIX_BRANCH" >/dev/null 2>&1; then
  echo "Remote branch already exists: $FIX_BRANCH"
  exit 1
fi

echo "Syncing origin/$BASE_BRANCH..."
git fetch origin "$BASE_BRANCH"

echo "Creating $FIX_BRANCH from origin/$BASE_BRANCH..."
git switch --create "$FIX_BRANCH" "origin/$BASE_BRANCH"

echo "Fix the issue in VS Code. Press Enter when ready to run checks."
read -r

echo "Running typecheck..."
npm run typecheck

echo "Running lint..."
npm run lint

echo "Running tests..."
npm test

echo "Running production build..."
npm run build

echo
echo "Checks passed. Review the changes below."
git status --short
git --no-pager diff --stat
echo
echo "Stage only the intended files in another terminal, then press Enter."
read -r

if git diff --cached --quiet; then
  echo "No staged changes found; nothing will be committed or pushed."
  exit 1
fi

git diff --cached --check
if ! git diff --quiet || [[ -n "$(git ls-files --others --exclude-standard)" ]]; then
  echo "Unstaged or untracked changes remain. Stage the intended files and retry."
  git status --short
  exit 1
fi

git --no-pager diff --cached --stat
git commit -m "fix: $BUG_NAME"
git push --set-upstream origin "$FIX_BRANCH"

echo
echo "Fix branch pushed: $FIX_BRANCH"
echo "Open a pull request into $BASE_BRANCH after review."
echo "No files were deleted, and the base branch was not changed."
