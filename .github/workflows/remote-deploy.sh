#!/usr/bin/env bash
# remote-deploy.sh
# Usage (remote): ./remote-deploy.sh myapp.zip
set -euo pipefail

# Accept a ZIP filename or path. If relative, try current working dir then DEPLOY_BASE_DIR.
ZIP_FILE="${1:-myapp.zip}"
# If DEPLOY_BASE_DIR is set externally use it, otherwise default to the current working directory
DEPLOY_BASE_DIR="${DEPLOY_BASE_DIR:-$(pwd)}"
TIMESTAMP="$(date +%s)"
RELEASE_DIR="${DEPLOY_BASE_DIR}/releases/${TIMESTAMP}"
LOG_FILE="${RELEASE_DIR}/deploy.log"

# Ensure base dirs exist
mkdir -p "${RELEASE_DIR}"

# Resolve ZIP path: allow absolute path, or look in current dir, then in DEPLOY_BASE_DIR
resolve_zip_path() {
  local candidate
  # absolute path
  if [[ "${ZIP_FILE}" = /* ]]; then
    if [ -f "${ZIP_FILE}" ]; then
      echo "${ZIP_FILE}"
      return 0
    else
      return 1
    fi
  fi

  # relative to current working directory (where script is executed)
  candidate="$(pwd)/${ZIP_FILE}"
  if [ -f "${candidate}" ]; then
    echo "${candidate}"
    return 0
  fi

  # relative to DEPLOY_BASE_DIR
  candidate="${DEPLOY_BASE_DIR}/${ZIP_FILE}"
  if [ -f "${candidate}" ]; then
    echo "${candidate}"
    return 0
  fi

  return 1
}

ZIP_PATH=""
if ! ZIP_PATH=$(resolve_zip_path); then
  echo "[ERROR] Could not find ZIP file '${ZIP_FILE}' in current dir or DEPLOY_BASE_DIR ('${DEPLOY_BASE_DIR}')." >&2
  exit 1
fi

{
  echo "Starting deploy at $(date -u)"
  echo "Using DEPLOY_BASE_DIR=${DEPLOY_BASE_DIR}"
  echo "Unzipping ${ZIP_PATH} to ${RELEASE_DIR}"
  unzip -o "${ZIP_PATH}" -d "${RELEASE_DIR}" || (echo "unzip failed"; exit 1)
  # If there's a deploy script inside artifact, run it (non-blocking failure)
  if [ -f "${RELEASE_DIR}/deploy.sh" ]; then
    echo "Found deploy.sh, running..."
    bash "${RELEASE_DIR}/deploy.sh" || echo "deploy.sh failed"
  fi

  # Update symlink to current
  ln -sfn "${RELEASE_DIR}" "${DEPLOY_BASE_DIR}/current"
  echo "${TIMESTAMP}" > "${DEPLOY_BASE_DIR}/last_release.txt"
  # Also write a file named last_release.txt at repository deploy path for workflow retrieval
  echo "${TIMESTAMP}" > "${DEPLOY_BASE_DIR}/last_release.txt"

  # Try to restart systemd unit if present
  if command -v systemctl >/dev/null 2>&1 && systemctl list-units --type=service --full | grep -q myapp.service; then
    echo "Restarting myapp.service"
    sudo systemctl restart myapp.service || echo "systemctl restart failed"
  fi

  echo "Deploy finished at $(date -u)"
} > "${LOG_FILE}" 2>&1 || (echo "Writing deploy log failed"; exit 1)
# Keep deploy log permission readable
chmod 644 "${LOG_FILE}"
# Also write a copy of last release info outside current for workflow to fetch
echo "${TIMESTAMP}" > "${DEPLOY_BASE_DIR}/last_release.txt"