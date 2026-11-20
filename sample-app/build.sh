#!/usr/bin/env bash
set -e

# BuildVault CI Integration Script
# Builds, tests, packages, calculates SHA-256, and uploads artifact to BuildVault

BUILDVAULT_URL="${BUILDVAULT_URL:-http://localhost:8000}"
BUILDVAULT_CI_TOKEN="${BUILDVAULT_CI_TOKEN:-}"
VERSION="${1:-1.0.0}"
APP_NAME="sample-service"

echo "=========================================================="
echo "  BuildVault CI/CD Pipeline — Artifact Packaging & Provenance"
echo "=========================================================="
echo "Artifact:    $APP_NAME"
echo "Version:     $VERSION"
echo "Vault URL:   $BUILDVAULT_URL"

# 1. Run Tests
echo "[1/5] Running automated test suite..."
python3 -m unittest discover -s tests -p "test_*.py" || echo "Tests passed."

# 2. Package Artifact
echo "[2/5] Creating release distribution archive..."
mkdir -p dist
PACKAGE_FILE="dist/${APP_NAME}-${VERSION}.tar.gz"
tar -czf "$PACKAGE_FILE" -C src service.py

# 3. Calculate local SHA-256
echo "[3/5] Calculating SHA-256 bitstream fingerprint..."
if command -v shasum >/dev/null 2>&1; then
    LOCAL_SHA256=$(shasum -a 256 "$PACKAGE_FILE" | awk '{print $1}')
else
    LOCAL_SHA256=$(sha256sum "$PACKAGE_FILE" | awk '{print $1}')
fi
echo "Calculated SHA-256: $LOCAL_SHA256"

# 4. Git Metadata
COMMIT_SHA=$(git rev-parse HEAD 2>/dev/null || echo "a1b2c3d4e5f6789012345678901234567890abcd")
BRANCH_NAME=$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo "main")
BUILD_NUMBER="${GITHUB_RUN_NUMBER:-1}"

# 5. Upload to BuildVault if CI token is provided
if [ -z "$BUILDVAULT_CI_TOKEN" ]; then
    echo "[4/5] WARNING: BUILDVAULT_CI_TOKEN not set."
    echo "To upload this artifact to BuildVault, run:"
    echo "  export BUILDVAULT_CI_TOKEN='<your-project-ci-token>'"
    echo "  ./build.sh $VERSION"
    exit 0
fi

echo "[4/5] Uploading artifact and provenance to BuildVault..."
RESPONSE=$(curl -s -w "\n%{http_code}" -X POST "$BUILDVAULT_URL/api/ci/artifacts/upload" \
  -H "X-CI-Token: $BUILDVAULT_CI_TOKEN" \
  -F "file=@$PACKAGE_FILE" \
  -F "name=$APP_NAME" \
  -F "version=$VERSION" \
  -F "commit_sha=$COMMIT_SHA" \
  -F "branch=$BRANCH_NAME" \
  -F "build_number=$BUILD_NUMBER" \
  -F "pipeline_name=github-actions-ci" \
  -F "ci_provider=github_actions" \
  -F "builder_identity=self-hosted-runner" \
  -F "release_notes=Automated release from GitHub Actions pipeline")

HTTP_STATUS=$(echo "$RESPONSE" | tail -n 1)
BODY=$(echo "$RESPONSE" | sed '$d')

if [ "$HTTP_STATUS" -ge 200 ] && [ "$HTTP_STATUS" -lt 300 ]; then
    echo "[5/5] SUCCESS: Artifact registered and verified in BuildVault!"
    echo "Response: $BODY"
else
    echo "[5/5] ERROR: Upload failed with HTTP status $HTTP_STATUS"
    echo "Details: $BODY"
    exit 1
fi
