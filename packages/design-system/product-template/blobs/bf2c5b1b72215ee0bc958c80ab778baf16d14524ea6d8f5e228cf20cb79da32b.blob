# DS Upgrade Flow

Every consumer snapshot uses exact versions. An upgrade is a reviewed change to code, package lock,
governance material, provider adapters, and skills—not an install-time lookup of “latest”.

An upgrade does not replace your copy of this file. From 0.1.0-beta.169 on, print the copy shipped with
the release you are upgrading to, before you upgrade. npm does not read `governance/npm-registry.json`: behind a
company mirror, add `--registry=<your mirror>` after `--yes` unless your own npm settings already use it.
Releases before 0.1.0-beta.169 do not have this command: when you are upgrading to one of them, name
0.1.0-beta.169 or later here instead of your target. It only prints the file; it needs npm (or your mirror)
but not GitHub, and changes nothing in your repository.

```text
npm exec --yes --package=@qijenchen/design-system@X.Y.Z -- qijenchen-ds-codemod guide
```

## Automated proposal

The design-system authority owns the five-step release SSOT. Its last step (`consumer`) reaches two
kinds of repository, and neither needs a Governance App environment:

- **This template repository** receives the exact published snapshot from the upstream release mirror
  as a normal protected-main PR.
- **Product repositories created from the template** receive upgrades through
  `.github/workflows/sync-design-system.yml`, an upstream-managed file that `sync-all` keeps current
  (shipped since 0.1.0-beta.152).

### Upgrade receiver (`sync-design-system.yml`)

When a release is published, the release orchestrator sends `repository_dispatch` with event type
`design-system-published` and `client_payload = { version, tag, commit }` to each product repository
registered for automatic delivery. GitHub runs this event only from the workflow on the default
branch, so the receiver must be on `main`. On a GitHub-hosted runner it:

1. validates the payload: `version` is one exact SemVer (no `latest`, range, or `v` prefix), `tag`
   equals `v<version>`, and `commit` is a lowercase 40-character SHA that the design-system tag
   actually points at;
2. installs the current lock with `npm ci --ignore-scripts`, then `npm audit signatures`;
3. runs `npm run sync-all -- --apply --to <version>` on a new branch `automation/design-system-<version>`
   (the transaction moves the root **and every `apps/*/package.json`** to the exact version and
   recomputes one lock; see Workspace package versions below);
4. commits the result and pushes only that branch.

It holds only `contents: write`, reads no secrets, and does not open the PR. GitHub does not run
workflows for a PR opened by the run's own `GITHUB_TOKEN`, so such a PR would never receive
`Verify consumer`. Instead the orchestrator opens `chore(ds): sync v<version>` from the pushed branch
with its own credential; if the branch arrives after the orchestrator has stopped waiting, its next
run (`npm run release:auto` in the design-system repository) opens it. Merging stays with the product repository.

A repository that the orchestrator does not dispatch to can send the same event itself and then open
the PR from `automation/design-system-X.Y.Z`:

```text
printf '%s\n' '{"event_type":"design-system-published","client_payload":{"version":"X.Y.Z","tag":"vX.Y.Z","commit":"<40-character commit of tag vX.Y.Z>"}}' \
  | gh api --method POST repos/<owner>/<repo>/dispatches --input -
```

Two limits. GitHub refuses workflow-file changes pushed with `GITHUB_TOKEN`, so when a release
changes `.github/workflows/**` the receiver stops before pushing; run that upgrade on a local terminal
(Manual proposal below). And the automated branch carries only the upgrade transaction: when
`ds-changes.json` lists entries for the versions crossed, check out the branch and run
`npm run ds:migrate` there before merging (see Manual proposal).

Every upgrade PR, automated or manual, must pass exactly one required context, `Verify consumer`, from `audit.yml`. That job performs
one `npm ci --ignore-scripts` followed by the hooks-off `npm run governance:check` (with the product's
recorded content-debt baseline, the same checker and file `setup:all` uses), typecheck,
import-boundary lint, build, and the WCAG 2 A + AA audit of the built web apps (`npm run audit:a11y`). Review
conversations and protected-main exact readback remain required. Preview, visual, canary, fleet,
and independent-review evidence are optional or scheduled unless explicitly requested and never
block the standard release path by default.

## Workspace package versions

`sync-all --apply` rewrites `@qijenchen/design-system` / `@qijenchen/storybook-config` in the root
`package.json` and in every workspace manifest (`apps/*/package.json`, including `apps/template`) that
declares them — in `dependencies`, `devDependencies`, `optionalDependencies`, or `peerDependencies` —
to the exact target, drops the old nested lock entries, and lets the same locked install recompute
one lock. The transaction journals those manifests with the rest of the snapshot, and the upgrade
authority accepts a workspace manifest only when the change is exactly those version values.
`npm run create-app` gives a new app the root's exact version.

`governance:check` blocks the split state the transaction used to leave behind:
`GOV-WORKSPACE-VERSION-001` names an app whose declaration differs from the root, and
`GOV-WORKSPACE-VERSION-002` names a nested second copy in `package-lock.json`
(`apps/<app>/node_modules/@qijenchen/design-system`), which is the copy that app would actually load.
`GOV-WORKSPACE-VERSION-002` also names a Radix internal (`react-focus-scope`, `react-focus-guards`,
`react-dismissable-layer`) installed more than once: overlays inside a dialog then lose focus. Set every
`@radix-ui/*` your product depends on directly to the version the design system uses. If another package
brings the old copy in, pin the named internal to the design system's version in `overrides` of the root
`package.json` (for example `"@radix-ui/react-focus-scope": "1.3.5"`). Then reinstall. The next upgrade does
not move an `overrides` entry you added: update it, or remove it once that package no longer needs it.

To repair either one on the branch:

```text
npm run sync:workspace-dependencies -- --set X.Y.Z
npm install --ignore-scripts --legacy-peer-deps --package-lock-only
npm ci --ignore-scripts
npm run sync:workspace-dependencies -- --check X.Y.Z
npm run governance:check
```

## Content debt across upgrades

The product's `governance/content-debt-baseline.json` (how to create it: `docs/01-first-time-setup.md`,
Recorded content debt) is product-owned and survives every upgrade unchanged. A release can add or
tighten a content rule; findings that the new rule reports are not in the baseline, so the upgrade PR
fails `Verify consumer` and names each file. Either fix them in the same PR or register them
explicitly with `npm run governance:debt -- --record --by "<who>" --reason "<release X.Y.Z tightened
rule …>"`; the baseline diff is reviewed with the upgrade. A class that produces no style
(`GOV-UNDEFINED-UTILITY-001`) cannot be registered and is always fixed. When findings are fixed, shrink the
baseline with `npm run governance:debt -- --prune` (a stale entry blocks as `GOV-CONTENT-DEBT-002`).

A product that kept its own debt list before this baseline existed (for example
`apps/repo-health/ds-debt-baseline.json`) should not translate it field by field, because the
fingerprints are computed by the checker from the hook output and cannot be reproduced by hand.
【AI 推導,待實測】 Convert it this way instead:

1. run `npm run governance:debt -- --list` and confirm that every unrecorded finding it prints is an
   item of the old list (same file and rule) — a finding that is not on the old list is new debt and
   should be fixed rather than recorded. `--list` prints one line per finding and is exactly the set
   step 2 registers. It can print more than the old list held: a list copied from `setup:all` or
   `governance:check` without a baseline names only the first failing hook of each file, while
   `--list` replays every hook, so a further finding in a file that is on the old list is existing
   debt that was hidden behind the first one, not new debt;
2. run `npm run governance:debt -- --record --by "<who>" --reason "migrated from
   apps/repo-health/ds-debt-baseline.json (<N> items)"`;
3. remove the old list, or let the product's own health check read `recordedContentDebt` from
   `npm run governance:check` instead of keeping a second copy.

## Report the checks back to the design system

The design system keeps one ledger per shipped check: how often it blocked in product repositories, how
often a product exempted it (each reasoned exemption is a possible false block), how often a drift it
should have blocked was found later, and how long `governance:check` takes against the `Verify consumer`
limit. It cannot read this repository's CI, so after each upgrade is merged, run once at that commit:

```bash
npm run --silent governance:check -- --json > governance-check-receipt.json
```

- Attach the file unchanged to the upgrade report you send to the design system (the same channel as a
  downstream report). Do not commit it here; it is a snapshot of one run. A non-zero exit still writes
  the receipt: blocked findings are part of what the ledger counts.
- It holds `evidence.contentDebt.blockedByCheck` (blocked files and report lines per check, recorded
  debt included), `evidence.exemptions` (file, line, marker and reason of every exemption),
  `evidence.contentDebt.registrations` (who recorded each debt and why) and `timing` (total and
  per-check milliseconds). It also carries source text: every blocked finding in `diagnostics[].evidence`
  quotes the check's report as written, and those reports quote the blocked source lines (only this
  repository's absolute path is replaced). Nothing in `governance:check` removes secrets from those
  lines, so read the file before you attach it; if a quoted line holds a key, token or password, take it
  out of the source first and run the command again.
- If an earlier blocker stopped the replay (`evidence.staticReplay.skippedForPreexistingBlocker: true`),
  the design system records that run as not measured, not as zero; send the next run after fixing it.
- When you later find a drift that a shipped check should have blocked, name the file and line and the
  check in the same report; the design system records it against that check.

When the design system hands you a release candidate to verify before it publishes (a version this
repository waits for), attach the complete output of `node scripts/verify-registry-install.mjs
--candidate=<candidate tgz>` unchanged, as the file or the CI log — not a summary and not "all green".
The design system reads its machine line, `REGISTRY-INSTALL-RESULT [...]` (one entry per network
mode and round), and records the candidate from it with `npm run release:candidate -- --record <file>`;
a malformed or missing line is named and the record is refused. A round that printed `skipped`, or an
`instrument` failure, is recorded as not measured, not as passed: fix it and send the next run. A
report without that output can still be recorded by hand, and the design system's release status then
shows "產品自己的執行紀錄:沒收到" for it.

## Fleet onboarding

Creating a repository from this template supplies the release-bound `new-snapshot-v2` baseline. Ordinary consumers need nothing more than `setup:all`, protected CI, and ordinary `sync-all` upgrades. Fleet registration is the opt-in coordination lane: a maintainer produces a closed `consumerctl plan-registration` proposal in the DS authority repository, `check-registration` reproduces the exact proposal from current inventory, role policy, and rings, and both after-images are reviewed together in one protected DS PR.

Once registered, the consumer participates in the same fleet path as every other registered opt-in product repository. `plan-fanout --to <exact-version>` enumerates every registered product consumer, but produces dispatches only for the current ring/wave entries that bind the immutable candidate, have no manual blocker, fit the parallel budget, and do not require legacy bootstrap. It explicitly records that unregistered public-template descendants are not globally observable and never claims global template-lineage completeness. `check-fanout` rejects stale or substituted plans. `apply-fanout` requires the reviewed plan digest, derives every GitHub endpoint from inventory, writes an atomic receipt under `infra/governance/runtime/consumer-fleet`, and records dispatch acceptance as unverified—not as workflow, PR, check, merge, or rollout completion. The signed-readback ceremony is part of this opt-in fleet lane, never a gate on ordinary consumer upgrades. Consumers outside the managed GitHub owner still receive the same self-service template/setup/checker contract, but require an explicit federated opt-in before this authority can claim fleet control over them.

## Manual proposal

Planning is read-only:

```text
npm run sync-all -- --to X.Y.Z
```

This plan validates only the target syntax. It deliberately exits non-ready with `ok=false`,
`targetVerification=deferred`, `targetVerified=false`, and `ready=false`; it does not prove that the
release exists. The guarded apply transaction performs immutable-release, Release BOM, npm
provenance, and signature verification before any live mutation and fails closed when the target is
missing or invalid.

Apply on a clean upgrade branch:

```text
git checkout -b governance/upgrade-0-1-0-beta-94
npm run sync-all -- --apply --to X.Y.Z
```

Do not run `governance:check` yet: from 0.1.0-beta.168 on it stops with `GOV-DS-UPGRADE-002` until you have answered every required change (next paragraph). `setup:all` at the end runs it for you.

Before running the codemod, read `node_modules/@qijenchen/design-system/ds-changes.json` (every section after the old version up to the new one), then, before committing the version bump, run `npm run ds:migrate -- upgrade --root . --source apps/<app>/src` once with one `--source` per product app (it refuses to run over uncommitted files in those folders, and a stamp under `.git/` refuses the same from → to twice; outside a git top level there is no stamp, so do not run it again); it applies the mechanical renames and lists every entry's status with file:line, the action, and the spec section. Then answer every required change with `npm run ds:migrate -- account --root . --from <old-version>` (`governance/consumer-governance.md`, "Accounting for an upgrade"): until each one has an answer, `setup:all` stops and removes the `node_modules` it installed. Commit everything the upgrade and you changed (`git add -A`, then `git commit`): the checks read the files Git tracks, and an upgrade that also deletes files stops with `GOV-INVENTORY-001: tracked repository path missing` until the deletion is committed. Finish with `npm run setup:all` and then `npm run verify:consumer`. When one of your own dependencies has a critical advisory, `setup:all` stops and, from 0.1.0-beta.168 on, prints the version to move to and the command to run. `verify:consumer` runs the checks of the required CI job: governance check, typecheck, import lint, build, and `audit:a11y`.

Review all generated changes, run product CI, then open a PR. Mutable values such as `beta`, `latest`, `^0.1.0`, or `*` are rejected in a consumer release.

A release may also change protected control-plane paths (`.github/**`, `.npmrc`, `governance/bin/**`, `scripts/**`) or `package.json#scripts`. That no longer stops the ordinary flow: `GOV-UPGRADE-BOOTSTRAP-001/002` were retired on 2026-08-12 and now only print an `INFO` line. During the transaction only the scripts already on your protected `main` execute (the provider module loads from the protected-base sandbox); the incoming `scripts/**` and package scripts enter the PR diff as data, are reviewed with it, and run only in runs after the merge. The two IDs stay as stable compatibility names; they do not mean an established v2 consumer should repeat the one-time legacy bootstrap.

### Changes your product makes for 0.1.0-beta.170

The upgrade transaction does not edit product files. Make these changes in the upgrade PR. A table without column groups looks and works as before.

1. **Fix code that reads the `DataTable` column list.** `columns` can now also hold column groups made with `dataTableColumnGroup`, so the type of each item is wider. Only code that takes `columns` from `DataTableProps` and reads each column is affected: declare a list that holds plain columns only as `DataTableColumnDef<Row>[]`.
2. **Pass the fourth argument on if you call `onColumnReorder` yourself.** The callback now also receives the complete new column order. Callbacks that use only the first three arguments change nothing; a wrapper that calls the callback has to pass `order` along.
3. **Add 3 labels if you maintain a complete label catalog**, that is, an object that ends with `satisfies I18nLabelCatalog`, or a complete `DataTableColumnVisibilityPanelLabels` object. Products that use `EN_US_LABELS`, the built-in Traditional Chinese, or only a few labels (`I18nLabels`) change nothing. Copy your language from the block below into `data-table-column-visibility-panel`.

```ts
export const zhHant = {
  'data-table-column-visibility-panel': { hideGroup: '隱藏這一組', showGroup: '顯示這一組', emptyText: '沒有符合的欄位' },
}

export const zhHans = {
  'data-table-column-visibility-panel': { hideGroup: '隐藏这一组', showGroup: '显示这一组', emptyText: '没有匹配的列' },
}

export const ja = {
  'data-table-column-visibility-panel': { hideGroup: 'このグループを非表示', showGroup: 'このグループを表示', emptyText: '一致する列がありません' },
}

export const de = {
  'data-table-column-visibility-panel': { hideGroup: 'Diese Gruppe ausblenden', showGroup: 'Diese Gruppe einblenden', emptyText: 'Keine passenden Spalten' },
}
```

### Changes your product makes for 0.1.0-beta.169

The upgrade transaction does not edit product files. Make these changes in the upgrade PR.

1. **Decide for each single-choice menu whether it stays open.** Choosing a `DropdownMenuRadioItem` now closes the menu. Where people change several groups in one menu, or try options and watch the result (row density, sort order), keep it open with `onSelect={(event) => event.preventDefault()}` on every item. Where one choice finishes the task (language, status, permission, view), change nothing; an empty `onSelect={() => {}}` that you added only to close the menu can go. An end-to-end test that picks several options in one open menu has to open the menu again before each pick.
2. **Remove your own link or pencil from inline-edited links.** When `InlineEdit` shows a `<LinkInput mode="view">` that holds a URL, clicking the value now opens the link, and a pencil on the right starts editing. Delete any `<a>`, button, or pencil that you added for this. A test that clicked the link to start editing has to click the pencil instead.
3. **Do not use the `LinkInput` label for text that is not a URL.** The label now replaces the value only when the value can be opened as a link; any other value appears as it was typed. Use plain text if you relied on the label there.
4. **Add 8 labels if you maintain a complete label catalog**, that is, an object that ends with `satisfies I18nLabelCatalog`, or a complete `CalendarLabels` object. Products that use `EN_US_LABELS`, the built-in Traditional Chinese, or only a few labels (`I18nLabels`) change nothing. Copy your language from the block below into `calendar`.
5. **Update tests that read the Calendar agenda by its visible text.** Each day now shows its date above its weekday, and each event shows its title above its time and place. Find a day or an event by its accessible name instead.
6. **Turn on the year view if you want it.** Calendar has a new `year` view: twelve small months on one page, with a dot on each day that has events. It does not appear by itself; add `'year'` to `views`. If your code maps every `CalendarView` to a value, for example `Record<CalendarView, string>`, add a `year` entry, or type checking fails.

```ts
export const zhHant = {
  calendar: { agendaDayOf: (day, total) => `第 ${day} 天，共 ${total} 天`, agendaFrom: (time) => `${time} 起`, agendaUntil: (time) => `至 ${time}`, goToMonth: (monthTitle) => `${monthTitle}，切到月檢視`, viewYear: '年', year: (title) => `年行事曆，${title}`, yearNext: '下一年', yearPrev: '上一年' },
}

export const zhHans = {
  calendar: { agendaDayOf: (day, total) => `第 ${day} 天，共 ${total} 天`, agendaFrom: (time) => `${time} 起`, agendaUntil: (time) => `至 ${time}`, goToMonth: (monthTitle) => `${monthTitle}，切换到月视图`, viewYear: '年', year: (title) => `年日历，${title}`, yearNext: '下一年', yearPrev: '上一年' },
}

export const ja = {
  calendar: { agendaDayOf: (day, total) => `${day} 日目（全 ${total} 日）`, agendaFrom: (time) => `${time} から`, agendaUntil: (time) => `${time} まで`, goToMonth: (monthTitle) => `${monthTitle}、月表示に切り替え`, viewYear: '年', year: (title) => `年カレンダー、${title}`, yearNext: '翌年', yearPrev: '前年' },
}

export const de = {
  calendar: { agendaDayOf: (day, total) => `Tag ${day} von ${total}`, agendaFrom: (time) => `Ab ${time}`, agendaUntil: (time) => `Bis ${time}`, goToMonth: (monthTitle) => `${monthTitle}, zur Monatsansicht`, viewYear: 'Jahr', year: (title) => `Jahreskalender, ${title}`, yearNext: 'Nächstes Jahr', yearPrev: 'Vorheriges Jahr' },
}
```

### Changes your product makes for 0.1.0-beta.168

The upgrade transaction does not edit product files. Make these changes in the upgrade PR. A product created from the 0.1.0-beta.167 template needs the first three.

1. **Move `vite` to 6.4.6.** Until then `npm run setup:all` stops with `npm audit contains an unremediated critical finding:vite` and prints the command for your repository. It has to cover the root and every app that declares `vite` at once, for example `npm install --save-exact --save-dev --workspace=apps/template --workspace=apps/<app> --include-workspace-root vite@6.4.6`. Do not follow npm's own suggestion to run `npm audit fix --force`: it changes the npm version that the design system pins, and `setup:all` then stops.
2. **Add the third-party notices plugin** to each app's `vite.config.ts` ("Check the product build after an upgrade" below). Without it `audit:a11y` fails with `third-party-notices`.
3. **Make truncated header titles readable.** `lint:imports` reports `truncated-label` for a header title that has `truncate` and no way to read the full text. Import `TruncatedText` from `@qijenchen/design-system`, replace `truncate` with a minimum width, and wrap the text: `<h1 className="text-body-lg font-medium flex-1 min-w-40"><TruncatedText display="block">{title}</TruncatedText></h1>`. Without the minimum width the title pushes the header wider instead of being shortened.
4. **Add 20 labels and remove 1 if you maintain a complete label catalog**, that is, an object that ends with `satisfies I18nLabelCatalog`. Products that use `EN_US_LABELS`, the built-in Traditional Chinese, or only a few labels (`I18nLabels`) change nothing. Delete `close` from `date-picker`. TypeScript reports the missing labels in two rounds: first the ones that belong to eight existing components, then `slider`, `sortable-list`, `split-button`, and `toolbar`. Copy your language from the block below and merge each entry into the component of the same name.
5. **Update tests that find an upload button by its full accessible name.** Inside a `Field`, the name of `FileUpload` is now the field label followed by the button text, for example `CSV file Choose file`.

```ts
export const zhHant = {
  'boolean-value': { mixed: '部分勾選' },
  calendar: { toolbar: '行事曆工具列', toolbarMoreApplied: (label, applied) => `${label}（已套用：${applied.join('、')}）` },
  'data-table': { cellErrorCount: (count) => `${count} 格有錯`, rowLevel: (level) => `第 ${level} 層` },
  'date-picker': { today: '今天' },
  'file-viewer': { imageLoadFailed: '圖片載入失敗。請下載後檢視。', imageLoadFailedNoDownload: '圖片載入失敗。', previewUnavailableNoDownload: (mimeType) => `無法在瀏覽器中預覽此檔案類型（${mimeType}）。` },
  'profile-card': { statusDoNotDisturb: '請勿打擾' },
  'select-menu': { loadErrorText: '選項載入失敗，請重試', retryLabel: '重試' },
  slider: { maximum: '最大', minimum: '最小', thumb: (position, total) => `第 ${position} 個值，共 ${total} 個` },
  'sortable-list': { locked: '已鎖定' },
  'split-button': { more: '更多選項' },
  'time-picker': { nowDisabledReason: '現在的時間不可選' },
  toolbar: { more: '更多操作', moreApplied: (label, applied) => `${label}（已套用：${applied.join('、')}）` },
}

export const zhHans = {
  'boolean-value': { mixed: '部分选中' },
  calendar: { toolbar: '日历工具栏', toolbarMoreApplied: (label, applied) => `${label}（已应用：${applied.join('、')}）` },
  'data-table': { cellErrorCount: (count) => `${count} 个单元格有错误`, rowLevel: (level) => `第 ${level} 层` },
  'date-picker': { today: '今天' },
  'file-viewer': { imageLoadFailed: '图片加载失败。请下载后查看。', imageLoadFailedNoDownload: '图片加载失败。', previewUnavailableNoDownload: (mimeType) => `无法在浏览器中预览此文件类型（${mimeType}）。` },
  'profile-card': { statusDoNotDisturb: '请勿打扰' },
  'select-menu': { loadErrorText: '选项加载失败，请重试', retryLabel: '重试' },
  slider: { maximum: '最大值', minimum: '最小值', thumb: (position, total) => `第 ${position} 个值，共 ${total} 个` },
  'sortable-list': { locked: '已锁定' },
  'split-button': { more: '更多选项' },
  'time-picker': { nowDisabledReason: '当前时间不可选' },
  toolbar: { more: '更多操作', moreApplied: (label, applied) => `${label}（已应用：${applied.join('、')}）` },
}

export const ja = {
  'boolean-value': { mixed: '一部選択' },
  calendar: { toolbar: '予定表のツールバー', toolbarMoreApplied: (label, applied) => `${label}（適用中：${applied.join('、')}）` },
  'data-table': { cellErrorCount: (count) => `${count} 個のセルにエラーがあります`, rowLevel: (level) => `レベル ${level}` },
  'date-picker': { today: '今日' },
  'file-viewer': { imageLoadFailed: '画像を読み込めませんでした。ダウンロードして表示してください。', imageLoadFailedNoDownload: '画像を読み込めませんでした。', previewUnavailableNoDownload: (mimeType) => `このファイルの種類（${mimeType}）はブラウザーでプレビューできません。` },
  'profile-card': { statusDoNotDisturb: '応答不可' },
  'select-menu': { loadErrorText: '選択肢を読み込めませんでした。再試行', retryLabel: '再試行' },
  slider: { maximum: '最大値', minimum: '最小値', thumb: (position, total) => `値 ${position}/${total}` },
  'sortable-list': { locked: 'ロック済み' },
  'split-button': { more: 'その他のオプション' },
  'time-picker': { nowDisabledReason: '現在の時刻は選択できません' },
  toolbar: { more: 'その他の操作', moreApplied: (label, applied) => `${label}（適用中：${applied.join('、')}）` },
}

export const de = {
  'boolean-value': { mixed: 'Teilweise ausgewählt' },
  calendar: { toolbar: 'Kalendersymbolleiste', toolbarMoreApplied: (label, applied) => `${label} (angewendet: ${applied.join(', ')})` },
  'data-table': { cellErrorCount: (count) => (count === 1 ? '1 Zelle enthält einen Fehler' : `${count} Zellen enthalten Fehler`), rowLevel: (level) => `Ebene ${level}` },
  'date-picker': { today: 'Heute' },
  'file-viewer': { imageLoadFailed: 'Das Bild konnte nicht geladen werden. Zum Ansehen herunterladen.', imageLoadFailedNoDownload: 'Das Bild konnte nicht geladen werden.', previewUnavailableNoDownload: (mimeType) => `Für diesen Dateityp (${mimeType}) ist im Browser keine Vorschau möglich.` },
  'profile-card': { statusDoNotDisturb: 'Nicht stören' },
  'select-menu': { loadErrorText: 'Optionen konnten nicht geladen werden. Erneut versuchen', retryLabel: 'Erneut versuchen' },
  slider: { maximum: 'Maximum', minimum: 'Minimum', thumb: (position, total) => `Wert ${position} von ${total}` },
  'sortable-list': { locked: 'Gesperrt' },
  'split-button': { more: 'Weitere Optionen' },
  'time-picker': { nowDisabledReason: 'Die aktuelle Uhrzeit ist nicht verfügbar' },
  toolbar: { more: 'Weitere Aktionen', moreApplied: (label, applied) => `${label} (angewendet: ${applied.join(', ')})` },
}
```

### Security pins in `package.json`

The template's `overrides` and its `npm-runtime-*-patch` devDependencies (the npm security overlay) are security pins that the design system maintains. From 0.1.0-beta.160 on, the upgrade transaction compares three values for each of them: the one the installed release's template set, the one the target release's template sets, and yours. If you have not changed the template's value, the upgrade moves it to the target's value (and adds a pin the target template introduces, or removes one it dropped), then recomputes `package-lock.json` before the overlay, signature, and vulnerability checks run. A value you changed or removed yourself is kept, and the upgrade prints an `INFO: security pins:` line for it. An `npm-runtime-*-patch` pin moves only to a version that the npm runtime on your protected `main` certifies; otherwise it stays, and the target release accepts the current pin. This runs inside the scripts on your protected `main`, so it applies to upgrades started from 0.1.0-beta.160 or later.

From 0.1.0-beta.167 on, the root `devDependencies.npm` (the exact npm that setup and the governance checks download and run) follows the same rule: if you have not changed the template's value, it moves to the target template's npm, but only to a version that the scripts on your protected `main` certify; otherwise it stays and the upgrade prints an `INFO: security pins:` line for it. The 0.1.0-beta.167 template still sets npm 11.19.0, and its scripts also accept npm 11.21.3. The 0.1.0-beta.168 template switches to npm 11.21.3 (its bundled `semver` is 7.8.6, which fixes GHSA-rfgr-cjwv-66j6); the 0.1.0-beta.167 scripts on your protected `main` make that switch in the 167 → 168 upgrade and recompute `package-lock.json`, so you do not edit it by hand. A release that switches the template to another npm is upgraded by the scripts of the release before it, so upgrade one release at a time (below): from 0.1.0-beta.166 or earlier scripts the switch stops at the installed-corpus check.

### One release at a time

Upgrade to the release right after the one you have, merge that PR, then take the next one. Each release records the provider snapshot of the release before it, and the transaction checks that record against the snapshot installed on your protected `main`, so `--to` must name the next published release that is not withdrawn ("Withdrawn releases" below). Skipping a release (for example `0.1.0-beta.157` straight to `0.1.0-beta.159`) stops before any change with `GOV-UPGRADE-007` and a `GOV-UPGRADE-SKIPPED-RELEASE:` message that names the version the target expects, the version you have, and the release to apply first (read from the design-system release list; if that list cannot be read, it says "the release right after <yours>" instead of guessing). The design-system release step uses the same rule when it opens upgrade PRs: a repository that is behind receives the next release in order, not the newest one.

`sync-all` does not chain several releases in one run: the scripts that run during an upgrade are the ones on your protected `main`, and the next release can only be checked against a snapshot that has been merged there. Each step is a separate reviewed PR.

### Withdrawn releases

A release can be withdrawn from the upgrade chain: the scripts of the release before it cannot read something it ships, and both releases are already published, so neither can change. The release after a withdrawn one is built directly on the release before it. The design-system release step skips a withdrawn release when it opens upgrade PRs, and from 0.1.0-beta.165 on the skipped-release message skips it too (`WITHDRAWN_RELEASES` in `scripts/lib/consumer-control-plane-policy.mjs`).

- **0.1.0-beta.164 is withdrawn.** The 0.1.0-beta.163 scripts cannot read the hook settings that 0.1.0-beta.164 ships: the upgrade stops with `installed manifest.materializers.hookViews.claude-settings-json-v1 has an open or incomplete shape`. 0.1.0-beta.165 is built directly on 0.1.0-beta.163. Do not create a new repository from 0.1.0-beta.164.
- **On 0.1.0-beta.163.** Upgrade straight to 0.1.0-beta.165 (`npm run sync-all -- --apply --to 0.1.0-beta.165`, or the PR the design-system release step opens). If you name 0.1.0-beta.164 instead, it stops as above, and the skipped-release message printed by the 0.1.0-beta.163 scripts says to upgrade to 0.1.0-beta.164 first. That text comes from the scripts on your protected `main` and a later release cannot change it, so do not follow it.
- **On 0.1.0-beta.164** (a repository created while the template or npm carried 0.1.0-beta.164). No ordinary upgrade starts from it: 0.1.0-beta.165 and later stop with `GOV-UPGRADE-SKIPPED-RELEASE`, and the message printed by the 0.1.0-beta.164 scripts asks for the release right after 0.1.0-beta.164, which is the one that stopped. Do not retry, and do not edit the managed scripts to get past the check: such a repository cannot be upgraded automatically. There are two possible routes, and neither has been verified yet 【AI 推導,待實測】: (a) ask the design-system owner to assess a reviewed control-plane update (entry point `node infra/governance/bin/consumerctl.mjs plan-control-plane-update` in the design-system repository). It applies only if your repository has never had a control-plane update and its upgrade profile is in the protocol's entry or established list; a repository on a legacy profile cannot take it, and the check behind it does not look at release versions at all. (b) Create a new repository from 0.1.0-beta.165 or later and move your product content into it.

### Releases that setup no longer accepts

`npm run setup:all` audits the whole installed tree. Up to 0.1.0-beta.167 that audit accepts only the advisories the release itself reviewed, so an advisory published after a release stops that release's `setup:all` for good. Since 2026-12-15T21:16:58Z (GHSA-rfgr-cjwv-66j6, against the semver copy bundled inside the governance npm 11.19.0), a fresh clone on 0.1.0-beta.162 through 0.1.0-beta.166 stops with `GOV-DEPENDENCY-BOOTSTRAP-001:npm audit npm metavulnerability differs from the verified tar overlay closure(…)`. Since 2026-12-21, a fresh clone on 0.1.0-beta.167 stops too: upstream withdrew GHSA-c6wh-w8c3-cv3g (`GOV-DEPENDENCY-BOOTSTRAP-001:npm audit glob finding differs from the acknowledged bundled preimage(…)`) and then published GHSA-fc4x-77cm-c82f against the promzard copy bundled inside npm. A failed `setup:all` leaves no `node_modules`, and `sync-all` needs the installed release there (without it, it stops with `GOV-UPGRADE-008 … installed design-system package manifest is missing`). Your `Verify consumer` check is not affected: it installs with `npm ci --ignore-scripts`, not `setup:all`.

To get out, upgrade; nothing on the old release can be changed:

1. On a clean upgrade branch (`git checkout -b governance/upgrade-<next>`), install the committed tree the way `Verify consumer` does: `npm ci --legacy-peer-deps --ignore-scripts`. The flags are the committed `.npmrc` values and the ones `setup:all` uses for its own locked install; npm checks every package against the `integrity` in `package-lock.json` and runs no install scripts. What this install leaves out, compared with `setup:all`, is the exact verified npm, the registry signature and attestation check, the vulnerability audit, the Playwright Chromium browser, the Git hooks, and the provider CLI. `sync-all --apply` does not rely on any of them from your machine: it downloads and verifies the exact npm itself, rebuilds the target in a disposable copy, checks signatures, provenance, and the release BOM there, and compares the audit of your tree with the target's (only advisories the target adds stop it).
2. `npm run sync-all -- --apply --to <the release right after yours>` ("One release at a time"; on 0.1.0-beta.163 that is 0.1.0-beta.165, "Withdrawn releases"), then open, check, and merge the PR as usual. Repeat both steps from the merged `main` for each release. If `governance/npm-registry.json` names a company mirror and this command stops with `npm lock differs`, continue with "Behind a company npm mirror, up to 0.1.0-beta.167" below.
3. Go on to 0.1.0-beta.168 or later, not only to 0.1.0-beta.167. 0.1.0-beta.167 still runs the governance npm 11.19.0 and accepts GHSA-rfgr-cjwv-66j6 only until 2027-01-06; after that date its `setup:all` stops on it on purpose. The upgrade to 0.1.0-beta.168 moves `devDependencies.npm` to 11.21.3, whose bundled semver is already fixed ("Security pins in `package.json`").
4. From 0.1.0-beta.168 on, an advisory that the release did not review (usually published after it) and that sits only inside the governance npm (its bundled packages or the template's `npm-runtime-*-patch` pins) no longer stops `setup:all`: setup finishes and prints `GOV-CONSUMER-RELEASE-ADVISORY` with each advisory's severity and URL and the upgrade command. A change to the severity or range of an advisory the release already reviewed, advisories on your own dependencies, critical advisories, an accepted risk past its date, or an install that differs from the verified npm still stop it.

While you are on an affected release, the install from step 1 is enough for `npm run governance:check`, `typecheck`, `lint:imports`, `build`, and local development. `npm run audit:a11y` also needs Chromium: install it the way `Verify consumer` does, with `npx --no-install playwright install chromium` (the version is set by the locked `playwright` package). The Git hooks and the provider CLI that `setup:all` installs are missing until you reach a release whose `setup:all` passes; do not edit the managed scripts to get past the audit.

#### Behind a company npm mirror, up to 0.1.0-beta.167

With `governance/npm-registry.json` committed, run `sync-all` as in step 2. In 0.1.0-beta.167 and earlier it can verify the target and then stop with `consumer package engines/npm lock differs from the installed execution runtime contract`: its last comparison copy leaves the registry file out, so it refuses an `npm` entry in `package-lock.json` (`node_modules/npm`, `resolved`) that points at the mirror. The stop changes nothing in your repository. When you see that message, run the command below. It is only for that message.

Expect the stop when that entry already points at the mirror, and when you move from 0.1.0-beta.167 to 0.1.0-beta.168 even if it does not: that release moves `npm`, and the new entry gets the download address your mirror gives. From 0.1.0-beta.168 on, `sync-all` carries the file.

Do not remove the registry file and do not edit the managed scripts. After step 1, run the same verified upgrade from the scripts already in your repository and apply its result yourself. It makes the same checks as `sync-all` (exact npm, disposable rebuild, signatures, release origin, and the audit comparison) and writes nothing when one fails. Commit first: it refuses a checkout with uncommitted changes.

Releases 0.1.0-beta.163, 0.1.0-beta.165, 0.1.0-beta.166, and 0.1.0-beta.167 all carry the script that the command below uses. Move one release at a time, and use your own row:

| You have | Target in the command | `--from` afterwards | Where it can run |
|---|---|---|---|
| 0.1.0-beta.163 | 0.1.0-beta.165 | 0.1.0-beta.163 | Only where GitHub and Sigstore are reachable: 0.1.0-beta.163 scripts cannot upgrade in a network that reaches only npm |
| 0.1.0-beta.165 | 0.1.0-beta.166 | 0.1.0-beta.165 | Also in a network that reaches only npm |
| 0.1.0-beta.166 | 0.1.0-beta.167 | 0.1.0-beta.166 | Also in a network that reaches only npm |
| 0.1.0-beta.167 | 0.1.0-beta.168 | 0.1.0-beta.167 | Also in a network that reaches only npm |

Measured on 2026-12-30 with the published releases, through a local mirror of the public npm registry, with `closedNetwork` declared and GitHub, Sigstore, and `registry.npmjs.org` unreachable: from 0.1.0-beta.165, 0.1.0-beta.166, and 0.1.0-beta.167 with the `npm` entry on the mirror, `sync-all` stopped as above and the command below completed. npm's registry signatures were checked, attestations were not (a closed network cannot reach Sigstore). From 0.1.0-beta.163 the upgrade stopped at the npm signature check because Sigstore was unreachable; running it where Sigstore and GitHub are reachable was not measured behind a mirror. With the entry still on `https://registry.npmjs.org/`, the upgrade from 0.1.0-beta.167 stopped the same way behind a mirror that rewrites download addresses to its own, and the command completed. A real company mirror was not measured.

```text
node --input-type=module -e '
import { writeFileSync } from "node:fs"
import { pathToFileURL } from "node:url"
const { reconstructExpectedUpgrade } = await import(pathToFileURL(`${process.cwd()}/scripts/verify-upgrade-evidence.mjs`).href)
const { patchBytes, paths } = await reconstructExpectedUpgrade({
  repository: process.cwd(), expectedBaseSha: process.argv[1], expectedVersion: process.argv[2],
})
writeFileSync(".git/ds-upgrade.patch", patchBytes)
console.log(`verified upgrade written: ${paths.length} files`)
' "$(git rev-parse HEAD)" 0.1.0-beta.168 \
  && git apply --index --binary .git/ds-upgrade.patch \
  && npm ci --legacy-peer-deps --ignore-scripts
```

The command shows the 0.1.0-beta.167 row; replace `0.1.0-beta.168` with your own target. The last line replaces the old release in `node_modules`; add `--registry=<your mirror>` to both `npm ci` commands when your own npm settings do not already use it. Then continue with "Manual proposal" from `ds:migrate`, passing the `--from` of your row.

## Where to run an upgrade

This section answers the question「一般使用 ds template 的消費者也是用一樣的方式可以建置等價的雲端環境？」(asked by the design-system owner, 2026-11-26).

- **Behind a company npm mirror.** The upgrade transaction installs the incoming release from the mirror committed in `governance/npm-registry.json` on your protected `main` (README "Company npm registry mirror"), with the token from the variable or `~/.npmrc` line that file names. The upgrade receiver (`sync-design-system.yml`) runs on a GitHub-hosted runner and is given no secret besides its own `GITHUB_TOKEN`, so it can upgrade only through a mirror that GitHub's runners can reach and that serves reads without a token. With a company-internal mirror, or one that needs a token, run `npm run sync-all -- --apply --to X.Y.Z` on a machine inside that network where that variable or `~/.npmrc` line is set. Provenance (`-/npm/v1/attestations/…`) is read from the mirror first and from `registry.npmjs.org` when the mirror does not forward it; the GitHub Release reads below are unchanged unless the file declares `"closedNetwork": true` (next item).
- **Networks that reach only npm (from 0.1.0-beta.164).** This item is the one description of setup and upgrades where only the npm registry is reachable; the README ("Company npm registry mirror") points here.
  - **Declaring it.** `governance/npm-registry.json` declares `"closedNetwork": true`: behind a company mirror (README "Company npm registry mirror"), or, where `https://registry.npmjs.org/` itself is the only reachable host, `{ "schemaVersion": 1, "registry": "https://registry.npmjs.org/", "closedNetwork": true }`. The official registry is accepted in this file only in that form (`https://`, with `closedNetwork`, without `auth`); downloads and `package-lock.json` stay exactly as without the file, and only the Sigstore and GitHub reads are replaced as below.
  - **What an upgrade checks instead.** The upgrade transaction contacts neither GitHub nor `tuf-repo-cdn.sigstore.dev`. The whole tree is checked as in setup (README "Company npm registry mirror"). The two design-system packages are no longer matched against the GitHub release BOM; instead their npm registry signature over `<name>@<version>:<integrity>` must verify against npm's own public keys, which ship inside the design-system scripts (never the keys a mirror serves), so a mirror or anyone on the network path cannot substitute a different design-system package. What is not checked, and is listed in the `GOV-NPM-REGISTRY-NOTICE` block of every such upgrade: the second, independent record on GitHub (release BOM, tag → commit → tree) and the Sigstore build provenance. The upgrade receipt records `"lane": "npm-registry-signature"` instead of the GitHub commit and tree. When a release is skipped, the message names the next one from the registry's version list instead of GitHub's. Without the key nothing changes: an unreachable GitHub or Sigstore still stops the upgrade.
  - **No machine that reaches GitHub at all.** Create the repository inside the network through the npm entry point (README "First setup"): run `npx --package @qijenchen/design-system@<exact version> qijenchen-ds-init <folder>` without `--setup`, add `governance/npm-registry.json` with `closedNetwork` (above), then run the remaining setup commands from README "First setup" (`git init`, `npm install --package-lock-only`, `npm run setup:all`). These read only the npm registry, and later upgrades run inside the network too. (Source: the closed-network fresh-project round of the shared install verification, `scripts/verify-registry-install.mjs`. From 0.1.0-beta.166 that round goes through a plain `http://` mirror; the form where `https://registry.npmjs.org/` itself is the only reachable host is still accepted, but the design system no longer verifies it.)
  - **npm rotates its signing key.** The shipped key list is the one `https://registry.npmjs.org/-/npm/v1/keys` served on 2026-12-14; the design-system CI compares it with that endpoint on every change and adds a new key in the next release. If a release is signed with a key your installed scripts do not know yet, the upgrade stops with `GOV-SUPPLY-002` naming the key id. Run that one upgrade on a machine that reaches GitHub and Sigstore, with `closedNetwork` removed. The transaction reads `governance/npm-registry.json` from your protected `main` and refuses a checkout whose `HEAD` is not that `main` or whose worktree has changes (`GOV-UPGRADE-SOURCE-003` / `GOV-UPGRADE-SOURCE-004`), so removing `closedNetwork` is its own PR merged first; put it back with another PR after the upgrade PR is merged.
- **Self-managed GitLab or another git host.** The automatic upgrade proposal (`sync-design-system.yml`) runs only on GitHub and is not rebuilt for GitLab. Run `npm run sync-all -- --apply --to X.Y.Z` on a branch, push it, and open the merge request yourself; `.gitlab-ci.yml` then runs the same `npm run verify:consumer` on it (docs/01-first-time-setup.md, "Without GitHub").
- **New consumers.** The release workflow upgrades the template repository automatically at every release, so a repository created from the template starts at the template's current version (0.1.0-beta.150 or later). Follow the README Setup script (with your own folder name) and set network access to Full; there is no version gate to cross.
- **Upgrades in a Claude Code cloud session.** `sync-all --apply` reads the immutable GitHub Release and tag of `ajenchen/design-system` through the GitHub API, and a cloud session's GitHub proxy lets through only the repositories attached to that session: without the repository attached, the run stops before changing anything, with `BLOCKER: transaction exception:GitHub Release vX.Y.Z readback failed with HTTP 401` (measured 2026-11-27; a direct read of the release returned 403 with or without a token, although the repository is public). So in a cloud session, first attach `ajenchen/design-system` to the session's repository access. The upgrade scripts send these reads through a credential-free `HTTPS_PROXY` themselves (`NO_PROXY` hosts stay direct; a proxy URL that carries credentials is still not used), so the upgrade needs no extra variable (not yet measured in a cloud session 【AI 推導,待實測】). Otherwise let the upgrade receiver run the upgrade on a GitHub runner (Automated proposal above) or run it on a local terminal. `setup:all` does not read the GitHub API; its cloud network notes are in the README.
- **Common conditions for a cloud session:** Node.js 22.15.0 or newer (the cloud image measured 22.23.5); network access set to Full; a proxy URL that carries credentials is not forwarded, by design. The README proxy and network notes have the details.

## Check the product build after an upgrade

Review the managed scripts in the proposed `package.json`. If your product already uses an incoming
script name such as `verify:consumer`, preserve your custom steps under a distinct name before upgrading.
Run the upgraded `npm run verify:consumer` locally or in CI. A static-only result still leaves browser
checks outstanding.

For Vite applications, `sync-all` leaves the product's build configuration in your hands. Before
distributing the site, check each app's output. `audit:a11y` fails with `third-party-notices` when a Vite
app declaring the DS and running `vite build` directly lacks a readable, nonempty
`dist/THIRD_PARTY_NOTICES.txt`, or when the file written by the Vite plugin does not match the DS version
and notice text installed for that app. Add the plugin as in the Vite example in
`node_modules/@qijenchen/storybook-config/README.md` and keep your existing plugins; the plugin also stops
the build when a bundled package has a license that has not been reviewed for distribution (for example GPL
or AGPL). If your deployment adds the notices itself, register that with
`npm run audit:a11y -- --record --by <who> --reason <where the notices are added>`. The audit cannot verify
custom notices or what reached the deployment. Compare the
deployed `THIRD_PARTY_NOTICES.txt` with the file produced by that build. Check separately licensed
assets that bypass the bundler.

## Publishing an npm package from this repository

From 0.1.0-beta.164, `governance:check` stops with `GOV-NPM-PUBLISH-001` when a workflow in `.github/workflows/` publishes to npm and nothing before that publish runs the shared install verification. The message names the workflow, job, and step. Add this line in an earlier step of the publishing job, or in a job the publishing job `needs`:

```text
node scripts/verify-registry-install.mjs --candidate=<the .tgz file(s) it publishes, comma-separated>
```

Also pass `--previous=<the .tgz of the version you published before>`: the upgrade round builds a repository from that version and upgrades it to the new one. For the first version, which has nothing before it, pass `--first-release` instead. With neither, the verification stops instead of skipping the upgrade round. A repository whose workflows publish nothing to npm is not affected.

- **What counts as a publish.** `npm publish` (`--dry-run` does not count), `npm stage publish`, `pnpm publish`, `yarn npm publish`, `yarn publish`, `bun publish`, changesets, lerna, semantic-release, release-it, and `nx release`, including through `npx` / `npm exec`; an npm script, shell file, or Node.js file in the repository that runs one of these; and the actions `JS-DevTools/npm-publish`, `changesets/action` with a `publish` input, and the semantic-release actions.
- **What counts as before it.** An earlier step of the same job (or an earlier line of the same step), or a job the publishing job depends on through `needs`, directly or through other jobs. A call in another workflow file does not count. The call has to be able to stop the publish when it fails, so it does not count with `continue-on-error`, after `|| true`, inside an `if` condition, piped into another command without `pipefail` (`shell: bash` sets it; a step without `shell:` does not), after `set +e`, or when the publishing step or job runs with `if: always()`, `failure()`, or `cancelled()`. A workflow file the check cannot read stops it too.
- **What it verifies.** It starts its own test npm registry and, in two network environments, creates a new product repository from your packages and the design system and runs that repository's own CI steps; with `--previous` it also upgrades a repository built from the previous version and runs them again. Before that upgrade, the repository built from the previous version first gets the fix a product would make on its own for a critical advisory in its own direct dependencies (for example, the previous template pinned vite 6.4.5 and GHSA-p4f5-76q4-ffq7 was published later): when npm offers a fix that is not a new major version, it runs `npm install --save-exact` to that version (with `--save-dev`, and `--workspace` for every workspace that declares it plus `--include-workspace-root` when the root declares it too, all in one command, as declared), or `npm update` when the fixed version is already inside the declared range (also for a package that one of your own dependencies brings in, such as esbuild under vite), and commits the result before upgrading. If the dependency is still critical after that fix, the round fails. Anything else, including a finding that only comes in through the design system or the packages you passed, a fix that needs a new major version, the design system's own packages and `npm`, is left for the CI steps after the upgrade to judge, unchanged (added in 0.1.0-beta.168). The two environments (from 0.1.0-beta.166): an ordinary network with an `https://` registry that needs no token (`https-open`), where it runs the install, `governance:check`, and `audit:a11y` with the build it needs when your CI has them; and a plain `http://` mirror that needs a token, with the network cut to that mirror only (`http-closed`), where it runs every CI step, plus `build-storybook`; no browser can be downloaded there, so `audit:a11y` runs after the build the way a project that declares `closedNetwork` runs it. On a machine that has Google Chrome or Microsoft Edge (a GitHub-hosted `ubuntu-*` runner has Chrome), `audit:a11y` has to measure with it: exit 0 and print `瀏覽器:這台裝好的 <browser>` and `UI 幾何量到`. On a machine without either, it has to exit 0 and print its `沒量到:` line, measuring only the static rules (changed in 0.1.0-beta.168; before, that environment did not run `audit:a11y` at all). In both, `governance:check` is not run a second time when `setup:all` already ran the same checker on the same files, and what `npm ci` installed has to be byte-for-byte the packages you passed (an init package that the created repository does not depend on is checked through the `npm exec` that ran it instead; see below). In `https-open`, once those steps pass, it also checks that the version you are publishing can upgrade a project to the version after it: it repacks your packages with only the last version number raised by one (for example `1.4.0-beta.7` becomes `1.4.0-beta.8`), serves them from the same test registry, and runs the upgrade program from your package in the repository it just created. The design system's upgrade program is that repository's own `scripts/verify-upgrade-evidence.mjs` (the one `npm run sync-all -- --apply` runs), and it stops after the dependency audit, as the design system's upgrade round does in that environment. A product's upgrade program is its `-update` bin. The upgrade program has to exit 0, and the test registry has to have served that next version (added in 0.1.0-beta.166). The exact rounds and assertions are listed at the top of `scripts/lib/registry-install-runner.mjs`. A workflow that passes no `--mode` needs no change. `--mode=https-auth`, `--mode=official-direct` and `--mode=official-proxy` were removed in 0.1.0-beta.166 and stop with a usage error that names the replacement (`--mode=https-open`).
- **What your package needs.** Exactly one bin whose name ends in `-init` (or pass `--init-bin=<name>`); it takes one argument, a folder that does not exist yet or is empty. The repository it creates does not have to depend on your package: an init that only copies files is checked through the `npm exec` that ran it (from 0.1.0-beta.166 the test registry must have served your `.tgz`, and with `--published` the copy `npm exec` installed must carry the integrity npm reports for that version; before that, the verification wrongly required your package in the created repository's `package-lock.json`). That `package-lock.json` may record `https://registry.npmjs.org/` URLs: npm downloads them from the configured registry (its default `replace-registry-host`), and every entry still has to be downloaded through the test registry. Exactly one bin whose name ends in `-update` (or `--update-bin=<name>`). It runs with no arguments at the root of a repository built from an older version: in the upgrade round that is the version passed with `--previous`, and in every `https-open` run it is the version you are publishing, being upgraded to the simulated next version. From 0.1.0-beta.166, if the bin is missing, `https-open` fails and names it. The repository it creates has a CI workflow (`.github/workflows/audit.yml`, or the only workflow triggered by `pull_request`; `--ci-workflow=<path>` picks another) whose `run` lines are only `npm ci` or `npm run setup:all` (exactly one, before the rest), `npm run <script>`, and `npx --no-install playwright install`, and one of them is `npm run build`. The Node.js on `PATH` has to be the version in that repository's version file.
- **Where it runs.** Linux with passwordless `sudo`, such as a GitHub-hosted `ubuntu-*` runner: it creates its own test certificate authority and runs the closed-network rounds in network namespaces. It needs no secret and no outside mirror. The design-system release workflow runs the same line before its own npm publish.

## Recurring reviewed control-plane updates

New template snapshots (`new-snapshot-v2`) and consumers that already completed legacy bootstrap (`reviewed-bootstrap-established-v2`) may use this route as an opt-in fleet hardening lane when a release changes a protected control-plane path or `package.json#scripts`; ordinary `sync-all` no longer requires it (see above). Run these commands in the **DS authority repository**, which owns inventory, release evidence, schemas, and `consumerctl`.

The route is a six-stage, full-tree protocol:

```text
npm run governance:control-plane:plan -- <source flags> --json
npm run governance:control-plane:materialize-reviewed -- <source flags> --plan-file <plan.json> --expected-plan-digest <sha256> --output <fresh-directory>
npm run governance:control-plane:check-materialization -- <source flags> --plan-file <plan.json> --expected-plan-digest <sha256> --materialized-root <fresh-directory>
npm run governance:control-plane:check-readback -- <source flags> --plan-file <plan.json> --expected-plan-digest <sha256> --materialized-root <fresh-directory> --readback <signed-readback.json>
npm run governance:control-plane:plan-acceptance -- <source flags> --plan-file <plan.json> --expected-plan-digest <sha256> --materialized-root <fresh-directory> --readback <signed-readback.json>
npm run governance:control-plane:check-acceptance -- <source flags> --plan-file <plan.json> --expected-plan-digest <sha256> --materialized-root <fresh-directory> --readback <signed-readback.json> --proposal <acceptance-proposal.json>
```

The source flags are the exact `--repo-id`, `--root`, `--base`, `--incoming`, `--release-bom`, and `--required-checks-digest` inputs used for the reviewed plan. Materialization writes only a new non-existing snapshot and never executes candidate code. The independent readback binds the protected PR/merge, immutable candidate and BOM, complete current/base/incoming roots, materialized tree, every implementation/schema digest, the shared protected-path policy, sequence number, and predecessor readback. Acceptance only emits a closed inventory proposal. There is no live-checkout apply or inventory-apply command.

The first accepted update moves a new-template consumer to `new-snapshot-control-plane-established-v2`, or preserves legacy-bootstrap lineage as `reviewed-bootstrap-control-plane-established-v2`. Later updates must extend the exact accepted readback hash with sequence +1; stale, replayed, or cross-profile evidence fails closed.

## Existing consumers before protected-base reconstruction v2

An older consumer cannot safely use its own old updater or workflow to cross this trust-boundary change. The first transition is a one-time, separately reviewed full-snapshot bootstrap PR. The DS authority has six explicit commands for this path; none can apply to a live consumer checkout. The materializer writes only to a new, non-existing output directory, and the promotion commands produce a proposal rather than changing inventory.

Every source-aware bootstrap command re-reads the exact inventory bytes and derives the immutable candidate only from `release-rings.json`. It requires `--repo-id`, `--root`, `--base`, `--incoming`, `--release-bom`, and `--required-checks-digest`; unknown or duplicate flags fail closed. Start by creating the review plan:

```text
npm run governance:bootstrap:plan -- \
  --repo-id <legacy-consumer-id> \
  --root <consumer-checkout> \
  --base <last-trusted-consumer-snapshot> \
  --incoming <candidate-full-snapshot> \
  --release-bom <candidate-release-bom.json> \
  --required-checks-digest <sha256> \
  --json
```

After independent engineering review under the canonical standing delegation, use `governance:bootstrap:materialize-reviewed` with the same source flags plus `--plan-file`, `--expected-plan-digest`, and a fresh `--output`. Recheck that output with `governance:bootstrap:check-materialization`. After the protected PR merges and an independent signer produces `consumer-governance-bootstrap-readback-v1`, run `governance:bootstrap:check-readback`, then `governance:bootstrap:plan-promotion`, and finally `governance:bootstrap:check-promotion`; the last three re-read the same source roots and additionally require the reviewed plan, exact plan digest, materialized root, and signed readback. The final check also requires the promotion proposal. There is deliberately no `apply-bootstrap` or `apply-promotion` command.

The one-time bootstrap ends with the reviewed full-snapshot PR merging on the consumer's protected `main`; after that, ordinary `sync-all` proceeds normally. The signed-readback / promotion ceremony (`check-readback` → `plan-promotion` → `check-promotion`) is the opt-in fleet-inventory hardening lane on top of that merge — it moves the consumer to the distinct `reviewed-bootstrap-established-v2` inventory profile and content-addresses the exact readback, and it must never relabel a legacy consumer as `new-snapshot-v2`. New repositories created from a release-bound v2 template enter through the new-snapshot profile and do not impersonate this legacy bootstrap.

## Failed upgrade and rollback

`sync-all --apply` writes an atomic process-recovery journal, authenticates and reconstructs the incoming release's complete managed-file map, and classifies the exact add/modify/delete set before live mutation. An ordinary upgrade writes the permitted exact dependency changes, governance data, instructions, and provider views. Changes to `.github/**`, `.npmrc`, `governance/bin/**`, `scripts/**`, or `package.json#scripts` travel in the same change as data (an `INFO` line names each one; `GOV-UPGRADE-BOOTSTRAP-001/002` retired 2026-08-12): none of that incoming code runs during the transaction, and it takes effect only after the PR merges. For a permitted change, the journal snapshots every path the transaction may write **including the common instruction (`AGENTS.md`)** and atomically moves the original `node_modules` on the same filesystem. If install, materialization, or the post-upgrade hard check fails, it restores both tracked state and the original installed tree byte-for-byte. A later invocation also recovers safely after SIGKILL or abrupt process termination. Path-visible concurrent edits are revalidated and fail closed, but the upgrade must run while editors and other writers are quiesced: a non-cooperative process that retains an old open file descriptor is outside the pathname-CAS guarantee. This is process-crash recovery; physical storage/power-loss durability is not claimed because the workflow does not recursively `fsync` every package tree and directory entry.

That transaction is pre-merge recovery, not a way to republish or silently downgrade an already promoted release. If a bad snapshot has merged, keep the evidence, revert product-only changes when safe, fix the canonical source, and publish a strictly newer corrected DS release. Then open a normal exact upgrade PR:

```text
npm run sync-all -- --apply --to <newer-corrected-exact-version>
```

Then answer the required changes and finish with `npm run setup:all`, as in "Manual proposal" above.

The upgrade client intentionally rejects version downgrade and one-package rollback. Do not hand-edit generated adapters/BOM or move npm dist-tags backward.

Next: `docs/05-troubleshooting.md`.
