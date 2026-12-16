# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

- Presentation tier decision: Keep React pages focused on rendering and user interaction. Use the shared API client in `frontend/src/api/client.ts` for all backend requests, with Vite proxying relative `/api` requests. Each data-driven page should provide an accessible loading status, a meaningful empty state, and an accessible error alert; do not expose the API port to the public browser.
- Logic tier decision: Keep HTTP concerns in the Express routes and business rules in the TypeScript service layer. Validate request bodies and IDs before database operations, return deliberate 4xx responses for invalid or missing resources, and pass unexpected errors to the existing error middleware rather than disguising them as successful responses.
- Data tier decision: Use Mongoose models as the source of truth for document shape and required-field validation. Keep references between users, teams, and activities explicit. Seed deterministic sample users, teams, activities, and workouts with repeatable upserts or equivalent idempotent writes so rerunning the seed does not duplicate records or erase unrelated data.
- Activity tracking approach: Implement list and create operations in the service layer. Validate required inputs, ensure `userId` and `teamId` are well-formed IDs that refer to existing records, compute points and `occurredAt` on the server, and persist the activity with its user and team references. Invalid IDs or missing references should produce a deliberate 4xx, not a Mongoose cast-error 500.
- Team management approach: List teams and create a team with its submitted name and mascot, and support member references when provided. Reject a missing or blank name with `400`; validate member IDs before saving and preserve the members in API responses.
- Leaderboard approach: Aggregate activity points by team, include teams with no activity at zero points, and sort by total points descending. Return `teamName`, `totalPoints`, and sequential 1-based `rank` values using the API contract.
- Workout suggestions approach: Find the requested user by email and use that user's goal and recent activity patterns to select relevant workouts. Return a clear reason for the first suggestion; when no user matches, return a deliberate 4xx rather than unrelated or generic suggestions.

## Test plan

Baseline results before implementation: `npm test --prefix octofit-tracker/backend` reported **8 failed and 1 passed** across the data and API contract tests. The data-contract failures mean Mongoose models are missing required-field validation for user identity/goals, team name/mascot, activity fields/references, and workout fields. The API-contract failures mean activity and team creation are still unimplemented (501 instead of expected validation behavior), the leaderboard returns no calculated entries, and workout suggestions do not match the user's goal or activity pattern. The single passing backend test confirms only its covered behavior; it does not establish that the remaining contracts work.

`npm test --prefix octofit-tracker/frontend` reported **15 failed**. These failures mean the current placeholder pages do not render API-backed activity/team/leaderboard/workout data or request user-specific suggestions, and do not provide the expected accessible loading states, meaningful empty states, or accessible error alerts.

Keep the API contracts above as acceptance criteria. Run the focused suites below during implementation and both builds before considering the work complete. A failing data/API test points to persistence or backend contract behavior; a failing frontend test points to presentation, API integration, or user-facing state behavior. A build failure indicates a compile-time or bundling issue even if tests pass.

- Data-tier command: `npm run test:data --prefix octofit-tracker/backend`
- API command: `npm run test:api --prefix octofit-tracker/backend`
- Frontend command: `npm test --prefix octofit-tracker/frontend`
- Backend build command: `npm run build --prefix octofit-tracker/backend`
- Frontend build command: `npm run build --prefix octofit-tracker/frontend`

The test baseline was also captured with `npm test --prefix octofit-tracker/backend` and `npm test --prefix octofit-tracker/frontend`. MongoDB must be available on port `27017` for integration tests. Keep MongoDB, the Express API on port `8000`, and Vite on port `5173` private; the browser should use the shared API client and Vite's relative `/api` proxy instead of directly exposing the API.
