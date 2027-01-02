# Consumer Governance Contract

This file is an upstream-managed, release-authenticated guide for every repository created from the
DS product template. It explains the machine-enforced contract; it is not a second policy authority.
The exact installed checker, `governance/lock.json`, the fork corpus lock, and protected CI remain
authoritative. Product-owned root documentation stays product-owned, and stricter non-executable
product rules belong only in `governance/overlay.md`.

## One setup path in every environment

Run `npm run setup:all` from a fresh checkout on local macOS/Linux, Codespaces, or another Linux
devcontainer host, with the exact Node.js version in the managed `scripts/.node-version` (the one
Node.js version source: CI `setup-node`, the dev container image, and `scripts/cloud-setup.sh` use it;
Netlify is pinned in its UI as the template README says). Session-start hooks never install or repair
dependencies.

If `npm run setup:all` stops on an advisory your release did not review, follow the template
`docs/04-ds-upgrade.md`, "Releases that setup no longer accepts" (the only description, including which
advisories from 0.1.0-beta.168 on print `GOV-CONSUMER-RELEASE-ADVISORY` and let setup complete).

On Claude Code on the web and Codex Cloud, use the Setup script in the template README ("Local,
cloud, and container setup"; Codex Cloud also as its maintenance script). That section is the only
description of it (it runs the managed `scripts/cloud-setup.sh`: exact `scripts/.node-version` Node.js,
then `npm run setup:all`; which environment to put it in and how cached setup results behave).

Hosts whose outbound HTTPS is re-signed by a proxy work when the proxy CA is in the host system
trust store and Node.js is 22.15.0 or newer: every registry request in the locked setup chain then
trusts Node's bundled CA store plus the system store (the exact npm runs with `--use-system-ca`)
and still ignores CA and `NODE_OPTIONS` environment variables. A credential-free `HTTPS_PROXY` /
`NO_PROXY` is used only for routing and adds no trust; a proxy URL that carries credentials is still
ignored. On Node.js 22.13.x–22.14.x the locked npm trusts only the bundled store.

Networks that reach only a company npm mirror (Artifactory, Nexus, Verdaccio) commit
`governance/npm-registry.json` (product-owned; template README "Company npm registry mirror"). It is
the one source setting for the locked setup, `governance:check`, the provider CLI install, and the
upgrade transaction: `https://` or `http://` (plain HTTP installs and prints a `GOV-NPM-REGISTRY-NOTICE`
block), no credentials, query, or fragment in the URL, and `npm_config_*`
environment variables are still stripped and never select a source. A mirror token is named by
reference (an environment variable, or that host's line in the user `~/.npmrc`) and is written only
into the isolated npm config. A lock `resolved` URL may be the official registry or the configured
mirror for the same `/<name>/-/<file>.tgz`; `integrity` must still equal the lock / Release BOM
SHA-512. Signing keys, provenance attestations, and advisories are read from the mirror first and
from `registry.npmjs.org` when the mirror does not forward them; without forwarded keys, registry
signatures and attestations are both still verified (official keys; Sigstore through the locked npm's
bundled verifier). When neither answers or a check fails, setup fails and names it, unless the file
declares `"closedNetwork": true`: then setup never contacts `registry.npmjs.org` or Sigstore, verifies
signatures with the mirror's own keys and audits with the mirror's advisories when it serves them, and
lists every check it could not run in the `GOV-NPM-REGISTRY-NOTICE` block (lock SHA-512 is still
compared; README "Company npm registry mirror"). From 0.1.0-beta.164 the same key covers upgrades:
`sync-all` then reads neither GitHub nor Sigstore and accepts the two design-system packages by npm's
registry signature against npm public keys shipped in the design-system scripts (receipt lane
`npm-registry-signature`); a network that reaches only `https://registry.npmjs.org/` declares it by
naming that registry with `"closedNetwork": true`.
Without the file the official registry is used and nothing changes.

On Claude Code on the web the registry signature audit (`audit signatures`) also reaches the
Sigstore TUF CDN (`tuf-repo-cdn.sigstore.dev`). In a Setup script run it was reached directly (no
proxy variable set); inside a session it is reachable only through the session's credential-free
`HTTPS_PROXY`, which the locked setup forwards for routing only, so a session rerun of `setup:all` reaches it through that proxy. A session where `setup:all` did not complete is degraded and must not claim compliance.

Successful setup deliberately reports `scope=local-bootstrap`,
`providerCertification=not-checked`, and `externalActivationRequired=false`. Ordinary bootstrap is
complete on its own; the external-activation/readback lane is an explicit opt-in hardening path.
The fields still do not claim that a cloud/provider runtime is certified or that external branch
protection, apps, secrets, and required checks are activated.

The locked execution contract requires Node.js 22.13.0 or newer, Bash, Git, `jq`, and Python 3.
Native Windows is unsupported; use the committed Linux devcontainer or WSL2. The host npm only
launches the setup script and may be npm 10 or newer. All authoritative npm operations use the
independently downloaded and lock-verified exact npm 11.21.3 runtime. Unsupported or incomplete
hosts fail before dependency installation or repository mutation.

## Provider-neutral behavior

`AGENTS.md` is the shared instruction authority. Claude, Codex, and future registered providers
receive generated projections of the same instructions, hooks, skills, and independent-review
contract. Provider-native hooks accelerate feedback but do not grant authority. Hooks also start when the
agent works in a subfolder of the project, and relative file names are judged from that folder; when no
checker is found, the hook says so in plain words instead of staying silent. A missing provider
event falls back to the exact hooks-off checker and protected CI; an unregistered provider remains
fail-closed instead of inventing a local policy surface.

## Shared workspaces and the cross-app import boundary

Apps live in `apps/<name>`. Code that several apps share lives in a shared layer `packages/<name>`,
registered in the product-owned `governance/shared-workspaces.json`:
`{ "schemaVersion": 1, "sharedWorkspaces": ["packages/ui"] }`.

- Without the file (the template default) the root `package.json` `workspaces` stays exactly
  `["apps/*"]`. With at least one registered layer it is exactly `["apps/*", "packages/*"]` and every
  folder under `packages/` is registered. Other `workspaces` block as `GOV-CONTENT-001`; a registry with
  keys other than `schemaVersion`, `sharedWorkspaces` and the optional `hosts` (below), a name that is not
  `packages/<lowercase-name>`, a duplicate, or a registered folder that is missing, has no `package.json`,
  or has the same name as an `apps/<name>` blocks as `GOV-WORKSPACE-001`.
- A shared layer is `@product/<name>`, `private: true`, with `build` and `typecheck` both
  `tsc --noEmit`. The apps that import it bundle it, so `Verify consumer` type-checks it with the apps
  and runs `vite build` only for apps.
- Import boundary (`GOV-WORKSPACE-BOUNDARY-001`): an app may import shared layers but not another app
  (a relative path into another `apps/<name>`, or that app's `@product/<name>`); a shared layer may import
  other shared layers but no app. Only literal `import` / `export … from` / `import()` / `require()`
  specifiers are seen, not a `tsconfig` `paths` alias or a computed path, so import across workspaces
  by `@product/<name>`. A reasoned exemption is `// @workspace-boundary-allow: <reason>` on that line or
  the line above.
- Host apps: an app that puts the other apps together into one product (for example a platform shell
  that renders each app in its main area) is listed in the same file under the optional `hosts`:
  `{ "schemaVersion": 1, "sharedWorkspaces": [], "hosts": ["apps/platform"] }` (`sharedWorkspaces` may
  be empty). A host app may import other apps and shared layers; no app, shared layer, or other host app
  may import it. It is still an app in every other way: same `build` / `typecheck`, the app exemption
  quota, `Apps/<name>/` story titles, and `workspaces` stays as described above. A `hosts` entry that is
  not `apps/<lowercase-name>`, is listed twice, or is not an existing app folder with a `package.json`
  blocks as `GOV-WORKSPACE-001`. Without its `hosts` entry, every import of another app from that app
  blocks as `GOV-WORKSPACE-BOUNDARY-001`, so register the host app instead of exempting each line.
- The replayed content checks cover registered shared layers like app code, and each shared layer has
  its own exemption quota (Reasoned exemptions) that does not count toward any app. The app story title
  rule (`Apps/<name>/…`) does not apply to them: a story in `packages/<name>` is titled
  `Packages/<name>/<Page Purpose>`, and a title starting with `Apps/` or any other prefix blocks
  (`// @app-story-title-skip: <reason>` still applies).
- Storybook and Tailwind configuration stay product-owned: to show shared-layer stories and generate
  their classes, add the layer to `.storybook/main.ts` `stories` and an `@source` for it in
  `.storybook/storybook.css` and in each importing app's CSS entry.

## Skills from other packages

A package can ship AI skills in `skills/<name>/SKILL.md`. To use them, name the package once in the
product-owned `governance/package-skills.json`, then run `npm run skills:refresh`:
`{ "schemaVersion": 1, "packages": ["@example/ios-components"] }`.

- It writes one short skill per package skill into each provider's skill directory (under a second; no
  install, no network; `setup:all` does the same). That skill only tells the agent to read the file in
  `node_modules`, so after upgrading just that package the agent reads the new text at once.
- Skills that were added, removed, or described differently need `skills:refresh`. An agent that upgrades the
  package does both in one command: `npm install @example/ios-components@1.1.0 && npm run skills:refresh`.
  After someone upgrades it in a terminal, session start and `governance:check` report the change and the
  agent runs `skills:refresh` then. Nobody has to edit the list or upgrade the design system.
- In auto mode nobody is asked. In the default permission mode the agent asks once for that one command.
- The design system itself is still upgraded only with `sync-all`, which refreshes the skills too.
- On a branch that still uses 0.1.0-beta.169 or older, the generated folders block `governance:check`: remove
  them there, and run `skills:refresh` after switching back.
- Package authors only publish `skills/<name>/SKILL.md`: no extra field or registration, and no
  format beyond the platform prefix below.
- A skill for another platform starts its description with that platform (`iOS app: …`) and does only that
  platform. The design system's skills that build or check screens do only the web and
  hand over by reading those descriptions, so they name no package and a new platform needs no change here;
  when it is unclear and both are installed, `/ui-flow` asks once. Delivering a finished feature is the same on
  every platform: `/delivery-handoff` writes the document and takes the flow from that platform's skill. Each package must also work alone: never point into the other package's files.
- The generated folders ignore themselves in Git: do not commit or edit them. Names come from the
  full package name, so other packages never change them: `example-ios-components-build-screen`; names are cut at 64 characters and descriptions at 1024,
  the limits of the Agent Skills format. Edited ones are written back by the next `skills:refresh`.
- Hooks, `allowed-tools`, and inline shell commands in the package's file have no effect, because it is read
  as text; its description is copied without backticks or `--`, so it cannot run anything either. Scripts it ships run only as ordinary commands, under the usual permissions.
- Not installed, no skills inside, or not generated yet: a `GOV-SKILL-005` warning that never blocks. Only a
  malformed list blocks. Other entries added to a skill directory still block as `GOV-SKILL-004`.

## Classes that produce no style

Tailwind does not report a class it does not know: `text-fg-link` (the design system has no such
color) generates no CSS, the text silently takes the inherited color, and build, typecheck, and the
browser stay quiet. `governance:check` therefore asks Tailwind itself, with the same theme the app
builds with, whether each class in the product code produces a style (`GOV-UNDEFINED-UTILITY-001`).

- Checked: `.js` / `.jsx` / `.ts` / `.tsx` files (also `.mjs` / `.cjs` / `.mts` / `.cts`, not `.d.ts`)
  under `apps/<name>/` and registered `packages/<name>/`. A string counts as class names where it is
  used as classes: `class` / `className` / `*ClassName` attributes, `cn` / `clsx` / `cx` / `classnames` /
  `twMerge` / `twJoin` arguments, `cva` / `tv` class positions, and variables or properties named like
  `className`; elsewhere only a string made entirely of utilities is checked. Only words with a
  utility root and a value are judged (`text-fg-link`, not `text`).
- Theme: every `.css` file in the app that has `@import "tailwindcss"` (its CSS entry, including the
  `@theme`, `@utility`, and plain classes the product adds there); an app without one uses the design
  system's two-line entry. If an app has several entries, or for a shared layer (built by every app),
  a class is fine when any of those entries produces it.
- Fix: use a token the design system defines (colors:
  `node_modules/@qijenchen/design-system/src/tokens/color/color.spec.md`, the "Tailwind utility 一覽"
  list of `semantic.css`; type sizes: `src/tokens/typography/typography.spec.md`), or define the class
  in the app's CSS entry. There is no exemption marker, and the finding cannot be recorded as content
  debt: a class without a style never does anything. The one case that does not block again is a class
  already recorded in the same file by the token registry check (for example the shadcn alias
  `bg-popover`): it is the same debt, reported once. Entries of this check recorded by
  0.1.0-beta.162 to 0.1.0-beta.167 count as fixed; `npm run governance:debt -- --prune` removes them.
- The check loads `typescript` (a dependency of `@qijenchen/design-system`) and the product's own
  Tailwind v4 compiler (`tailwindcss` with `@tailwindcss/vite` or `@tailwindcss/postcss`) from the
  repository, after the locked install. If either cannot load, or an entry does not build, it blocks
  as an instrument failure that names the reason; that is never a pass.

## Exact upgrades and `sync-all`

`npm run sync-all -- --to X.Y.Z` is a syntax-only read-only plan. It does not query or authenticate
the target and therefore reports `ok=false`, `targetVerification=deferred`,
`targetVerified=false`, and `ready=false`; an exact-looking or nonexistent version cannot be
mistaken for a verified release. The guarded apply path performs immutable-release, Release BOM,
npm provenance, and signature verification before any live mutation. On a clean dedicated branch,
`npm run sync-all -- --apply --to X.Y.Z` authenticates the exact release, reconstructs the complete
managed snapshot, and transactionally updates eligible package, instruction, provider, skill, and
non-executable governance data, including the exact `@qijenchen/*` versions declared by every
`apps/*/package.json` (one lock, no nested second copy; `governance:check` blocks a split as
`GOV-WORKSPACE-VERSION-001/002`). This guide is one of those exact-hash upstream-managed files.
Consumers already established on the current runtime/bootstrap contract receive later guide updates
through ordinary `sync-all`. A legacy v1 consumer cannot use its old updater to replace that updater
or cross the v2 runtime boundary: it first needs one reviewed full-snapshot bootstrap PR.
Product-owned root README and other root documents are never taken over.

Upgrade one release at a time: each release binds the provider snapshot of the release right before
it, so applying `X.Y.Z` on top of an older release stops before any change with
`GOV-UPGRADE-SKIPPED-RELEASE` and names the release to apply first (`docs/04-ds-upgrade.md`, One
release at a time); a withdrawn release is skipped, so a repository on 0.1.0-beta.163 applies
0.1.0-beta.165 directly (0.1.0-beta.164 is withdrawn; `docs/04-ds-upgrade.md`, Withdrawn releases). An upgrade run by 0.1.0-beta.160 or later scripts (the ones on the protected base)
also moves the template-managed security pins in the root `package.json` (`overrides` and the `npm-runtime-*-patch` devDependencies;
from 0.1.0-beta.167 scripts also `devDependencies.npm`, only to an npm those scripts certify) from the
installed release's template to the target's, keeps values the product changed or removed (printed
as `INFO: security pins:`), and audits the protected base after the same plain `npm install` the
candidate gets, so a stale committed lock is not reported as a finding the upgrade introduced
(`docs/04-ds-upgrade.md`, Security pins in `package.json`).

Changes to `.github/**`, `.npmrc`, `governance/bin/**`, `scripts/**`, or package scripts travel
through ordinary `sync-all` as data in the upgrade PR diff (`GOV-UPGRADE-BOOTSTRAP-001/002` retired
2026-08-12; each such path prints an `INFO` line). The transaction still executes only the scripts on
the protected base; incoming control-plane code runs only after the PR merges.

The guarded apply reads the design-system GitHub Release and tag through the GitHub API. A Claude
Code cloud session reaches only the GitHub repositories attached to it, so there an upgrade first
needs `ajenchen/design-system` attached (measured 2026-11-27: without it the read fails with HTTP
401 / 403 even though the repository is public). The upgrade scripts send those reads
through a credential-free `HTTPS_PROXY` themselves. Otherwise let the receiver below run it on a GitHub runner or run it on a
local terminal (`docs/04-ds-upgrade.md`, Where to run an upgrade). From 0.1.0-beta.160 the managed
receiver workflow passes the job's `GITHUB_TOKEN` to these reads, and an HTTP 403 / 429 with an exhausted
rate limit is reported as a rate limit instead of a proxy problem.

## Release mirror and protected PR trust chain

Automatic template delivery is owned upstream by the release mirror. It opens a normal PR containing
the exact published snapshot. Product repositories carry one upstream-managed receiver,
`.github/workflows/sync-design-system.yml` (since 0.1.0-beta.152): on `repository_dispatch`
`design-system-published` it validates the exact `{ version, tag, commit }` payload, runs
`sync-all --apply` on a GitHub runner, and pushes only `automation/design-system-<version>`, holding
nothing but `contents: write`. Repository Actions defaults remain read-only, and ordinary delivery requires no hosted
environment or App credential in the consumer.

The provider-neutral standard release order is exactly
`pr-checks → merge → publish → readback → consumer`. The upstream release mirror owns template
delivery. The product receiver is downstream-only: it pushes its automation branch, and the upstream
release orchestrator opens the PR so that `Verify consumer` runs on it. The receiver may not open or
merge that PR, publish, direct-write `main`, or replace mirror authority.

Protected `main` requires the single `Verify consumer` context from `audit.yml`. That workflow performs
one locked install followed by the hooks-off `governance:check`, typecheck, import lint, build, and the WCAG 2 A + AA
audit of the built web apps (`npm run audit:a11y`). The normal PR review and protected
branch rules decide whether the mirror proposal can merge. Preview, visual, canary, and
external readback evidence are optional hardening lanes unless a repository explicitly opts into them;
they are not hidden prerequisites for the standard release path.

## Recorded content debt

`governance/content-debt-baseline.json` is product-owned; its schema is the upstream-managed
`governance/schemas/content-debt-baseline.schema.json`. The installed checker reads it in
`setup:all`, `governance:check`, and `Verify consumer`: recorded findings do not block, findings the
hooks did not report when the baseline was recorded
block, recorded findings that no longer occur block until
`npm run governance:debt -- --prune` removes them (the baseline only shrinks), and a hand edit fails
`entriesSha256` (`GOV-CONTENT-DEBT-001`; restore it from Git, or rebuild it from scratch with
`--record`, which does not keep the old registrations). It grows only through
`npm run governance:debt -- --record --by <who> --reason <why>`, whose registration is reviewed in the
PR diff. To correct the reason of an existing registration (a typo, or words the repository owner
does not allow), run `npm run governance:debt -- --amend <id> --reason <new reason>` (`--list` prints
each registration as `#<id>`): only that reason changes, its registrant, time, release, and every
entry stay, and the command recomputes `entriesSha256`; an unknown id or an empty or over-long reason
(2,000 characters) is refused without writing. No amendment history is kept in the file, so the old
text does not stay in the repository; the PR diff shows the change.
`npm run governance:debt -- --list` prints every finding without writing; its unrecorded part
is exactly what `--record` registers. Without the file every content finding blocks. `recordedContentDebt=<N>` reports registered
debt; it is not a content-compliance claim. Creating and shrinking it: `docs/01-first-time-setup.md`
and `docs/04-ds-upgrade.md`.

A finding is matched by file, hook, the rule the hook states, and the source line or place it quotes;
line numbers do not count. The fixed guidance the hook prints around it (how to fix it, where the spec
is) is not part of the match, so an upgrade that rewords a hook leaves recorded files alone; the next
`npm run governance:debt -- --prune` rewrites the recorded text and keeps each registration. A rule
that is replaced by a different one, or a hook that starts to report more places, blocks as new.

## Recorded a11y debt

`governance/a11y-debt-baseline.json` is product-owned (the template ships it empty; a missing file is the
same as an empty one). `npm run audit:a11y` (in `Verify consumer`) reads it: each entry is one web app
× one axe rule (or one DS UI-geometry rule, `ui-geometry-<rule>`, measured at 1440 and 1024 px wide; `ui-geometry-text-cut` = one-line text that is cut off and shows
no full text on hover, `ui-geometry-text-spill` = text drawn outside its own box or past the page edge; or `third-party-notices`: a Vite app that bundles the DS without a valid
`dist/THIRD_PARTY_NOTICES.txt`) × the
number of violating nodes. The two `ui-geometry-text-*` rules record places, not counts, because
how many rows are cut depends on the fonts of the machine that measures: the rule name ends in a code
for the place (`ui-geometry-text-cut--3030a1d3`). Rows built from the same markup are one place: every row
of a list, and another list on the page built the same way. A list with other markup, another kind of line
in the row or another table column is another place, and recording one never covers another.
Once text at a recorded place is no longer cut, the audit blocks until `--prune` removes that entry; a
place that merely fits with this machine's fonts stays recorded. `--record` writes only the places cut on
this machine: when CI's wider fonts cut one more, fix it, or record it where those fonts are installed. New
markup around a place gives it a new code: prune the old entry and record the new one with the same reason.
For every other rule: a recorded
count does not block; a rule that is not
recorded, or more nodes than recorded, blocks; fewer nodes than recorded passes and prints the entries to
shrink with `npm run audit:a11y -- --prune` (the list only shrinks). An app that could not be measured
(`INSTRUMENT-FAIL`) blocks whatever the list says, and `--record` / `--prune` refuse to write after an
incomplete scan. The list grows only through `npm run audit:a11y -- --record --by <who> --reason <why>`
(after `npm run build`): every growth is one registration with its reason, reviewed in the PR diff.
`npm run audit:a11y -- --amend <id> --reason <new reason>` corrects the reason of registration `<id>`
the same way as for content debt (nothing else changes, no build or browser needed, the command
recomputes `entriesSha256`; an unknown id or an empty or over-long reason is refused without writing).
`entriesSha256` binds registrations and entries, so a hand edit, or an entry without a registration and
reason, blocks; restore the file from Git and use the commands. A green run with entries left reports
`recordedA11yDebt=<N>`; that is registered debt, not a WCAG compliance claim.

## Claimed DS dev warnings

`npm run audit:a11y` also collects the design system's dev warnings. The DS runs its dev checks only in
non-production builds (a production build carries none of the checks, messages or code registry), so for
each web app the audit makes one more build in development mode (`NODE_ENV=development vite build`, with the
app's own Vite and config, into a temporary folder) and opens that build's entry page, plus each page in
`apps/<app>/audit-pages.json`, with its collector on the page; axe still measures `apps/*/dist`, the production build users get. Every warning carries a code registered in the DS (`@qijenchen/design-system/dist/lib/dev-warnings.js`;
rules in the DS `src/lib/README.md` "dev-warnings.ts"). A **misuse** warning blocks and cannot be claimed:
change the code that triggers it. A **tradeoff** warning (a legal choice with a consequence, for example
`datatable/middle-row-height-varies`: an explicit `verticalAlign="middle"` table whose rows differ in height)
blocks until the product claims it in `governance/ds-dev-warning-claims.txt` (product-owned; a missing file
claims nothing). One claim per line, `#` starts a comment:

```text
# code | which one | reason
datatable/middle-row-height-varies | Approvals | Owner chose centered rows; taller rows drift down by design
```

"Which one" is the name the warning records (for DataTable: the table's `aria-label`, else its
`aria-labelledby` text, else its `id`; `-` when it has none). A claimed warning prints and passes; claiming a
misuse code or a code the DS does not register blocks; a claim that did not fire this run only prints (the
warning usually depends on data the build does not contain). Residual: the collector sees each app's
entry page and the pages listed in `audit-pages.json` as they first open, not other routes or states that need interaction.

## Reasoned exemptions

The shipped content checks (write-time hooks and the same hooks replayed by `governance:check` and
`Verify consumer`) default to the DS norm and block deviations; they are never downgraded to warnings.
The DS cannot foresee every product situation, so a product with a reasonable cause may exempt one
place itself without waiting for DS approval:

- Write the marker that the block message names, followed by a colon and a concrete reason, in a
  comment on that line (or the line directly above), e.g. `// @<rule>-ok: <reason>` or
  `{/* @<rule>-allow: <reason> */}`. An environment-variable bypass only works at write time; CI never
  sees it, so the committed marker is the only exemption CI accepts.
- A marker exempts one place: its own line, or, when nothing else is on its line, the next line of code (a tag or
  template string that starts there counts to its end). It never exempts the file: a marker at the top of a file
  covers only the line under it, and each further place needs its own. Three rules judge a whole block
  (`@section-header-ok`, `@handcraft-table-ok`, `@two-pane-dialog-ok`): their marker covers the element it sits on, up to
  its closing tag. `@form-validation-ok` for a hand-written error state goes on the line that declares the state.
- An empty reason (only the colon, or only a comment closer after it) still blocks.
- The marker counts only right after the comment opener (`//`, `/*`, `{/*`, `<!--`, `#`), at the start of a
  line inside a block comment, or right after another marker there. A marker name mentioned in comment
  prose or inside a string neither exempts the line nor uses up the quota.
- Within the quota (fewer than 3 marker kinds and fewer than 5 markers per file, at most 10 per
  `apps/<name>` or registered `packages/<name>`) any reasoned marker passes. Past the quota each marker needs a reason specific to its
  line: at least 10 characters and not repeated within the same content.
- Every `governance:check` run lists the exemptions: the text report prints how many times each marker
  occurs, and `--json` carries every entry (file, line, marker, reason) in `evidence.exemptions`. The DS
  reads the receipts products send back (`docs/04-ds-upgrade.md`, Report the checks back to the design
  system) and turns recurring reasons into spec cases.

## Accounting for an upgrade

Every required change in the design-system change ledger (`changes` in `ds-changes.json`) needs an outcome in the
product: changed, not applicable with the reason, or a backlog row. An upgrade is finished when each one has it.
After `npm run ds:migrate -- upgrade`, `typecheck`, `lint:imports`, and `build`, run:

```text
npm run ds:migrate -- account --root . [--from <old-version>] [--report account.md]
```

- It looks at the whole product. Only a look at everything can say that something is not used, so with `--source` (a
  preview of some paths) the report names the paths it looked at and the rest, lists what it did not find as not finished
  instead of not applicable, leaves the record alone, and exits 1.
- It covers every version crossed, in one list. `--from` is needed the first time when the version bump is already
  committed; later runs continue from the previous record, and entries left unanswered by an earlier upgrade stay on the list.
- It answers what a machine can: `clear` = the product does not use it (no use found, or nothing it names is imported)
  or the entry says nothing needs to change; `checked` = `typecheck`, `governance:check`, `lint:imports`, or
  `audit:a11y` fails while the old form remains, so a green run is the proof. The report prints the reason for each.
  Anything it cannot tell is asked, never assumed.
- The rest it writes to `dsUpgrade.entries` in `governance/backlog/items.json` as `pending`, with the files to look at in
  the report. Answer each one there, then run the command again:
  `{ "id": "…", "outcome": "changed", "note": "<commit, PR, or file>" }`,
  `{ "id": "…", "outcome": "not-applicable", "note": "<why>" }`, or
  `{ "id": "…", "outcome": "backlog", "item": "TASK-12" }` (a row in `items`).
- Exit code 1 means entries are still unanswered: the upgrade is not finished. Exit code 0 means it is. Commit the record in the upgrade PR.
- `dsUpgrade` is `{ from, to, entries, auto: { clear, checked } }` and holds the latest upgrade only; Git keeps earlier ones.
- `governance:check` reads the record and blocks: `GOV-DS-UPGRADE-001` when an entry has no valid answer,
  `GOV-DS-UPGRADE-002` when the installed version is newer than the record, or an upgrade in Git history has no record. A
  repository that never upgraded, a rollback to an older version, and a repository whose code is still exactly the product
  template the installed version ships (the template repository itself) have nothing to account for. Before
  there is a record, the check reads the version before the upgrade from Git. A checkout that cannot show it (the shallow
  checkout in CI) passes, and the output says that the upgrade record was not checked, so run the check locally for the
  first upgrade; once there is a record, CI blocks too. A record with the wrong shape blocks as `GOV-BACKLOG-001`.
- `npm run setup:all` runs the same check, and removes the `node_modules` it installed when the check blocks. The `account`
  command lives in there, so on a new machine or a branch pushed by the upgrade workflow, run
  `npm ci --legacy-peer-deps --ignore-scripts` first, then `account`, then `npm run setup:all`.

## Backlog and handoff

`governance/backlog/items.json` is product-owned and is the one home for this repository's open work:
requests, decisions, bugs, and everything waiting on the design system. The template ships it empty; a
missing file is the same as an empty one, and `governance/backlog/` holds only this file. Its optional top-level
`dsUpgrade` is the record described in "Accounting for an upgrade" above. Handoff
folders, planning documents, specs, and code comments never keep a second list; they cite the row id
(for example `TASK-12`). Update the row in the same PR as the work: finished → `done` with `doneRef`
(the commit or PR), not doing it → `dropped` with `droppedReason`, partly done → rewrite the title and
evidence to say what is left. Rows are never deleted.

Format (any other shape blocks as `GOV-BACKLOG-001`): `{ "schemaVersion": 1, "items": [...] }`. Each row
has `id` (an uppercase prefix and a number, such as `TASK-12`; the `BL-` prefix belongs to design-system
ids), `title`, and `status` (`open`, `in-progress`, `blocked`, `waiting-upstream`, `done`, `dropped`);
`blocked` needs `blockedReason`, `done` needs `doneRef`, `dropped` needs `droppedReason`; `dsBacklog`,
`evidence` (file:line, or a command and its output), `verifiedAt`, and `notes` are optional.

Work that waits on a design-system fix:

- The row uses status `waiting-upstream` and lists the design-system backlog ids it waits on in
  `dsBacklog: ["BL-123"]` (ask the design system for the id when you report the problem). A `waiting-upstream` row
  without `dsBacklog`, or another open row whose title, `blockedReason`, or `notes` say it waits on
  upstream or the design system but has no `dsBacklog`, blocks as `GOV-DS-WORKAROUND-003`.
- Each workaround in code carries a marker on its line or the line above:
  `// @ds-workaround BL-123: <why the workaround exists>` (`{/* … */}` in JSX, `/* … */` in CSS). Only
  `@ds-workaround` right after a comment opener (`//`, `/*`, `{/*`, `#`, `<!--`, or a block comment's leading `*`)
  is a marker; comment prose or a string that mentions the name is not. A marker
  without an id or a reason, or whose id is not in the `dsBacklog` of an open row, blocks as
  `GOV-DS-WORKAROUND-002`.
- The installed package's change ledger (`node_modules/@qijenchen/design-system/ds-changes.json`) records
  the design-system backlog ids each release resolved (`backlog` on its entries; the GitHub Release lists
  them in a section of their own). After an upgrade, every marker and open row whose id the installed
  release resolved blocks as `GOV-DS-WORKAROUND-001`, naming the file:line or row and the ledger entries.
  In the upgrade PR, remove the workaround, use the design-system fix, drop the id from `dsBacklog`, and
  mark the row `done` when nothing is left.

## Publishing npm packages

When a workflow in `.github/workflows/` publishes to npm, `governance:check` blocks as
`GOV-NPM-PUBLISH-001` unless the same workflow runs
`node scripts/verify-registry-install.mjs --candidate=<the .tgz file(s) it publishes, comma-separated>` before
that publish, in a way whose failure stops it. A repository whose workflows publish nothing is not affected.
What counts as a publish and as "before", what the verification covers, and where it runs:
`docs/04-ds-upgrade.md`, "Publishing an npm package from this repository".

## Verification boundary

Use `npm run verify:consumer` before a PR: it runs `governance:check` and the rest of the `Verify consumer`
checks (typecheck, lint:imports, build, audit:a11y), listed only in that `package.json` script, which
`audit.yml`, `.gitlab-ci.yml`, and the pre-push hook written by `setup:all` call. Without GitHub, the
pre-push hook is the gate before a push (`git push --no-verify` skips it once and `governance:check` lists
the pushed commit as `GOV-PRE-PUSH-001`), and a closed network without a declared Playwright browser
mirror is listed as `GOV-A11Y-COVERAGE-001` (the browser accessibility measurement runs nowhere); both are
warnings, not failures (docs/01-first-time-setup.md "Without GitHub"). In that declared closed network,
`audit:a11y` without a browser prints one `沒量到:` line naming the declaration, checks only the four rules
that need no browser, and does not fail the chain for the missing browser; every other check still fails on
errors, and without the declaration a missing browser fails (`INSTRUMENT-FAIL`). A local or cloud run proves deterministic
repository conformance on that host; it does not by itself prove external GitHub protection or
provider-runtime certification. Those claims require current target-bound evidence and independent
external readback.

The check replays every shipped hook over every product source file. Replays run in parallel
(`--replay-concurrency <1–64>`, default the smaller of 8 and the CPU count, at least 2) and results are
read in file-then-hook order, so the report is byte-identical for every value. Each replayed hook
declares the file extensions it reads (`# @replay-path-suffixes:`, followed on the next line by the
hook's own early exit for every other extension), and the check starts a hook only for files with a
declared extension. A hook whose rule can only fire on certain words also declares them
(`# @replay-content-any:`, same next-line rule), and files without any of them are skipped too;
`evidence.staticReplay.prefilteredPairs` counts all skipped pairs. Within one run
the per-app escape-marker count is computed once and shared by the replays (a private directory that
the check creates and removes). `--replay-reference` turns all of this off and replays every file with every
hook, as before 2026-12-04; the diagnostics are the same either way. A build output nested
below a protected root (for example `apps/<name>/<sub-project>/dist`, under one of the output names the
checker lists) is not product source only when Git lists that whole directory as untracked and
ignored; any tracked file in it is replayed, and discovery checks still walk into it.
