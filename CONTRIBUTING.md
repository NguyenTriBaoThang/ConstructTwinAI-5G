# Contributing to ConstructTwinAI-5G

1. Fork and create a feature branch (`git checkout -b feat/your-feature`).
2. Never commit secrets, large datasets, or unlicensed 3D assets/model weights.
3. Label any simulated telemetry or analytical benchmark outputs explicitly as `SIMULATED`.
4. Run automated checks before opening a PR:
   - `python -m pytest tests/unit tests/integration tests/security -v`
   - `cd apps/web && npm run typecheck && npm run build`
5. Update `PROJECT_STATUS.md` honestly when changing module readiness.
