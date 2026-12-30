# Shared Workspace Packages

- `packages/ui/`: Shared design-system tokens & primitives (Tailwind industrial dark navy theme).
- `packages/types/`: Shared TypeScript API & Digital Twin contract definitions.
- `packages/api-client/`: REST + WebSocket client adapter guidelines.
- `packages/three-engine/`: Shared GLB node naming convention (`CT-*`) and PBR asset specs.
- `packages/shared-utils/`: Bilingual i18n and status color helpers.

In the MVP, the active Next.js 15 app consumes equivalent modules under `apps/web/src/lib/` and `apps/web/src/components/` for zero-overhead bundling.
