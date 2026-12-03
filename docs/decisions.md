# Design decisions

## Parallelism

Lint, test and build each only need the source code. None of them uses anything another one produces, so there's no reason to make them wait for each other. Running them side by side means the checks take as long as the slowest job instead of all three added up. On PR #1 lint and build took about 10s each and tests 18s, so the whole thing was done in around 20 seconds. It also helps when more than one thing is broken: if lint and tests both fail you see both on the same run, instead of fixing one, pushing, and then finding the other.

Deploy is the only job that has to be sequential. It has `needs: [lint, test, build]`, so it only starts once all three have passed, and it needs the `dist/` artifact from build anyway.

I did consider making build wait for lint and test so we never build code that's going to fail. I didn't, because build is quick and the artifact is deleted after 7 days, so a wasted build costs very little and the parallel version gives faster feedback.

## Caching

`actions/setup-node` with `cache: "npm"` caches npm's download folder (`~/.npm`) between runs. The cache key includes a hash of `package-lock.json`. When someone adds or updates a dependency the lockfile changes, the key changes, and a new cache is saved on that run, so nothing ever has to be cleared by hand.

It matters here because three jobs install dependencies on every run. Without the cache each of them downloads every package from the npm registry again.

I'm not caching `node_modules` itself. `npm ci` deletes `node_modules` before it installs, so a restored copy would just be thrown away, and a cached `node_modules` can also break if the Node version changes.

## Dependencies

Every job runs on a fresh runner with nothing on it, so lint, test and build each do a checkout and `npm ci`. I used `npm ci` instead of `npm install` because it installs exactly what's in `package-lock.json` and fails if `package.json` and the lockfile don't match. That way all three jobs (and my machine) run the same versions.

Build outputs are shared with artifacts. The build job uploads `dist/` and the deploy job downloads it, so deploy doesn't check out the code or install anything. In the class example the deploy job rebuilt the app itself. I changed that so the files that get deployed are the ones built in the same run that passed the checks. The test job also uploads the coverage report as an artifact.

## Triggers

The workflow runs on:

- `pull_request` into main
- `push` to main
- `workflow_dispatch` (manual run button)

PRs and pushes to main run the same lint, test and build checks. I still run them again after merging because main might have changed since the PR was tested. Two PRs can each pass on their own and break once both are merged. The "require branches to be up to date" rule in the ruleset makes this less likely, but I'd rather the commit that gets deployed has been checked as it is on main.

The difference between them is deploy. Its `if:` only lets it run for a push to `refs/heads/main`, so on a PR it shows up as skipped.

I don't trigger on pushes to feature branches. The class repo triggers on both `push` to `feat/**` and `pull_request`, which runs the whole pipeline twice for every commit on an open PR. The downside is you get no CI on a branch until you open a PR, but a draft PR solves that.

## Failures

If any step fails, that job fails and the PR gets a red check. Lint & Format, Unit Tests and Build are required status checks in the ruleset on main, so the merge button stays blocked until they're fixed. Deploy depends on all three through `needs`, so it gets skipped and a broken commit can't reach production.

The coverage upload has `if: always()`, so the report still gets uploaded when tests fail. That's usually when I'd want to look at it.

Each job has a `timeout-minutes` (10 or 15). A test that hangs fails after a few minutes instead of sitting there until GitHub's 6 hour limit.

## Deployment

Deploy lives in the same workflow as the checks. That way `needs` ties it directly to the checks for that exact commit. A separate deploy workflow triggered with `workflow_run` would also work, but it's harder to follow and it would have to fetch the artifact from a different run.

It only runs after a merge to main, and it uses the `production` environment. In the repo settings that environment has me as a required reviewer and only allows the main branch to deploy. So even when every check is green the job pauses until someone clicks approve. In a real team that would be a lead or at least someone other than the person who wrote the change.

Real secrets (cloud credentials, a registry token) would go in as environment secrets on `production` and be read with `${{ secrets.NAME }}`. GitHub only hands environment secrets to jobs that use that environment, so the PR jobs never get them, and nothing secret is ever in the repo.

The deploy job has its own concurrency group with `cancel-in-progress: false`. Two deploys can't run at the same time, and a new merge can't cancel a deploy that's halfway done.

The smoke test step after the deploy is just an `echo` right now. For real it would call the `/health` endpoint of the deployed app and fail the job if it doesn't answer.
