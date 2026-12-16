# Follow an OctoFit build

[Open OctoFit CI](https://github.com/frost9223/skills-build-applications-w-copilot-agent-mode/actions/workflows/octofit.yml) and choose a completed run. The commit at the top identifies the code that was checked.

1. Open **Tests and builds (Node 22)** or **Tests and builds (Node 24)**. Each job installs the locked packages, runs the backend and frontend tests, checks TypeScript and builds the regular app. Backend tests use disposable MongoDB instances.
2. Open **Verify and package sample site**. It waits for both jobs to succeed. Chrome adds 17 minutes, checks a second tab, resets the demo and reports unexpected API or external requests.
3. Return to the run summary. Under **Artifacts**, the `octofit-demo-` file ends in the tested revision. GitHub keeps this ZIP for 14 days. A pull request run can use a temporary merge revision, so choose a successful **push** to `main` for releases.

The [workflow](../.github/workflows/octofit.yml) runs on pull requests into `main`, pushes to `main` and **Run workflow**. A failed job shows its first failing step in red. Fix the underlying error on a branch and push again to rerun the pull request checks.

## Read a real failure

In [this Node 22 run](https://github.com/frost9223/skills-build-applications-w-copilot-agent-mode/actions/runs/49926192090/job/153877545940), search for `UnableToUnlockLockfileError`. Two test files tried to prepare the same MongoDB binary. The first error explains why the database never started. The later `stop` error came from cleanup.

The backend test command now runs one file at a time so only one process prepares the binary. Each file still gets an isolated database, both Node jobs can run concurrently, and a failure in either job skips packaging.

## Try a test with Copilot

In VS Code or Codespaces, open Copilot Chat and type `/octofit-check`. If it is unavailable, paste the [prompt](../.github/prompts/octofit-check.prompt.md) into Chat. Predict the outcome before reading the proposed test. Then try the same two entries in the [sample league](https://octofit-frost9223.alex-frost-2247.chatgpt.site) and check the leaderboard after each one.

## Reproduce the checks

Use Node 24 at the repository root. The first backend test run may download MongoDB. The final command needs Chrome installed or `CHROME_PATH` set to its executable.

```sh
npm ci --prefix octofit-tracker/backend
npm ci --prefix octofit-tracker/frontend
npm test --prefix octofit-tracker/backend
npm test --prefix octofit-tracker/frontend
npm run build --prefix octofit-tracker/backend
npm run build --prefix octofit-tracker/frontend
npm run build:demo --prefix octofit-tracker/frontend
npm run test:demo --prefix octofit-tracker/frontend
```

## Publish a verified demo

Publication is a separate step. Actions has read-only repository permissions and needs no hosting credentials. Download the successful build artifact, verify its SHA-256 against GitHub's artifact digest and extract it to an empty directory. Publish those files as the static site root on HTTPS through Sites. Check that `index.html` is directly at the root and that **Reset demo** restores 115 active minutes.

Only the demo build uses in-memory sample data. The ordinary frontend build expects an Express API. Keep the API, database and environment files private. To roll back, republish the last verified demo version.
