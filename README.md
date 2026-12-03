# booking-platform-pipeline

GitHub Actions pipeline for the online booking platform assignment.

- Workflow: `.github/workflows/ci.yml`
- Diagram: [docs/architecture.md](docs/architecture.md)
- Decisions and scenario answers: [docs/pipeline-report.pdf](docs/pipeline-report.pdf)

To run the checks locally:

```
npm ci
npm run format:check
npm run lint
npm test
npm run build
```
