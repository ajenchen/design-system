# Day 0 — First-Time Setup

## Prerequisites

- Node 22.13.0+ (`engines.node`; CI, the dev container, and hosted setup use the exact version in the managed `scripts/.node-version`, so install that one to match them; Netlify is pinned in its UI, see README "Local, cloud, and container setup"), npm 10+ as the launcher, Git, Bash, `jq`, and Python 3. Governance npm operations use exact lock-verified npm 11.21.3.
- Claude Code, Codex, or another agent that can read `AGENTS.md`

The exact governance checker intentionally fails closed when Bash, `jq`, or Python 3 is unavailable,
because the authenticated hook corpus currently contains both shell and Python predicates. On
Windows, use the committed Linux dev container or WSL2. Native Windows is unsupported and the
checker fails closed; an unregistered environment that merely has similarly named executables is
not an approved substitute. Do not treat a skipped native-hook run as certified governance.

## Setup

```text
git clone <your-template-derived-repository>
cd <repository>
npm run setup:all
```

`setup:all` is the provider-neutral single local, devcontainer, and hosted-setup entrypoint. It first executes the
role-specific `setup:governance` primitive, then installs and version-probes the lock-bound CLI
capabilities declared by the provider toolchain registry. CLI provisioning is not independent-review
activation or certification. A usable review still requires an activated managed broker, an exact
provider/runtime/surface/product-consumer certification tuple, author/reviewer separation, and the
required external evidence/readback. Until those bindings exist, the launcher remains plan-only and
must report `REVIEW-BLOCKED`. The host provider process remains vendor-managed; repository tooling
never claims to replace or certify that host runtime.

`setup:governance` ends by installing the Playwright Chromium pinned by `package-lock.json` into
`node_modules` (`PLAYWRIGHT_BROWSERS_PATH=0`, so a read-only image works too; on Linux together with
its system libraries, which needs root or passwordless sudo) and reading its exact version back;
`npm run audit:a11y` launches that copy first, not an image's default browser of another revision.
The browser comes from the Playwright CDN, not from the npm registry or a configured npm mirror. When
`governance/npm-registry.json` declares `"closedNetwork": true`, a failed browser download prints one
`GOV-PLAYWRIGHT-NOTICE` line instead of failing setup (the browser part of `audit:a11y` is not measured on that machine; with GitHub the
`Verify consumer` check still measures it in CI, without GitHub see "Without GitHub" below); without the
declaration the download failure still fails setup. Details: `docs/05-troubleshooting.md`, section "Playwright 瀏覽器".

### Without GitHub

For a product that is installed from npm and does not live on GitHub (self-managed GitLab, a company git
server, or no remote yet), including a network that reaches only an `http://` npm mirror:

- **The checks.** `npm run verify:consumer` runs the same checks as the `Verify consumer` CI job on GitHub:
  `governance:check`, `typecheck`, `lint:imports`, `build`, `audit:a11y`, stopping at the first failure. The
  list lives only in that `package.json` script; `audit.yml`, `.gitlab-ci.yml`, and the pre-push hook below
  only call it, so a check added there is run everywhere. Running it anywhere gives the same verdict.
- **GitLab CI.** `.gitlab-ci.yml` runs `npm run setup:all` (it installs through `governance/npm-registry.json`)
  and then `npm run verify:consumer`. Before the first pipeline: (1) the job image must contain `bash`, `git`,
  `jq` and `python3` — the official `node` image has no `jq`, and `setup:all` then stops with
  `missing required setup executables: jq` before any check runs; build an image from the official one with
  those tools added (`FROM node:<version>` + `RUN apt-get update && apt-get install -y --no-install-recommends jq python3`),
  push it to your registry under a tag ending in `node:<version>`, and change the `image:` prefix in
  `.gitlab-ci.yml` (behind a closed network the image must come from your internal registry with the tools already
  in it, because apt cannot reach the internet there); (2) set the CI/CD variable `NODE_VERSION` to the version in
  `scripts/.node-version`; (3) add the mirror token variable that `governance/npm-registry.json` names as a
  masked variable. Protect the default branch so that a merge request needs this pipeline to pass. The file is
  created with the repository and upgrades do not change it; repositories created before 0.1.0-beta.168 can
  copy it from the template.
- **Before every push.** `npm run setup:all` writes a `pre-push` hook into this clone's git hooks folder
  (`git rev-parse --git-path hooks/pre-push`; an existing hook that setup did not write is left alone). Pushing
  to a remote that is not GitHub runs `npm run verify:consumer` on the checked-out commit and blocks the push
  when it fails; it also blocks when the pushed commit is not `HEAD` or the working tree has changes, because
  the checks would then measure something else. Pushes to GitHub skip it (the protected-main `Verify consumer`
  check blocks there). `git push --no-verify` skips it once; `npm run governance:check` then lists the pushed
  commit as `GOV-PRE-PUSH-001` (a warning, it does not fail) until that commit passes once.
- **Accessibility and UI geometry in a closed network.** `audit:a11y` measures WCAG with axe and, in the same
  browser, the DS UI-geometry rules (every row of the installed `@qijenchen/design-system/tools/ui-geometry/contract.json`;
  failures are named `ui-geometry-<rule>`). It takes the first browser it finds: the Playwright
  Chromium pinned by `package-lock.json` that setup installed (from the Playwright CDN, or from
  `"playwrightBrowserMirror"` when declared), then an installed Google Chrome or Microsoft Edge on that machine
  (not the pinned revision), and prints which one and its version. Before measuring with an installed Chrome / Edge it
  opens a small control page with the same browser and options and prints whether it rendered (`對照頁:` line); if it
  does not, that browser counts as unusable on this machine. The Playwright browser does not come from the npm mirror. With
  `"closedNetwork": true` and no `"playwrightBrowserMirror"` in `governance/npm-registry.json` (README "Company
  npm registry mirror"), nothing the repository arranges provides a browser: `governance:check` lists `GOV-A11Y-COVERAGE-001`,
  and on a machine without a usable Chrome or Edge `audit:a11y` prints one `沒量到:` line naming the declaration (and the control-page
  failure, if any), checks the four rules that need no browser
  (`html-has-lang`, `html-lang-valid`, `document-title`, `meta-viewport` on each built `dist/index.html`) and
  does not fail the chain for the missing browser. Every other check still fails on errors. Without that
  declaration a missing browser fails `audit:a11y` (`INSTRUMENT-FAIL`) when neither the pinned one nor a usable Chrome /
  Edge is found: an unmeasured run is never read as a pass. When the control page renders but an app page does not,
  `audit:a11y` fails (`INSTRUMENT-FAIL`) with or without the declaration — that is not a limit of the environment.
- **Upgrades.** There is no automatic upgrade merge request outside GitHub (`sync-design-system.yml` runs only
  there). Run `npm run sync-all -- --apply --to X.Y.Z` on a branch and open the merge request yourself; from
  0.1.0-beta.164 an upgrade needs only the npm registry (docs/04-ds-upgrade.md, "Networks that reach only npm").

A successful command prints `scope=local-bootstrap`, `providerCertification=not-checked`,
`externalActivationRequired=false`, and `recordedContentDebt=<N>`. Treat these as an explicit boundary: the checkout bootstrap is
verified, but cloud/provider runtime certification and external activation still require their
independent target-bound evidence and readback. `recordedContentDebt` counts the content findings
the product has registered as existing debt (below); it is never a content-compliance claim.

### Recorded content debt

The last setup stage replays every content rule (layout magic numbers, consumer app invariants,
escape-marker ratchet, `any`, and so on) over the product source. A product that already has such
findings would otherwise fail `setup:all` with `GOV-CONTENT-001` until every one is fixed — and it
cannot fix them without a working environment. Register the existing findings once instead:

```text
npm run governance:check                       # see what fails
npm run governance:debt -- --record --by "<who>" --reason "<why these are accepted for now>"
git add governance/content-debt-baseline.json  # commit it in the same PR, where reviewers see it
```

`governance/content-debt-baseline.json` is product-owned; its format is the upstream-managed
`governance/schemas/content-debt-baseline.schema.json`. Each cell is rule + file + hook + event, and
holds line-number-free fingerprints of the findings, so moving code does not change it. The same
installed checker reads the same baseline in `setup:all`, `npm run governance:check`, and the
`Verify consumer` CI job:

- a finding that is in the baseline does not block;
- a new finding blocks and names the file: a file, rule, or hook not in the baseline, or a finding
  line the hook did not report when the baseline was recorded. The granularity is the hook's own
  report — a hook that reports one line per kind of violation (for example one line for every
  hand-written `<table>` in a file) shows a new kind, not a second occurrence of the same kind. The
  count is in report lines: a file with no recorded debt for that hook counts the hook's whole report,
  including its fixed explanation, so it is larger than the number of blocked source lines. The
  message quotes every report line that is not in the baseline as the hook printed it, in report
  order, with the source line numbers (for example `462: <div role="group" …>`);
- a recorded finding that no longer occurs blocks (`GOV-CONTENT-DEBT-002`) until you shrink the
  baseline with `npm run governance:debt -- --prune` — the baseline may only shrink;
- a hand-edited baseline (its `entriesSha256` no longer matches) blocks as `GOV-CONTENT-DEBT-001`;
  growth goes only through `--record`, which writes who registered the findings and why. To recover,
  restore the file with `git checkout -- governance/content-debt-baseline.json`, or rebuild it from
  scratch with `--record` (the rebuilt file does not keep the old registrations; `--prune` refuses an
  invalid baseline);
- without a baseline file every finding blocks, as before.

`npm run governance:debt -- --list` shows recorded, unrecorded, and fixed-but-still-recorded findings,
one line per finding, without writing. It replays every hook on every file even when there is no
baseline yet, so its unrecorded findings are exactly what `--record` would register. (Without a
baseline, `governance:check` and `setup:all` stop at the first failing hook of each file, so they can
name fewer findings than `--list`.) This is the same model as ESLint bulk suppressions
([eslint.org/docs/latest/use/suppressions](https://eslint.org/docs/latest/use/suppressions):
existing violations are not reported while new code is enforced, and once a suppressed violation is
fixed ESLint exits non-zero until `--prune-suppressions` removes it). Native write-time hooks are
per-write accelerators and do not read the baseline; the hooks-off checker above is the authority.

The environment's npm only launches committed Node scripts. The governance phase resolves the canonical
npm tarball URL and SHA-512 from the committed lock, downloads those bytes with Node HTTPS,
closed-parses them into a disposable root, probes the exact CLI, and uses that same independent
runtime for the lifecycle-disabled install and signature audit. It never executes PATH npm or an
ignored `node_modules/npm` as authority. It then runs the exact installed hooks-off governance check;
any failed step stops setup. A malicious committed Git snapshot, host, Node/TLS runtime, or canonical
registry endpoint is outside this repository-only proof. The last stage is the local deterministic conformance boundary, not provider runtime
certification. It verifies the exact package/lock/BOM, installed governance corpus, each provider's
declared native-event projection and explicit hard-gate fallback, shared skills, and generated
digests without relying on native hooks or changing the checkout. Runtime certification remains
`not-certified` until independently signed target-bound evidence and external enforcement readback
are activated.

## Hosted setup

- Claude Code on the web and Codex Cloud: use the Setup script in [README.md](../README.md)
  ("Local, cloud, and container setup"; Codex Cloud also as its **Maintenance script**). That
  section is the only description of the hosted setup (exact Node.js from `scripts/.node-version`,
  which environment to put it in, network allowlist, cached results); it installs that Node.js and
  then runs `npm run setup:all`.
- Codespaces and other devcontainer clients invoke the same setup implementation from the committed
  `.devcontainer/devcontainer.json`.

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
downloads Sigstore TUF metadata from `tuf-repo-cdn.sigstore.dev`. In a Setup script run there no
proxy variable was set and both hosts were reached directly; inside a session that CDN is reachable
only through the session's credential-free `HTTPS_PROXY`, which the locked setup forwards, so when `setup:all` is rerun in the session (for example after a committed-lock change) the
signature audit reaches that CDN through the proxy. A
session where `setup:all` did not complete is degraded; do not claim compliance there.
The browser step (above) also downloads Chromium from `cdn.playwright.dev` (fallback
`playwright.download.prss.microsoft.com`); those hosts were not part of the measurement above. An
environment whose network allows only the npm registry declares `"closedNetwork": true` (see the
browser step above) instead of failing there.

Do not move installation into SessionStart. The repository SessionStart adapter is deliberately
read-only so opening or resuming any local/cloud agent cannot mutate the checkout.

Now start the provider you prefer (`claude`, `codex`, or another registered interface). `AGENTS.md`, provider adapters, and skill views already exist before the session starts. No plugin or session-time install is required. A future provider is admitted through the registry, adapter, compatibility, review-binding, and target-bound certification contracts; an unknown executable is never silently treated as supported.

## Release authority

Every provider uses the same standard five-step release SSOT:
`pr-checks → merge → publish → readback → consumer`. The upstream release mirror alone delivers an
exact snapshot to the template repository. The product receiver (`.github/workflows/sync-design-system.yml`) is downstream-only: it
dynamically discovers every root-workspace `package.json`, pins governed packages to one exact
release, updates the single package lock, uses that same dynamic path set for status and staging,
and pushes an automation branch; the upstream release orchestrator opens the PR so that `Verify consumer` runs on it. The receiver never opens or merges that PR, publishes, or writes protected `main`.

## Verify product creation

```text
npm run create-app test-app
cd apps/test-app
npm run dev
```

Before opening a PR, return to the repository root and run:

```text
npm run governance:check -- --hooks-off
npm run typecheck
npm run lint:imports
npm run build
```

Next: run `npm run setup:netlify`. It performs no Netlify CLI installation or login; it prints the Dashboard/manual steps and intentionally exits 2 because a local script cannot verify the Netlify-side setup. Complete those steps in a browser, then continue with `docs/02-create-new-product.md`.
