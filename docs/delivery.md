# Follow an OctoFit build

[Open OctoFit CI](https://github.com/frost9223/skills-build-applications-w-copilot-agent-mode/actions/workflows/octofit.yml) and choose a completed run. The commit at the top identifies the code that was checked.

1. **Audit dependency lockfiles** checks both npm lockfiles, including development tools. **CodeQL for JavaScript and TypeScript** scans the source. High and critical advisories or security findings stop packaging. See [the security threshold](../.github/scripts/check-security.mjs) for the CodeQL cutoff of 7.0.
2. **Tests and builds** runs independently on Node 22 and 24. Each job installs locked packages, runs the backend, React and hosting tests, checks TypeScript and builds the regular app. The backend uses disposable MongoDB instances.
3. **Verify and package sample site** waits for the scans and tests to pass. Chrome checks tab isolation, adds an activity, resets the league and plays the guided comeback at a phone-sized viewport. External requests and API calls fail this check. GitHub keeps the verified HTML artifact for 14 days.
4. **Publish the verified sample app** runs only on a push to `main` in the original repository. It checks the artifact digest, verifies the revision and confirms the public response matches the exact tested file.

The [workflow](../.github/workflows/octofit.yml) also checks pull requests into `main`, manual **Run workflow** requests and a Monday schedule at 09:17 UTC. These runs skip publication. If a step fails, inspect its first error, fix it on a branch and push again. A skipped publish job is expected on a pull request.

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
npm audit --prefix octofit-tracker/backend --audit-level=high --include=dev
npm audit --prefix octofit-tracker/frontend --audit-level=high --include=dev
node --test deployment/site.test.mjs
npm test --prefix octofit-tracker/backend
npm test --prefix octofit-tracker/frontend
npm run build --prefix octofit-tracker/backend
npm run build --prefix octofit-tracker/frontend
npm run build:demo --prefix octofit-tracker/frontend
npm run test:demo --prefix octofit-tracker/frontend
```

## How a release reaches visitors

The privileged job downloads the checked artifact without checking out application code or installing packages. Its short-lived repository token can write contents. It checks that the candidate still matches the tip of `main`, then publishes one self-contained HTML document to [octofit-live](https://github.com/frost9223/skills-build-applications-w-copilot-agent-mode/tree/octofit-live) with a normal fast-forward push. Treat that branch as release output. Anyone able to write it can change the live app.

The [Sites worker](../deployment/site.mjs) fetches this one fixed public document. It never forwards visitor headers, query parameters, or edits to GitHub. It serves a bundled, tested snapshot if the upstream request fails or the document is incomplete. GitHub's CDN may serve an older revision for several minutes. The response headers `X-Octofit-Source` and `X-Octofit-Revision` identify the source and build. The automated check compares the body byte for byte and fails after the retry window if they differ.

**Rollback.** Revert the offending change in a pull request, merge after checks pass and confirm the new run reached the public verification step. For an outage of the hosting layer itself, restore a previous Sites version. The host and its bundled fallback are maintained separately from app releases. Changes to `deployment/site.mjs` require updating the Sites worker.

The sample league is held in page memory. **Reset demo** or a refresh restores 115 active minutes. Keep the Express API, MongoDB and environment files private. The regular frontend build still expects the API.
