#!/usr/bin/env bash
# Phone-friendly, non-force upload of the v82 Pages package to the existing Bitbucket repository.
set -euo pipefail

package_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
target_dir="${HOME}/willowmere-bitbucket-upload-worktree"
remote_url="https://x-bitbucket-api-token-auth@bitbucket.org/willowm/willowm.bitbucket.io.git"

for required_file in \
  "${package_dir}/index.html" \
  "${package_dir}/village-2d/index.html" \
  "${package_dir}/combat/index.html" \
  "${package_dir}/dist/index.html" \
  "${package_dir}/dist/assets/willowmere-overworld-theme.mp3" \
  "${package_dir}/migration-source/package.json"; do
  if [[ ! -f "${required_file}" ]]; then
    printf 'ERROR: This package is incomplete: %s\n' "${required_file}" >&2
    exit 1
  fi
done

if ! command -v git >/dev/null 2>&1; then
  printf 'ERROR: Git is missing. In Termux run: pkg install git\n' >&2
  exit 1
fi

if [[ -e "${target_dir}" ]]; then
  printf 'STOP: %s already exists. Nothing changed. Ask for help before retrying.\n' "${target_dir}" >&2
  exit 1
fi

printf '\nCloning the EXISTING public repository...\n'
git clone --branch main -- "${remote_url}" "${target_dir}"

if [[ -f "${target_dir}/index.html" || -d "${target_dir}/village-2d" || -d "${target_dir}/dist" ]]; then
  printf 'STOP: This repository already contains game files. No upload attempted, to protect newer changes.\n' >&2
  exit 1
fi

printf '\nCopying complete v82 source and public website files...\n'
cp -a -- "${package_dir}/." "${target_dir}/"
cd -- "${target_dir}"
git add -A

if git diff --cached --quiet; then
  printf 'Nothing new to commit.\n'
  exit 0
fi

git -c user.name='Willowmere Migration' \
    -c user.email='willowmere-migration@local.invalid' \
    commit -m 'Import Willowmere Site v82 (source d17b236f)'

printf '\nPushing to Bitbucket. Enter your API TOKEN at the password prompt.\n'
printf 'Do not paste or send your token to an assistant.\n\n'
GIT_TERMINAL_PROMPT=1 git -c credential.helper= push origin HEAD:main

printf '\nUpload complete. Check https://willowm.bitbucket.io\n'
