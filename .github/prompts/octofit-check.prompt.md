---
description: 'Practice designing a leaderboard regression test and tracing it through GitHub Actions'
agent: ask
---

Read [the demo league](../../octofit-tracker/frontend/src/api/demo.ts), [its tests](../../octofit-tracker/frontend/tests/demo.test.ts) and [OctoFit CI](../workflows/octofit.yml).

Help me practice predicting a test result. Use a fresh league. Before giving me the answer, ask what the leaderboard should show after Hubot logs five minutes, then one more minute. Wait for my prediction.

After I respond, explain how ties are ordered. Propose one Vitest test using the public get and post methods. Use explicit expected team names, scores and ranks at both points. Explain one change to the implementation the test would catch. Show the local test command and point out which GitHub Actions jobs would run it and what would happen to packaging if it failed. Keep this conversation read-only.
