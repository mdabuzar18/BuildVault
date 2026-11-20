# BuildVault Sample Application & GitHub Actions CI Setup

This sample microservice demonstrates end-to-end integration with **BuildVault**:
1. Automatic packaging of release distribution (`.tar.gz`).
2. Streaming bitstream SHA-256 calculation.
3. Authenticated artifact upload to BuildVault using a scoped CI token (`X-CI-Token`).
4. Automatic build provenance registration (`commit_sha`, `branch`, `builder_identity`, `is_ci_verified=True`).
5. Immutable audit log entry creation.

---

## 1. Local Testing Without GitHub Actions

You can execute the automated build and upload pipeline directly on your Mac:

```bash
cd sample-app

# 1. Obtain a CI Token from BuildVault:
#    In BuildVault web UI, go to Projects -> Select or Create Project -> CI Tokens -> "Generate CI Token".
#    Or use the API:
#    curl -X POST http://localhost:8000/api/projects/<project-id>/ci-tokens -H "Authorization: Bearer <jwt>" -d '{"name": "cli"}'

# 2. Export environment variables
export BUILDVAULT_URL="http://localhost:8000"
export BUILDVAULT_CI_TOKEN="bv_ci_YOUR_SECRET_TOKEN_HERE"

# 3. Run the build script
./build.sh 1.2.0
```

---

## 2. GitHub Actions Self-Hosted Runner Setup (Local macOS)

Because BuildVault is a self-hosted platform running locally on your Mac, a standard GitHub-hosted runner cannot reach `http://localhost:8000` without public ingress or tunnels. By using a **Self-Hosted Runner**, GitHub Actions jobs run directly on your Mac and can access BuildVault at `http://localhost:8000`.

### Step-by-Step Instructions:

1. **In your GitHub Repository:**
   - Go to **Settings** -> **Actions** -> **Runners**.
   - Click **New self-hosted runner**.
   - Select **macOS** and **ARM64** (Apple Silicon) or **x64**.

2. **Download and Extract Runner:**
   ```bash
   mkdir actions-runner && cd actions-runner
   curl -o actions-runner-osx-arm64.tar.gz -L https://github.com/actions/runner/releases/download/v2.321.0/actions-runner-osx-arm64-2.321.0.tar.gz
   tar xzf ./actions-runner-osx-arm64.tar.gz
   ```

3. **Configure Runner:**
   ```bash
   ./config.sh --url https://github.com/<your-username>/<your-repo> --token <registration-token-from-github>
   ```

4. **Add Repository Secret:**
   - In your GitHub repository: **Settings** -> **Secrets and variables** -> **Actions** -> **New repository secret**.
   - Name: `BUILDVAULT_CI_TOKEN`
   - Value: Paste your project's CI token (`bv_ci_...`).

5. **Start the Runner:**
   ```bash
   ./run.sh
   ```

6. **Trigger the Workflow:**
   Push a commit to `main` or trigger manually from the **Actions** tab in GitHub. The job will pick up locally, run unit tests, package the artifact, and push the verified binary directly into your local BuildVault instance!
