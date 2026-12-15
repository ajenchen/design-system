# Figma Make + `@qijenchen/design-system` Quick Start

3-step setup for using the DS inside Figma Make (or any sandboxed Tailwind v4 + Vite project).

> **Status**: pre-release (`0.1.0-beta.N`) on npm public. Until the first stable release, every beta is published with the `latest` dist-tag, so installing without a tag gets the newest version (since `0.1.0-beta.166`).

## Step 1 — Install

```bash
npm install -E @qijenchen/design-system
```

> `-E` writes the exact version into `package.json`, so your build does not move when the next beta ships. Do not use `@beta`: during pre-release only `latest` moves with every release.

## Step 2 — Load token system (single import)

In your entry CSS file (commonly `globals.css` / `index.css` / `main.css`):

```css
@import 'tailwindcss';
@import '@qijenchen/design-system/styles/tokens';
```

That's it. One import loads the full token system in canonical order (primitives → semantic → typography → uiSize → layoutSpace → radius → opacity → motion).

> **Why one import is enough**: the aggregator at `styles/tokens` is auto-generated from `src/tokens/**/*.css` by `scripts/gates/static/gen-figma-make-artifacts.mjs`. CI guards prevent drift, so when a new token category lands in a future release, your single import inherits it without code change on your side. See `scripts/gates/static/gen-figma-make-artifacts.mjs` for the SSOT propagation contract.

## Step 3 — Use components

```tsx
import { Button, Avatar } from '@qijenchen/design-system'

export default function App() {
  return (
    <div className="bg-canvas text-foreground p-8">
      <Button variant="primary">Hello from DS</Button>
      <Avatar alt="Wendy" />
    </div>
  )
}
```

Top-level barrel import is the canonical pattern (aligned with Material UI / Polaris / Radix). Tree-shaking works correctly because the package marks `**/*.css` as `sideEffects` only — unused JS components are stripped by Vite / Rollup / Webpack.

> **Note**: subpath imports like `@qijenchen/design-system/components/Button` are NOT supported in beta. They are planned for v1.0.0 after we resolve cross-component export name collisions (`SelectOption` / `DropPosition` etc.). For now use the top-level barrel.

## Optional — Provider setup

A few components require app-level providers. Wrap your root once:

```tsx
import { TooltipProvider } from '@qijenchen/design-system/components/Tooltip'

export default function App() {
  return (
    <TooltipProvider>
      {/* your app */}
    </TooltipProvider>
  )
}
```

(Toast / Dialog also have providers — see the per-component docs for details.)

## Compatibility matrix

| Requirement | Status |
|---|---|
| React | `>= 18.0.0` (Figma Make ships React 19 — compatible) |
| Tailwind | `>= 4.0.0` (Figma Make ships Tailwind v4 — compatible) |
| TypeScript | optional; types ship with the package |
| Bundle size | 474.8 kB packed / 1.5 MB unpacked (subpath-import + tree-shake encouraged) |

## Known limitations in Figma Make

- **Storybook addons not applicable** — Figma Make is a prototype runtime, not a dev environment. The `@qijenchen/storybook-config` package targets standalone dev setups (separate from Figma Make).
- **DS Devmode addon not bundled** — same reason. The DS repo's internal Storybook devmode is repo-local.
- **Pre-release versions** — `latest` follows every beta until the first stable release; pin the exact version with `-E` and upgrade on purpose.

## Troubleshooting

| Symptom | Cause / Fix |
|---|---|
| `npm install @qijenchen/design-system` installed `0.1.0-beta.96` or another old beta | Before `0.1.0-beta.166`, `latest` did not follow the betas. Install the exact version: `npm install -E @qijenchen/design-system@<exact version>`. |
| Tailwind utility classes like `bg-primary` not generating | Ensure `@import '@qijenchen/design-system/styles/tokens'` appears AFTER `@import 'tailwindcss'`. Tailwind v4 needs `@theme` directives loaded at scan time. |
| `<Tooltip>` content not rendering | Wrap app root in `<TooltipProvider>`. |
| `import from '@qijenchen/design-system/components/X'` returns 404 | Subpath imports not supported in beta. Use top-level barrel: `import { X } from '@qijenchen/design-system'`. Tree-shake still works. |
| Dark mode colors not switching | Set `<html data-theme="dark">` on the root element. The DS color system uses `data-theme` attribute (per `tokens/color/semantic.css`). |

## SSOT canonical reference

The Figma Make consumer surface is a thin layer over the DS SSOT. The aggregator at `styles/tokens` is generated, not authored:

- **Source of truth**: `packages/design-system/src/tokens/**/*.css`
- **Generator**: `scripts/gates/static/gen-figma-make-artifacts.mjs`
- **CI guard**: `release.yml` audit gates run `--check` mode before each publish
- **Adding a new token category in DS repo**: author the new CSS file → run generator → commit aggregator alongside. Consumers `npm update` and inherit automatically.

This way Figma Make consumers stay in lockstep with the DS SSOT without manual sync.
