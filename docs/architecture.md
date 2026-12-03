# Pipeline architecture

Everything is in one workflow file, `.github/workflows/ci.yml`.

```mermaid
flowchart LR
    trigger(["PR into main<br/>or push to main"])

    subgraph checks ["runs in parallel"]
        lint["lint<br/>Prettier + ESLint"]
        test["test<br/>Jest + coverage"]
        build["build<br/>tsc, upload dist/"]
    end

    trigger --> lint
    trigger --> test
    trigger --> build

    lint --> gate{"all passed and<br/>push to main?"}
    test --> gate
    build --> gate

    gate -- "no (PR)" --> skip["deploy skipped<br/>PR can merge if green"]
    gate -- yes --> approve["wait for approval<br/>production environment"]
    approve --> deploy["deploy<br/>download dist/, deploy, smoke test"]

    build -. "dist artifact" .-> deploy
```

## Jobs

| Job | What it does | Waits for |
|---|---|---|
| `lint` | `npm ci`, then `prettier --check` and `eslint` | nothing |
| `test` | `npm ci`, then Jest with coverage, uploads the coverage report | nothing |
| `build` | `npm ci`, then `tsc`, uploads `dist/` as an artifact | nothing |
| `deploy` | downloads `dist/`, simulated deploy and smoke test | `lint`, `test`, `build` + manual approval |

## What runs when

On a pull request into main, lint, test and build run at the same time. Deploy shows up as skipped. The PR can only be merged once all three are green, because they are required checks in the ruleset on main.

On a push to main (which in practice means a merged PR), the same three jobs run again. If they all pass, the deploy job starts and pauses until it is approved in the Actions tab. After approval it downloads the `dist/` artifact from the build job and deploys it.

`workflow_dispatch` lets me start the checks by hand from the Actions tab. That never deploys, since deploy only runs on push events.

If a new commit is pushed to a PR while a run is still going, the old run gets cancelled. On main runs are never cancelled, they queue instead.
