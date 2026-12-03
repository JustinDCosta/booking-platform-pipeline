# Scenario answers

## 1. Tests now take 15 minutes

First I'd check the npm cache is being hit, so the install isn't part of those 15 minutes.

Then I'd split the tests across parallel jobs. Jest supports sharding, so the test job can use a matrix and each copy runs a third of the tests:

```yaml
test:
  strategy:
    matrix:
      shard: [1, 2, 3]
  steps:
    # checkout, setup-node, npm ci
    - run: npm test -- --shard=${{ matrix.shard }}/3
```

That should bring it down to about 5 minutes, at the cost of using three runners instead of one.

I'd also separate fast unit tests from slow ones (like integration tests that need PostgreSQL) and put them in their own jobs. Some teams only run the slow ones on main or nightly. That makes PRs faster, but a PR could then pass and still break main, so I'd only do it if sharding wasn't enough.

## 2. The team adds a staging environment

Deploy would be split into two jobs. `deploy-staging` runs automatically after the checks pass on main, with no approval. `deploy-production` waits for staging to finish and keeps the manual approval it has now:

```yaml
deploy-staging:
  needs: [lint, test, build]
  environment: staging

deploy-production:
  needs: deploy-staging
  environment: production
```

Both jobs download the same `dist/` artifact, so what goes to production is exactly what was running on staging. The person approving production can check staging first. Staging would get its own environment secrets and its own database, so testing there can't touch production data.

## 3. A developer pushes several commits quickly

No, only the newest commit matters on a PR. The workflow has this at the top:

```yaml
concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: ${{ github.ref != 'refs/heads/main' }}
```

Runs are grouped per branch. On a PR branch, a new push cancels the run that's still going for the older commit, which saves runner minutes and the results show up sooner.

On main I set `cancel-in-progress` to false, because cancelling there could stop a deploy in the middle (see scenario 5). Runs on main wait their turn instead. If several are waiting, GitHub keeps only the newest pending one.

## 4. Dependency installation is repeated in several jobs

In my pipeline `npm ci` runs three times, once each in lint, test and build. With the npm cache it's fast (the whole jobs took 10 to 18 seconds on PR #1), so at this size I think it's fine.

Other options I looked at:

- One `install` job that uploads `node_modules` as an artifact, with the other jobs depending on it. Lint, test and build would then all have to wait for the install job, and uploading and downloading `node_modules` (thousands of small files) is often slower than `npm ci` from cache.
- Putting lint, test and build into one job so install only happens once. That loses the parallelism and the separate checks on the PR.
- Caching `node_modules` with `actions/cache`, keyed on the lockfile hash and Node version, and skipping `npm ci` when there's a hit. This is the one I'd try if installs ever got slow, since it keeps the jobs parallel.

## 5. A deployment fails halfway through

Some of this is already in the pipeline:

- Deploy uses the artifact that was already built and tested, so nothing gets compiled during the deploy.
- The deploy job has `cancel-in-progress: false` and its own concurrency group, so a newer run can't interrupt it and two deploys can't overlap.
- There's a smoke test step after deploying. If the app doesn't answer, the job fails and we know straight away.

With a real Docker setup I'd also tag each image with the commit SHA. Rolling back is then just deploying the previous tag again, or re-running the last successful workflow run. Most cloud platforms can do rolling or blue/green deploys, where the old version keeps serving traffic until the new one passes its health check, so a failed deploy never takes the site down.

Database migrations are the risky part. I'd keep them backwards compatible (add columns first, remove old ones in a later release), so if the app gets rolled back it still works with the new schema. A staging environment (scenario 2) would catch most of these problems before production.
