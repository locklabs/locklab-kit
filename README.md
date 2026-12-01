# `@locklabs/locklab-kit`

Shared platform packages for LockLab Node.js / Next.js web applications (`bunkr-browser`, `gachawheel`, `bingo`, and future apps):

- **`@locklabs/theme`**: `#04 Spatial Ceramic · Velvet Frosted M3` tokens (`tokens.css`), Tailwind `@layer components` preset (`tailwind-preset`), SSR anti-FOUC boot helper, and 3-axis `ThemeProvider`.
- **`@locklabs/ui`**: Bunkr-unified `LockLabAppShell`, `LockLabNavbar`, zero-rebuild claim-based `LockLabAppSwitcher` (`https://oidc.lock.rip/api/apps`), modular `LockLabAdminShell` (`LiveLogsTab`, `SystemConfigTab`, `DatabaseTab`, `UsersTab`), `LockLabProfileShell`, primitives (`Modal`, `Drawer`, `StatusBanner`, `SyncStatusPill`), and `@locklabs/ui/testing` Playwright + Axe contract suite (`assertLockLabShellContract`).
- **`@locklabs/logger`**: Structured **Pino** NDJSON logging tuned for Grafana Alloy / Loki, `AsyncLocalStorage` `requestId` correlation, automatic secret redaction, persisted Sequelize `audit_logs`, admin-only `admin:logs` Socket.io room bridge, and `createAdminLogsRouter`.

## Development

```bash
pnpm install
pnpm build
pnpm test
```
