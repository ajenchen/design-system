# DS Product Template

GitHub template for product apps that consume [`@qijenchen/design-system`](https://github.com/ajenchen/design-system). Use this repository when the product should receive the design system and its governance without carrying DS source.

## What is guaranteed at Day 0

The repository snapshot already contains the provider-neutral bootstrap and generated adapters before any AI session or npm lifecycle runs:

- `AGENTS.md` — shared instructions and SSOT pointers for Codex and other compatible agents.
- `CLAUDE.md` — thin Claude Code adapter importing `AGENTS.md`; no duplicate shared policy.
- `.claude/` and `.codex/` — native hook wiring generated from one event authority and routed through the same dispatcher/corpus; each provider's supported subset and every missing-event hard-gate fallback are locked in the manifest.
- `.claude/skills/` and `.agents/skills/` — equivalent generated views of every classified consumer skill.
- `governance/lock.json` — immutable BOM binding exact package versions to instruction, hook, and skill digests.
- `governance/consumer-governance.md` — upstream-managed explanatory guide delivered and hash-checked by the same BOM; it does not replace the machine authority.
- The same lock binds `protected-base-reconstruction-v2` plus the exact protocol specification, closed schema, and validator implementation digests; an old consumer without this complete marker is not eligible for ordinary `sync-all`.
- `npm run governance:check` — invokes the exact installed read-only hard gate at
  `node_modules/@qijenchen/design-system/ds-canonical/fork/consumer/governance-check.mjs`; it
  remains authoritative with native hooks disabled.
- For local feedback on a small edit under an app’s `src/`, run `npm run governance:check -- --preview-changes`.
  For JS, TS, JSX, TSX and CSS changes, the preview lists the files whose hooks it replays.
  Theme checks can also flag unchanged components that use a class removed from your CSS.
  Exit 3 means the preview found no blockers. It produces no attestation. Ambiguous changes trigger a full run.
- `npm run lint:imports` also checks literal DS component usage. Layer and motion hints are advisory, and so are the reminders for rows built from `ItemAvatar` / `ItemContent` / `ItemLabel` (row spacing, divided rows, list avatars; `node_modules/@qijenchen/design-system/src/patterns/element-anatomy/item-anatomy.spec.md`).
  For delivery, set `DS_REQUIRE_BROWSER=1` in the environment running `npm run verify:consumer`.
  This fails if only static checks ran. In a closed network, point `PLAYWRIGHT_BROWSERS_PATH` at
  the approved directory containing both matching Chromium and headless shell installations.

No Claude plugin is required. Session startup never installs packages, resolves `@beta`/`latest`, or rewrites the checkout. Native hooks provide fast feedback; the provider-neutral check supplies the deterministic decision. Merge enforcement comes from protected `main` requiring that check.

The authenticated consumer predicate corpus currently requires Node 22.13.0+, Git, Bash, `jq`, and
Python 3. The provider-neutral checker verifies these tools and fails closed if one is absent. On
Windows, use the committed Linux dev container or WSL2. Native Windows is explicitly unsupported
and fails closed; it may not be relabelled as WSL2/devcontainer or as an unspecified "equivalent"
runtime. Native hook absence never counts as certification and protected CI remains required.

## First setup

1. Click **Use this template** on GitHub, then clone the new product repository.
   Without GitHub, the npm package ships the same scaffold:
   `npx --package @qijenchen/design-system@<exact version> qijenchen-ds-init my-product` writes files that are
   byte-identical to this repository at that release (paths, bytes, executable bits) into a new or empty folder.
   The one exception is `package-lock.json`: the npm package ships it without the design system's own two entries;
   run `git init` and `npm install --package-lock-only` before step 2 to add them. Every other locked version stays
   the same, so the same release gives the same dependency versions on any day and from either entry point. Adding `--setup` to that command runs
   `git init` (skipped when `.git` exists), `npm install --package-lock-only`, and step 2 for you, in order;
   it stops at the first failing step with a non-zero exit and prints the commands to resume from there.
   Either way, the GitHub remote and its protection are yours to set up. The npm-created folder has no
   remote: create an empty GitHub repository, then `git remote add origin <url>` and push `main`. For both
   entry points, protect `main` with a branch ruleset: merges go through a pull request (0 approvals,
   conversations resolved), the only required status check is `Verify consumer` (from `audit.yml`), and
   force pushes and deletion are blocked. `AGENTS.md` assumes this protected `main` (one task, one
   branch, one PR into it); nothing in this repository can turn it on for you.
2. Install the committed snapshot:

   ```text
   npm run setup:all
   ```

3. Reopen Claude Code, Codex, or another agent that reads `AGENTS.md`/Agent Skills **in the repository
   root**, and trust the folder when asked (Claude Code asks on the first open). A session opened in
   another folder loads none of the repository's rules, hooks, or skills and shows no warning; in an
   untrusted folder, `AGENTS.md`/`CLAUDE.md` are not loaded. No command can reopen the agent for you.
4. Create the first product app:

   ```text
   npm run create-app order-dashboard
   npm install --legacy-peer-deps --ignore-scripts
   npm run storybook
   ```

   This creates a web app. For another platform, such as iOS, install that platform's component package
   and follow its own README to create the app; register the package as described in
   `governance/consumer-governance.md` "Skills from other packages".

5. Before a PR, run `npm run verify:consumer`: the same checks as the `Verify consumer` CI job (governance:check, typecheck,
   lint:imports, build, audit:a11y; the list lives only in `package.json`). Without GitHub, see docs/01-first-time-setup.md
   "Without GitHub" (GitLab CI file, pre-push check, manual upgrades).

### Check UI states that appear after interaction

In `apps/<app>/audit-states.json`, list representative read-only actions that expose content
beyond the initial screen. Use accessible names from the built app. For a Search button with
`aria-haspopup="dialog"` that opens a dialog also named Search and restores focus on Escape, use

```json
[{"id":"search","trigger":"Search","role":"dialog","name":"Search","returnFocus":true}]
```

Run `npm run build` and `npm run audit:a11y` with a browser available. The audit visits a new page
for each case, activates the named button, search field or tab, and checks the rendered state
with axe and the installed DS geometry rules. The same page is resized for the geometry checks.
Axe runs at the initial size and each measured size. Each rule counts a given DOM node once per state even when its selector changes.
For frames without a node reference, the audit compares axe target paths.
When the page reports a visible busy region, the audit allows time for it to finish. A lingering
`aria-busy` hint means the loaded content still needs verification.
When axe cannot determine a result, the audit groups the affected states and viewport sizes by
rule and reason. For example, `color-contrast/bgOverlap` means axe could not identify the background.
Check the rendered text against its actual background. A completed run can still need manual review.
Findings seen only after resizing use `responsive--` so existing debt cannot cover a new target.
An entry hint counts eligible popup controls missing from the declared first steps. It never opens
them automatically. Check which ones expose distinct content or behavior and list safe examples.
The count cannot cover unmarked, nested or initially hidden controls.

Supported targets are `dialog`, `alertdialog`, `menu`
and `tabpanel`. Use a unique, stable id for each case. Match the accessible names of the trigger and the target separately.
Both must be nonempty. A named button can open a menu with no accessible name. Leave that
case out of the file and report the missing name. A missing, ambiguous or already visible
target cannot prove a transition. With no file, the audit measures the entry screen only. Add `"returnFocus": true` only for
a dialog or alert dialog that promises to return focus to its opener. In that case, the audit
checks focus entry and presses Escape once after measuring the last viewport. It verifies
that the dialog closes and focus returns to the original trigger. After focus returns, the audit
samples pointer targets without pressing the trigger again. If other elements intercept every
sample, check for a leftover overlay. This observation alone cannot establish a violation.

Use `via` when reaching a state requires earlier actions. This example opens Tools, selects
Advanced in that dialog, and checks the Format toolbar in that panel.

```json
[{
  "id": "format",
  "via": [
    { "trigger": "Tools", "role": "dialog", "name": "Tools" },
    { "trigger": "Advanced", "role": "tabpanel", "name": "Advanced" }
  ],
  "role": "toolbar", "name": "Format", "trigger": "Bold", "next": "Italic"
}]
```

Each step uses the same safe controls. Its trigger must be inside the previous target. The
opened content itself can be in a portal. The audit waits for each target and measures the
final state. To check an intermediate screen with axe and geometry, list it as its own case.
Use only local read-only flows. Scripts, selectors, links and form submissions are unsupported.

For a read-only dialog opened by a menu item that disappears, use one explicit menu step.

```json
[{
  "id": "inspect", "menuDialog": true,
  "via": [{ "trigger": "More", "role": "menu", "name": "More" }],
  "trigger": "Inspect", "role": "dialog", "name": "Inspect", "returnFocus": true
}]
```

Add `data-audit-opens="inspect"` to both the menu button (`type="button"`, `aria-haspopup="menu"`)
and the specific `div[role="menuitem"]` inside that menu. Use the case id as the value. Each step
must match a single marked control by accessible name. Keep nested controls and forms out of this
path. With `returnFocus`, Escape must restore focus to the same menu button. Review both handlers
before opting in. Never mark actions that change data, such as marking messages as read.
The audit also checks the open menu before its items disappear. An explicit single-step menu
with the same trigger and name keeps its existing ID. Otherwise the audit replays the marked
menu button in a separate page under `menu--inspect`, without selecting a menu item.

For a persistent horizontal `toolbar`, choose two visible, enabled buttons by accessible name.
`trigger` must be the initial Tab stop and `next` the expected destination of ArrowRight.
At the last viewport, the audit starts each Tab, Shift+Tab and ArrowRight check at `trigger`.
Both Tab directions must leave the toolbar. If ArrowRight reaches `next` and the toolbar owns
both buttons’ arrow keys, the audit presses ArrowLeft from there and expects focus back on
`trigger`. It skips that return step when a nested control handles its own arrow keys.
The report lists the keys actually tested. The audit never activates the toolbar buttons.
Omit `via` for a toolbar on the entry screen. Test shortcuts, nested controls and the rest
of the focus order separately.

### Check pages beyond the entry screen

The audit opens the entry screen only, unless `apps/<app>/audit-pages.json` lists more pages. List one
representative address per kind of page, such as one project rather than every project:

```json
[
  { "id": "projects", "path": "#/projects", "role": "heading", "name": "Projects" },
  {
    "id": "project",
    "path": "#/projects/launch-plan",
    "role": "heading",
    "name": "Launch plan",
    "states": [{ "id": "share", "trigger": "Share", "role": "dialog", "name": "Share" }]
  }
]
```

- `path` is an address in the same app: a hash or query (`#/projects`, `?view=archive`), a path
  (`/projects`) or another built page (`help.html`). A path with no built file and no extension is served
  `index.html`, as a host with a single-page fallback does.
- `role` and `name` identify an element that only that page shows: `heading`, `region`, `main`,
  `complementary`, `article`, `form`, `table`, `grid`, `treegrid`, `list`, `tabpanel` or `dialog`. The audit
  measures after the element appears. If it never appears, or the entry screen already shows it, the page
  was not measured and the audit fails. This catches a mistyped address that falls back to the entry screen.
- `states` is optional and uses the `audit-states.json` format, including layout entries.

Each page gets the same checks as the entry screen: axe, the DS geometry rules, truncated text and DS dev
warnings. Findings use `page-<id>--`, and `page-<id>--state-<state id>--` for a state on that page, so debt
recorded for one page never covers another. A page takes about 3 seconds, plus up to 10 more when it has
many truncated texts, because the audit points at each one. The audit names links on the measured pages that
the list does not cover. It cannot see pages reached only through buttons, so add those yourself.

### Check a legacy header or sidebar row

Prefer `ChromeHeader`, the `AppShell` header slot and `SidebarMenuButton`. For a hand-built
header the audit cannot identify, or a single-line row that predates the DS size marker,
add entries to the same `audit-states.json` array. Use each element's existing DOM id.

```json
[
  { "id": "inbox-title", "layout": "header" },
  { "id": "tasks-row", "layout": "sidebar-row", "size": "md" }
]
```

These entries measure the initial screen without actions or extra pages. Each id must be
unique across cases, start with a lowercase letter, and use lowercase words or digits
separated by single hyphens. Each element must be visible exactly once at both audited
widths. The header uses `--chrome-header-height`. The row uses the installed DS field height
for its size and density, including the avatar minimum. Conflicting size markers, missing
elements and multi-line rows make the declared measurement inconclusive and fail the audit.
Without a declaration, automatic checks still apply. An unmarked row can only be compared
with the set of allowed heights.

### Local, cloud, and container setup

Use the same canonical fresh-checkout bootstrap everywhere; run it locally and configure it explicitly in each hosted environment:

The Node.js version has one source: the managed `scripts/.node-version` (an exact `X.Y.Z`, delivered
and updated by `npm run sync-all`; it lives under `scripts/` because an upgrade can only deliver managed
files inside the paths its transaction owns). CI (`actions/setup-node` `node-version-file`), the dev
container image, and `scripts/cloud-setup.sh` use it, and the design-system repository checks they
agree before a release ships. Netlify cannot read it (Netlify reads only a `NODE_VERSION` environment
variable or a `.node-version` / `.nvmrc` in the site's base directory), so set the site environment
variable `NODE_VERSION` in the Netlify UI to the version in `scripts/.node-version` and update it when
a release note says that file changed. The production build in `netlify.toml` compares the two and stops
when they differ; previews do not. A product created before that check copies the `[context.production]`
block from the template. `engines.node` is the wider range
consumers may run.

- Local macOS/Linux: install the Node.js version in `scripts/.node-version` (nvm, fnm, mise, or the
  official installer), then run `npm run setup:all` from the repository root.
- Hosted environments run the managed `scripts/cloud-setup.sh` (delivered and updated by
  `npm run sync-all`): it installs the exact Node.js in `scripts/.node-version` from the official release on
  nodejs.org, verifies the archive against the release's `SHASUMS256.txt`, runs `npm run setup:all`
  with that Node.js, and returns that command's own exit status; a failed download or checksum exits
  non-zero. The environment itself keeps only the short Setup script below: it enters
  `<repository-folder>` when the session starts one level above the checkout (the official guide does
  not document the script's working directory; a Setup script run on Claude Code on the web started in the directory that
  contains the checkout, with the repository in its own subfolder), skips with exit 0 when that folder has no
  `scripts/cloud-setup.sh` (another repository), and
  otherwise returns `cloud-setup.sh`'s exit status. Replace `<repository-folder>` with this
  repository's folder name; left unreplaced, it still works when the session starts at the repository root.
- Codex Cloud: set both the environment **Setup script** and **Maintenance script** to the script
  below. Codex runs setup after checkout and maintenance after restoring a cached container, and setup
  scripts run with internet access, as described in the [official Codex Cloud environment guide](https://developers.openai.com/codex/cloud/environments);
  its **Set package versions** setting does not document exact-patch pins, so `cloud-setup.sh` installs
  the exact `scripts/.node-version` itself.
- Claude Code on the web: put the Setup script below in an environment used only for this
  repository's sessions. The official guide says the setup script runs the first time you start a
  session in an environment; when it finishes within roughly five minutes the filesystem is saved as a
  snapshot that later sessions start from, skipping the setup script, and the script runs again only
  when the environment's setup script or allowed network hosts change or the cache expires after
  roughly two days. The guide does not say the cache is kept per repository, so in an environment
  shared with other repositories (such as **Default**) a first session for another repository makes
  the script skip, and this repository's later sessions start from a snapshot with neither the exact
  Node.js nor a completed `setup:all` (not yet measured). To add the environment: on the new-session
  screen at claude.ai/code open the environment selector (the first control in the row under the
  message box), select **New environment**, set **Network access** to **Limited** with **Allow package
  managers** checked, paste the script into **Setup script**, select **Add environment**, and choose
  that environment in the selector whenever you start a session for this repository. The official
  guide documents that the script runs as root on Ubuntu 24.04 before Claude Code launches, that each
  session's VM is x86_64, that the environment's own variables are not set yet, that a script that exits
  non-zero makes the session fail to start or start without what it failed to install, and that the
  preinstalled Node.js versions are 20, 21, and 22 (22 on `PATH`). `nodejs.org` is on the default
  allowlist of **Limited** network access with **Allow package managers** checked; if that box is
  cleared, add `nodejs.org` under **Allowed domains**.
  Because the short script itself does not change when `scripts/cloud-setup.sh`, `scripts/.node-version`,
  or the committed lock change in the repository, such a change does not rebuild the cached snapshot
  (only an edit to the environment's setup script or allowed hosts, or the roughly two-day expiry,
  does). `setup:all` only requires Node.js 22.13.0 or newer, so it does not flag a session that still
  has the previous `scripts/.node-version`. After such a change (for example a design-system upgrade),
  either run `bash scripts/cloud-setup.sh` in the session (the same approach the guide gives for a
  setup script change: run the commands in the session), or save any edit to the environment's Setup
  script so the next session rebuilds the snapshot. If the environment's first session ran before this
  repository had `scripts/cloud-setup.sh`, the cached snapshot holds that skip; rebuild it the same way.
  To check a new session, run `node --version` (expected: the version in `scripts/.node-version`) and
  `npm run governance:check` (it runs the checker that `setup:all` installs, so it fails when setup did
  not complete). The installed Node.js is also linked into `/usr/local/bin`, but a session's own `PATH`
  puts the preinstalled `/opt/node22/bin` ahead of it (measured in a workspace session; the guide says
  22 is on `PATH` by default), and a Setup script's `export` does not reach the session. So the
  SessionStart hook pins each session's Node.js to `scripts/.node-version`: in a cloud session it runs
  `scripts/cloud-setup.sh --pin-session-path`, which appends `export PATH="/opt/node-v<version>/bin:$PATH"`
  to the session environment file that every later command runs first (the documented route in
  [Persist environment variables](https://code.claude.com/docs/en/hooks#persist-environment-variables));
  it skips local sessions, and when that Node.js is missing it warns at session start without
  blocking. Repository hooks load only in a single-repository session outside a project thread
  ([Setup scripts vs. SessionStart hooks](https://code.claude.com/docs/en/cloud-environments#setup-scripts-vs-sessionstart-hooks)).
  Codex Cloud runs the Setup script in a separate shell from the agent, so `cloud-setup.sh` writes the
  same line into a marked block at the top of `~/.bashrc`, as the
  [Codex Cloud environment guide](https://developers.openai.com/codex/cloud/environments) recommends
  for anything that must persist. To check a session's Node.js, run `command -v node; node -v`
  (expected: `/opt/node-v<version>/bin/node` and the version in `scripts/.node-version`). See
  [Setup scripts](https://code.claude.com/docs/en/cloud-environments#setup-scripts),
  [Environment caching](https://code.claude.com/docs/en/cloud-environments#environment-caching),
  [Configure your environment](https://code.claude.com/docs/en/cloud-environments#configure-your-environment),
  [Default allowed domains](https://code.claude.com/docs/en/cloud-environments#default-allowed-domains),
  and [Setup script failed](https://code.claude.com/docs/en/web-quickstart#setup-script-failed).

  One line (enters the repository folder when the session starts one level above it; skips quietly
  when `scripts/cloud-setup.sh` is absent):

  ```bash
  cd "<repository-folder>" 2>/dev/null; [ ! -f scripts/cloud-setup.sh ] || exec bash scripts/cloud-setup.sh
  ```
- GitHub Codespaces/devcontainer: the committed `postCreateCommand` invokes the same
  `setup:all` implementation after checking the pinned system tools.

The environment's npm is only the launcher for `npm run setup:all`. Once the committed Node
script starts, it reads the canonical npm tarball URL and SHA-512 from the committed lock, downloads
those bytes with Node HTTPS, closed-parses them into a disposable root, probes that exact CLI, and
uses the same independent runtime for both the lifecycle-disabled install and registry-signature
verification. Neither PATH npm nor an ignored `node_modules/npm` is executed as authority. It then
calls the exact installed provider-neutral checker with hooks off. This repository proof assumes the
committed Git snapshot, Node runtime/TLS, and canonical registry endpoint are not malicious; it
cannot certify a hostile host. Any step failing stops setup. Repository SessionStart remains verification-only; it never installs
or repairs dependencies. The same `setup:all` works on local macOS/Linux, Codex Cloud, Codespaces, and other Linux
devcontainer hosts; Claude Code on the web runs it through the Setup script above (see the network
note below). Native Windows is unsupported; use WSL2 or the committed Linux
dev container.

Outbound HTTPS that a proxy re-signs (Claude Code on the web, most corporate proxies) works when
the proxy CA is in the host system trust store and Node.js is 22.15.0 or newer: every registry
request in the locked setup chain then trusts Node's bundled CA store plus the system store (the
exact npm runs with `--use-system-ca`) and still ignores CA and `NODE_OPTIONS` environment
variables. A credential-free `HTTPS_PROXY` / `NO_PROXY` is used only for routing and adds no trust
(TLS still trusts only those two stores); a proxy URL that carries credentials is still ignored. On
Node.js 22.13.x–22.14.x the locked npm trusts only Node's bundled store, so such a host needs
Node.js 22.15.0+. Install a proxy CA into the system trust store; `NODE_EXTRA_CA_CERTS` or
`SSL_CERT_FILE` alone is not used.

Network on Claude Code on the web: the locked setup connects directly unless a credential-free
`HTTPS_PROXY` is set, in which case every host outside `NO_PROXY` goes through that proxy (routing
only, see above). Besides the npm registry, the registry signature audit (`audit signatures`)
downloads Sigstore TUF metadata from `tuf-repo-cdn.sigstore.dev`, and `setup:all` downloads the locked
Playwright Chromium from `cdn.playwright.dev` (fallback `playwright.download.prss.microsoft.com`); with
**Limited** network access, add those hosts under **Allowed domains** when they are not already allowed. In a Setup script run there no
proxy variable was set and both hosts were reached directly; inside a session that CDN is reachable
only through the session's credential-free `HTTPS_PROXY`, which the locked setup forwards, so when `setup:all` is rerun in the session (for example after a committed-lock change) the
signature audit reaches that CDN through the proxy. A
session where `setup:all` did not complete is degraded; do not claim compliance there.

Successful `setup:all` output is intentionally scoped as `scope=local-bootstrap`,
`providerCertification=not-checked`, and `externalActivationRequired=false`. Ordinary bootstrap is
complete on its own; per-surface certification and external activation are opt-in hardening lanes,
not preconditions.

### Company npm registry mirror (Artifactory, Nexus, Verdaccio)

Without a configuration every install and governance step uses `https://registry.npmjs.org/`. A
network that can reach only a company mirror commits one file, `governance/npm-registry.json`
(product-owned: `sync-all` never writes it; delete the file to go back to the official registry):

```json
{
  "schemaVersion": 1,
  "registry": "https://artifactory.example.com/artifactory/api/npm/npm-remote/",
  "auth": { "kind": "environment-variable", "name": "ARTIFACTORY_NPM_TOKEN" }
}
```

- `registry` is the npm endpoint your mirror documents (Artifactory:
  `https://<host>/artifactory/api/npm/<repo>/`; Nexus: `https://<host>/repository/<repo>/`).
  `https://` and `http://` are accepted, without user name, password, query, or fragment; the trailing
  slash is added. For `https://` the TLS certificate must chain to the Node.js bundle or the host system
  trust store (Node.js 22.15.0+ reads the system store).
- A plain `http://` mirror installs normally (from 0.1.0-beta.163), and every `setup:all` prints a `GOV-NPM-REGISTRY-NOTICE`
  block naming what plain HTTP cannot protect. Packages already in `package-lock.json` must still match
  their SHA-512, so a modified tarball still fails. But the hashes written when you add or upgrade a
  package arrive over the same plain connection (create and update the lock on a machine that reaches
  `https://registry.npmjs.org/`); the signing keys, signatures, advisories, and attestation list arrive
  over it too, so someone on the network path can replace them together; and a mirror token is sent in
  clear text. Use `https://` whenever the mirror offers it.
- `"closedNetwork": true` (optional; only `true` is accepted, delete the key for the default) declares a
  network that reaches neither `registry.npmjs.org` nor `tuf-repo-cdn.sigstore.dev`. Setup then never
  contacts them: registry signatures are verified against the mirror's own `-/npm/v1/keys` (a bad
  signature still fails), and the vulnerability audit runs against the mirror's
  `-/npm/v1/security/advisories/bulk` (a real advisory still fails). Whatever the mirror does not serve,
  and attestations (they need the Sigstore trust root), are not checked; setup continues and lists each
  such check in the same `GOV-NPM-REGISTRY-NOTICE` block. The lock SHA-512 is still compared. Nothing
  is downgraded without this key: an unreachable endpoint still stops setup, either with
  `GOV-NPM-REGISTRY-002` or, when npm's own registry-signature audit cannot reach the Sigstore trust
  root, with the failing setup step's own error. With this key, a failed browser download produces
  `GOV-PLAYWRIGHT-NOTICE`. Without a configured browser mirror, `governance:check` reports
  `GOV-A11Y-COVERAGE-001` even on a machine with a working browser. Check the browser and version
  printed by `npm run audit:a11y`. For acceptance, set `DS_REQUIRE_BROWSER=1` in the environment
  before running `npm run verify:consumer`. This makes a missing browser measurement fail the run.
  See [Playwright 瀏覽器](docs/05-troubleshooting.md) for offline installation and result interpretation.
- `"playwrightBrowserMirror": "<url>"` (optional; from 0.1.0-beta.168) names a company-internal copy of the
  Playwright browser downloads, laid out like the Playwright CDN (`<url>/builds/chromium/<revision>/…`;
  https://playwright.dev/docs/browsers). `setup:all` downloads the browser from it (Playwright's
  `PLAYWRIGHT_DOWNLOAD_HOST`, set only from this file; the variable in your environment is still stripped) and
  still reads back the exact version. The URL follows the same rules as `registry` (no credentials, query, or
  fragment).
- Upgrades follow the same key from 0.1.0-beta.164: `sync-all` then needs only the npm registry, not GitHub
  or `tuf-repo-cdn.sigstore.dev`, and a network that reaches only `https://registry.npmjs.org/` itself
  declares the key together with the official registry. The exact file form, what such an upgrade checks
  instead, and what to do when npm rotates its signing key are described once, in docs/04-ds-upgrade.md,
  "Networks that reach only npm".
- `auth` is optional. `environment-variable` names the variable that holds the token (only the name is
  committed; the value stays in your shell or CI secret). `{ "kind": "user-npmrc" }` instead takes the
  one `//<host>/<path>/:_authToken=` (or `:_auth=`) line for that mirror from your `~/.npmrc`. Either way
  only that single line is written into the temporary npm configuration of the locked steps; the token
  never enters the repository, an environment variable of the locked steps, or the logs.
- The mirror source is read only from this committed file. `NPM_CONFIG_*` / `npm_config_*` variables are
  still stripped from every locked step, so the environment cannot redirect downloads.
- Integrity does not depend on the URL: every package must still match the SHA-512 in
  `package-lock.json`, and on upgrade the design-system packages must also match the release BOM
  (read from GitHub), or, with `closedNetwork`, carry npm's registry signature (docs/04-ds-upgrade.md,
  "Networks that reach only npm"). `package-lock.json`
  may record either the official tarball URL or the same `<name>/-/<file>.tgz` path under the configured
  mirror; any other host fails `governance:check` with `GOV-SUPPLY-001`.
- Signatures, provenance, and the vulnerability audit read three small endpoints: `-/npm/v1/keys`,
  `-/npm/v1/attestations/…`, and `-/npm/v1/security/advisories/bulk`. They are asked from the mirror
  first; a mirror that does not forward one of them is answered by a direct read of that one endpoint
  on `registry.npmjs.org`. When the mirror does not forward `-/npm/v1/keys`, setup still verifies both
  things npm's own signature audit verifies: every registry signature against the official keys, and every
  package attestation (signed name and SHA-512 against the lock, publish keys, then the Sigstore
  signature, certificate, and transparency log through the sigstore bundled with the locked npm; its
  trust root comes from `tuf-repo-cdn.sigstore.dev`, the same host npm's audit reads). When an endpoint
  answers from neither place, or a signature or attestation fails, setup stops and names it
  (`GOV-NPM-REGISTRY-002`); no check is skipped unless the file declares `closedNetwork` (above).
- `.gitlab-ci.yml` (self-managed GitLab) runs `npm run setup:all`, which reads this file and its token variable
  (set it as a masked CI/CD variable), then `npm run verify:consumer`.
- The GitHub-hosted workflows in this template (`Verify consumer` in `audit.yml`, the upgrade receiver
  `sync-design-system.yml`) are given no mirror token: they work through the mirror only when GitHub's
  runners can reach it and it serves reads without a token. With a company-internal mirror, or one that
  needs a token, run `setup:all` and upgrades on machines inside that network (docs/04-ds-upgrade.md,
  "Where to run an upgrade").
- Plain `npm` commands you run yourself (`npm install --package-lock-only`, `npm install` after
  `create-app`) do not read this file: put the same `registry=` line (and the token line) in your
  user `~/.npmrc`, or pass `--registry=<same URL>`. The project `.npmrc` stays managed.

## Exact, reviewed upgrades

Dependencies are exact semvers, not ranges or dist-tags. Planning is syntax-only and read-only:

```text
npm run sync-all -- --to X.Y.Z
```

It reports `ok=false`, `targetVerification=deferred`, `targetVerified=false`, and `ready=false`
until immutable release/provenance evidence is actually checked. A syntactically exact target,
including one that does not exist, is never presented as ready.

Apply only on a clean dedicated branch:

```text
npm run sync-all -- --apply --to X.Y.Z
```

Upgrade one release at a time: `X.Y.Z` must be the release right after the one you have. Each release is checked against the provider snapshot of the release before it, so a skipped release stops before any change and the message names the release to apply first (`docs/04-ds-upgrade.md`, "One release at a time"). A withdrawn release is skipped: 0.1.0-beta.164 is withdrawn, so a repository on 0.1.0-beta.163 goes straight to 0.1.0-beta.165 (`docs/04-ds-upgrade.md`, "Withdrawn releases").

If `npm run setup:all` stops on an advisory published after your release, follow `docs/04-ds-upgrade.md`, "Releases that setup no longer accepts".

One `sync-all --apply` command authenticates and reconstructs the complete incoming snapshot before mutation. An ordinary upgrade may update exact dependencies plus authenticated non-executable governance data, instructions, and provider views. If the reconstructed release changes `.github/**`, `.npmrc`, `governance/bin/**`, `scripts/**`, or `package.json#scripts`, those changes travel through the same command as data in the upgrade PR diff (`GOV-UPGRADE-BOOTSTRAP-001/002` were retired on 2026-08-12 and now only print an `INFO` line per path): during the transaction only the scripts already on your protected `main` execute, and the incoming control-plane code runs only after the PR merges (`docs/04-ds-upgrade.md`). Its process-crash journal covers every path that the transaction might stage, the common instruction (`AGENTS.md`), and the prior installed tree; a failed install/materialization/check or a later invocation after SIGKILL restores the original snapshot. Run upgrades with editors and other writers quiesced: no filesystem transaction can promise to capture a non-cooperative process that keeps writing through an already-open old file descriptor. Review every permitted diff and merge through a protected PR.

Automatic template delivery is owned upstream by the design-system release mirror. It opens a normal PR containing the exact published snapshot; no dispatch reaches this template repository. The `.github/workflows/sync-design-system.yml` it carries (since 0.1.0-beta.152) is the upgrade receiver for the product repositories created from it: it validates the release dispatch, runs `sync-all` on a GitHub runner, and pushes an `automation/design-system-<version>` branch (`docs/04-ds-upgrade.md`). Protected `main` requires the single `Verify consumer` check from `audit.yml`, which performs one locked install followed by the hooks-off `governance:check`, typecheck, import lint, build, and the WCAG 2 A + AA audit of the built web apps (`npm run audit:a11y`; apps without an `index.html` are skipped and listed). Preview, visual, canary, and independent-review evidence remain optional or scheduled unless explicitly requested; they do not block the standard release path.

The release authority is the provider-neutral five-step SSOT, in this exact order:
`pr-checks → merge → publish → readback → consumer`. The upstream release mirror owns delivery to
the template repository. The product receiver consumes the immutable release event
downstream only: it pins every dynamically discovered workspace manifest, regenerates the one npm
lock, and pushes an automation branch; the upstream release orchestrator opens the PR so that
`Verify consumer` runs on it. It never opens or merges that PR, publishes, writes `main`, or replaces
mirror authority. Both status detection and staging must use
`npm run sync:workspace-dependencies -- --list-receiver-paths` rather than a hard-coded app list.

Legacy consumers that predate this v2 boundary are intentionally different from new template users: they first complete a one-time separately reviewed full-snapshot bootstrap PR (they cannot bootstrap themselves through the old updater). After that, control-plane changes travel through ordinary `sync-all` as reviewed data in the upgrade PR, like every other v2 consumer. The optional fleet/readback-chain machinery in `docs/04-ds-upgrade.md` is an opt-in hardening lane, never a precondition for ordinary `sync-all`.

### Breaking API migration and reviewed visual baselines

The exact installed DS package provides both tools in local, devcontainer, Codex Cloud, Claude Code web, and future provider environments; no model-specific plugin is required. `sync-all` delivers their package version plus the BOM-managed visual-review policy, issuer registry, and schemas to existing consumers.

```text
npm run ds:migrate -- upgrade --root . --source apps/<app>/src [--from <old-version>] --report upgrade.md
npm run ds:migrate -- account --root . [--from <old-version>] --report account.md
npm run ds:migrate -- plan --root . --source apps/<app>/src [--from <old-version>] --output codemod.json
npm run ds:migrate -- check --root . --proposal codemod.json
npm run ds:migrate -- apply --root . --proposal codemod.json --expected-proposal-digest <sha256>

npm run visual-baseline:review -- plan --root . --author <audit-label> --candidate <dir> --baseline <dir> --statements statements.json --output visual-proposal.json
npm run visual-baseline:review -- check --root . --proposal visual-proposal.json --review signed-review.json
npm run visual-baseline:review -- apply-reviewed --root . --proposal visual-proposal.json --review signed-review.json --expected-proposal-digest <sha256>
```

`upgrade` reads the change ledger shipped in the installed package (`node_modules/@qijenchen/design-system/ds-changes.json`, every section after the old version up to the installed one), applies only the entries that carry a mechanical `fix`, and prints what is left with file:line, the action, and the spec section. `account` then records an outcome for each required change a machine cannot answer and exits 1 until all have one (`governance/consumer-governance.md`, Accounting for an upgrade). Codemod ambiguity (dynamic values, old and new names together, name clashes) blocks the whole file, never a guessed edit. A visual proposal binds the governed Git origin, HEAD commit/tree, exact images, and explicit non-placeholder per-image statements; the signed human review cannot replay into another repository identity. The managed-model-broker branch is reserved but forced `not-activated` in this tool version until it directly reuses the canonical signed broker/model-authority receipt validators; digest-only pseudo activation is rejected. The shipped human policy is also currently `not-activated`, so planning works everywhere while apply intentionally fails closed until protected human issuer/policy activation exists. Neither tool commits or pushes. Transactions cover cooperating writers honoring the same lock and observed per-file pathname CAS; they do not claim parent-directory-swap resistance, storage power-loss durability, or protection from a non-cooperative old open descriptor. Git identity is a governed-workspace replay boundary, not an unbypassable identity proof against a malicious repository owner.

## Governance model

| Layer | Canonical behavior |
|---|---|
| Shared instructions | `AGENTS.md`; shared rules are not copied into provider files |
| Claude adapter | `CLAUDE.md` import + `.claude/settings.json` |
| Codex adapter | `AGENTS.md` + `.codex/hooks.json` + `.agents/skills` |
| Future provider | Enabled only after registering instruction, hook/exclusion, and skill materializers; otherwise it remains explicitly disabled and only the CLI/CI hard gate is usable |
| Native hooks | Feedback accelerator; the locked coverage record permits only declared events and gives every missing event the immutable checker/protected-CI fallback |
| Hard authority | exact installed checker + the protected-main `Verify consumer` required check from `audit.yml` |
| Managed guide | `governance/consumer-governance.md`; explanatory, exact-hash upstream-managed, and updated for existing consumers by `sync-all` |
| Product-specific policy | Add stricter, non-executable neutral rules in `governance/overlay.md`; never edit generated governance views or root product documentation through upstream sync |

Provider-native hooks and skills are a closed projection of the authenticated governance package. A product may not add a Claude-only hook or matching Claude/Codex skill pair: both create an unsigned executable policy source. Skills that another installed package ships are the exception: list that package in `governance/package-skills.json` (`governance/consumer-governance.md`, Skills from other packages). Promote reusable executable behavior to the provider-neutral DS package and regenerate every provider view; keep product-only judgment in `governance/overlay.md`.

This closure includes sibling discovery files and aliases: do not add `.claude/settings.local.json`, another `.codex` hook file, undeclared entries under any generated skill directory, or a skill name borrowed from another provider. A disabled provider does not grant extension rights to a destination it shares with an enabled provider. `governance/` may contain only the generated guide, generated lock files, declared launcher substrate, BOM-declared non-executable trust policy/issuer/schema projections, an optional `package-skills.json`, and an optional regular, non-executable, non-symlink `overlay.md`; additional policy homes are rejected.

Discovery is closed across the whole repository, not only at its root. The installed manifest carries a BOM-digested `discoveryPolicy` generated from the canonical provider registry; it reserves instruction, config/MCP, provider-root, and plugin surfaces for every registered provider without consumer-side model names. Nested `AGENTS.md`/`CLAUDE.md`, local or override instruction files, nested `.claude`/`.codex`/`.agents` roots, project `.mcp.json`, and repository-local `.claude-plugin`/`.codex-plugin` packages are therefore rejected unless an authenticated release explicitly declares them. Product-only semantics still belong in `governance/overlay.md`.

Names such as `build`, `dist`, or `node_modules` are not blanket exemptions: only their exact generated locations at the protected repository/workspace roots are excluded. A same-named directory nested deeper (for example the output of a sub-project, `apps/<name>/<sub-project>/dist`) is skipped by the content replay, `lint:imports`, the `audit:a11y` type check, and the escape-marker count only when Git lists that whole directory as untracked and ignored by `.gitignore`; any tracked file is always replayed, so committed source cannot hide behind such a name, and a clean CI checkout scans exactly as before. Discovery checks still walk into every nested directory.

Do not modify `node_modules/@qijenchen/design-system/`. Propose canonical DS corrections in the DS repo. Product imports must use public package exports; `npm run lint:imports` blocks `src/` or `dist/` internals.

Before composing a DS component, read its shipped story and specification:

```text
node_modules/@qijenchen/design-system/src/components/<Name>/<name>.stories.tsx
node_modules/@qijenchen/design-system/src/components/<Name>/<name>.spec.md
node_modules/@qijenchen/design-system/ds-story-manifest.json
```

## Preview → verify → production

Work on a branch and push it for a Netlify branch preview. Use the preview, required checks, and protected-PR readback as engineering evidence. P2E engineering changes merge under Standing Authorization after every required gate passes. Stop for a stakeholder decision only when an unresolved product/UI/UX SSOT tradeoff or a non-derivable external business commitment remains. Production is rebuilt from `main`.

Run `npm run setup:netlify` for a read-only diagnostic and the official Dashboard steps. It intentionally exits with code 2 (`MANUAL ACTION REQUIRED`): the reviewed Netlify CLI candidate is blocked, so the script never installs or invokes it. In the Dashboard, import this GitHub repository, then enable **Project configuration → Build & deploy → Continuous Deployment → Branches and deploy contexts → Branch deploys: All**. Netlify does not enable branch deploys by default.

In a private repository, builds from people who are not members of the Netlify team wait for a Team Owner's approval. The approval options, their cost and environment-variable risk, and the fact that this is the account holder's decision are documented once in the private-repository collaborator section of `docs/03-co-edit-workflow.md`.

## Free password protection on Netlify

This template includes `netlify/edge-functions/basic-auth.ts`. In Netlify, add:

```text
STORYBOOK_BASIC_AUTH=user:password
```

The edge function protects all routes. Keep credentials in Netlify environment variables, never in Git. Netlify dashboard Password Protection and `_headers` Basic Auth require a paid plan; the included edge function is the free path. `netlify.toml` also sets no-index/security headers, but those headers do not replace authentication.

## Repository layout

```text
apps/template/                  product seed copied by create-app
scripts/                        create, deploy, exact upgrade, governance check
.claude/                        generated Claude adapter and shared-skill view
.codex/                         generated Codex hook adapter
.agents/skills/                 generated Agent Skills view
governance/lock.json            immutable release BOM
governance/consumer-governance.md upstream-managed cross-provider/cloud guide
.storybook/                     product-story configuration
.github/workflows/audit.yml     locked install + typecheck + import lint + build + a11y gate
.github/workflows/sync-design-system.yml  design-system release dispatch -> exact sync-all -> upgrade branch
netlify/edge-functions/         free HTTP Basic Auth
```

## CI and delivery

- `audit.yml` publishes the single `Verify consumer` required context after one `npm ci --ignore-scripts`, typecheck, import lint, all app builds, and `npm run audit:a11y` on the built web apps.
- Exact template updates arrive as normal protected-main PRs from the upstream release mirror.
- Product repositories created from this template receive exact upgrades through `sync-design-system.yml`, the upgrade receiver: it validates the release dispatch, runs `sync-all` on a GitHub runner, and pushes an `automation/design-system-<version>` branch; the upstream release orchestrator opens the PR.
- Netlify builds Storybook from protected `main` and branch previews from working branches.
- A workflow that publishes an npm package needs one line before the publish step, or `governance:check` stops with `GOV-NPM-PUBLISH-001` (`docs/04-ds-upgrade.md`, "Publishing an npm package from this repository").

See `docs/01-first-time-setup.md` through `docs/05-troubleshooting.md` for task-specific details.

## License

MIT — see [`LICENSE`](LICENSE).
