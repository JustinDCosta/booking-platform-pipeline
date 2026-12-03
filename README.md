# Booking platform pipeline

GitHub Actions CI/CD pipeline for the online booking platform assignment. The app code is kept very small on purpose (one TypeScript function and its Jest tests) so the pipeline has something real to lint, test and build.

- Workflow: [.github/workflows/ci.yml](.github/workflows/ci.yml)
- Pipeline diagram: [docs/architecture.md](docs/architecture.md)
- Design decisions: [docs/decisions.md](docs/decisions.md)
- Scenario answers: [docs/scenarios.md](docs/scenarios.md)

## Running the checks locally

```
npm ci
npm run format:check
npm run lint
npm test
npm run build
```

These are the same commands the pipeline runs.

## Assumptions

- The real project has a React frontend and a Node backend. Here one TypeScript package stands in for the backend. With separate `frontend/` and `backend/` folders I'd run the same jobs for each one using a matrix.
- The unit tests don't touch PostgreSQL. Integration tests would need a database, which I'd add to the test job as a `postgres` service container.
- Deployment is simulated with `echo`. A real deploy would build a Docker image, push it to a registry like GHCR and roll it out on a cloud host.
- I'm working on this alone, so the ruleset on main requires a PR and passing checks but 0 approvals (I can't approve my own PR). In a team I'd set it to at least 1. The manual approval on the `production` environment is the human check before anything is released.
- CI uses Node 24, the current LTS.

## Branching

Changes go on a `feat/`, `fix/` or `docs/` branch, then a pull request into main, which gets merged once the checks pass. Commit messages follow Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`).

main is protected by a ruleset: no deleting it, no force pushes, changes only through a PR, and Lint & Format, Unit Tests and Build have to pass first.

## First run

![PR checks](docs/images/pr-checks.png)

This is PR #1. Lint, tests and build ran at the same time and passed. Deploy was skipped because it only runs on main. After merging, the same checks ran on main and the deploy waited for my approval before it ran.
