# Pipeline diagram

```mermaid
flowchart LR
    trigger(["PR to main / push to main"])

    subgraph checks ["run in parallel"]
        lint["Lint & Format"]
        test["Unit Tests"]
        build["Build"]
    end

    trigger --> lint
    trigger --> test
    trigger --> build

    lint --> gate{"all passed +<br/>push to main?"}
    test --> gate
    build --> gate

    gate -- no --> skip["deploy skipped (on PRs)"]
    gate -- yes --> approve["manual approval<br/>(production)"]
    approve --> deploy["Deploy to Production"]

    build -. "dist/ artifact" .-> deploy
```

Lint, tests and build start at the same time. Deploy waits for all three, only runs on main, and needs my approval. The full explanation is in [pipeline-report.pdf](pipeline-report.pdf).
