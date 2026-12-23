#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/references/governance-audit-coverage.md#覆蓋表 「`audit-coverage-matrix --check`(每 dim 的 tier/mechanism 封閉分類、deterministic plan 與 active hook edge 綁定)」
// @implements packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md#NO-SAMPLE 「每 dim 必 **DS-wide ALL components**(60+ 元件全掃),不 sample subset」
/**
 * audit-coverage-matrix.mjs — Per-dim deterministic script coverage matrix
 *
 * 2026-05-23 永久 anti-sample mechanism per user verbatim「幹你娘就叫你他媽所有稽核都要完整執行
 * 不要再抽樣,到底要講幾次?...把全部要稽核的東西都給我避免抽樣」
 *
 * 每 audit dim 分 4 tier:
 *   - DETERMINISTIC:有 deterministic script,sub-agent 必 chain,output 含「N files scanned, 0 violations」cite
 *   - HOOK-ENFORCED:有寫入當下的 hook(PreToolUse 或 PostToolUse)偵測該違規。**2026-05-31 誠實化(infra-audit)**:hook 分
 *     BLOCK(exit 2 真擋)vs WARN(exit 0 印 stderr 不擋)兩種;WARN-only hook **不 prevent 違規 landing**。
 *     已經在樹裡的違規:判檔案內容的 hook 由 PR CI 用同一支對每個已追蹤的檔重播(scripts/gates/static/hook-ci-replay-invariant.mjs),
 *     稽核讀那份結果,不另寫搜尋重做一次;hook 認不出的寫法由 AI 逐份判,各維寫在自己那一列。
 *     **擋 / 只提醒不靠散文自述**(2026-10-07 收掉原「TODO queued #9」):每個 HOOK-ENFORCED 維度的
 *     `enforcement`(block / warn / block-and-warn)、`hook_events`、`prevents_landing` 由本檔機械產出 ——
 *     能從 hooks/registrations.json 的 outputMode 推出來的(adapter 契約:blocking 只能擋或靜默、
 *     governance-context / diagnostic 只能提醒)直接推導;同一支 hook 依規則可擋可不擋
 *     (governance-context-or-block / governance-decision)的,才在 HOOK_RULE_ENFORCEMENT 逐條寫明規則出處,
 *     並驗證它落在 outputMode 允許的範圍內。只有「PreToolUse 且整條規則都擋」才算 prevents_landing ——
 *     PostToolUse 的擋發生在寫入之後,違規已落地,同樣讀 PR CI 重播的結果。
 *   - PURE-JUDGMENT:genuinely 需 LLM reasoning(content quality 主觀),dispatch contract 強制「DS-wide all files 不 sample」
 *   - CI-ENFORCED:只能由受保護遠端狀態與綁定精確 commit/release 的可信 CI readback 證明；
 *     本機檔案存在、模型判斷或手寫 receipt 都不能替代。
 *
 * Output:
 *   - `generated/governance/audit-coverage-matrix.json` — deterministic per-dim tier + script path
 *   - stderr — gap list(dim 無 deterministic script 且非 PURE-JUDGMENT → fill candidate)
 *
 * Usage:
 *   node scripts/tools/audit-coverage-matrix.mjs           # report
 *   node scripts/tools/audit-coverage-matrix.mjs --check   # CI(exit 1 if dim has no anti-sample mechanism)
 */

import fs from 'node:fs'
import path from 'node:path'
import { auditCoverageTextProblems, validateAuditCoverageEntry } from '../lib/audit-coverage-classification.mjs'
import { loadDeterministicDeepAuditPlan } from '../lib/deep-audit-deterministic-plan.mjs'

const ROOT = process.cwd()
const CLI_ARGS = process.argv.slice(2)
const CHECK = CLI_ARGS.includes('--check')
if (CLI_ARGS.some((argument) => argument !== '--check') || CLI_ARGS.filter((argument) => argument === '--check').length > 1) {
  console.error('用法: node scripts/tools/audit-coverage-matrix.mjs [--check]')
  process.exit(2)
}
// 判檔案內容的 hook 共用這一句:已經在樹裡的違規誰列出來。
const CI_REPLAY = '既有違規由 PR CI 的 scripts/gates/static/hook-ci-replay-invariant.mjs 用同一支 hook 重播列出'
const deterministicMechanism = (dim) => `scripts/data/deep-audit-deterministic-plan.json dimension ${dim}(argv/capability/coverage SSOT)`

// Per-dim coverage classification(SSOT — sync 進 design-system-audit/SKILL.md per-dim row)
const COVERAGE = {
  // Group A — Correctness
  1: { tier: 'HOOK-ENFORCED', mechanism: 'post_edit_dispatcher.sh → lib/_story_compile_drift.sh(scripts/gates/static/compile-stories.mjs --all --check:tsx componentMeta ↔ spec frontmatter 的 key;cva defaultVariants 預設值三方比對沒有機械量具,audit-time 判;2026-11-18 D4-02 修 scope —— 原 `*/design-system/components/*` 自搬家後從未觸發)' },
  2: { tier: 'DETERMINISTIC', mechanism: deterministicMechanism(2) },
  3: { tier: 'DETERMINISTIC', mechanism: deterministicMechanism(3) },
  4: { tier: 'HOOK-ENFORCED', mechanism: '任意值缺 var() 由 check_opacity_token_usage.sh 判(write-time P0 BLOCKER exit 2,2026-07-07 治理進化方向 2 升級;per-line escape @token-registry-ok;規則住 utility-registry.json;*.stories.tsx 它不看);' + CI_REPLAY + ';自訂 utility 沒登記到 tailwind-merge、沒用到的 Swatch / TokenCell helper 沒有 hook 認得,由 AI 逐份判(audit-prompts.md「4.」)' },
  5: { tier: 'DETERMINISTIC', mechanism: deterministicMechanism(5) },
  // Group B — Spec hygiene
  6: { tier: 'PURE-JUDGMENT', mechanism: 'Spec 文字品質 AI judgment;dispatch 必 DS-wide 全 spec.md(82 files),禁 sample;含 file:line per finding' },
  7: { tier: 'PURE-JUDGMENT', mechanism: 'Spec 邊界案例 AI judgment;dispatch 必 DS-wide 全 spec.md 每 spec 過 7-dim 覆蓋' },
  8: { tier: 'PURE-JUDGMENT', mechanism: '7-維對標 AI judgment;dispatch 必 DS-wide 全 spec.md;每 spec 7-dim per row' },
  // Group C — Code conformance
  9: { tier: 'PURE-JUDGMENT', mechanism: 'shadcn passthrough 完整度 — dispatch agent DS-wide 全掃 components/*.tsx 驗 forwardRef/displayName/asChild/...props/data-state 齊;無 write-time hook(2026-05-31 infra-audit 修:原誤標 HOOK-ENFORCED 且 cite 一支無關的 hook,實際是 audit-time grep)' },
  10: { tier: 'PURE-JUDGMENT', mechanism: 'a11y aria-label DS-wide AI judgment + scripts/gates/browser/audit-a11y.mjs(axe-core deterministic);dispatch 必 全 components grep aria-label coverage' },
  // Group D — Story layer
  11: { tier: 'DETERMINISTIC', mechanism: deterministicMechanism(11) + '，元件三層、內部參考與分類一致性。' },
  12: { tier: 'PURE-JUDGMENT', mechanism: 'Story 人話 AI judgment;dispatch 必 DS-wide 全 stories 過 placeholder/jargon test' },
  13: { tier: 'PURE-JUDGMENT', mechanism: 'DS-wide 逐頁切換檢閱器部位並與實際樣式及幾何比對。第 15 項 scripts/gates/static/audit-content-quality.mjs 的章節、顯示名與缺章理由只作結構證據。' },
  // Group E — System
  14: { tier: 'DETERMINISTIC', mechanism: deterministicMechanism(14) + ';mechanical repository-wide naming/topology/transient/symlink/exact-duplicate closure，另保留 home/file purpose AI judgment layer' },
  15: { tier: 'DETERMINISTIC', mechanism: deterministicMechanism(15) },
  // Group F — Architecture
  16: { tier: 'DETERMINISTIC', mechanism: deterministicMechanism(16) },
  17: { tier: 'PURE-JUDGMENT', mechanism: 'Prop value cross-component semantic conflict — dispatch 必 grep prop literal DS-wide' },
  18: { tier: 'HOOK-ENFORCED', mechanism: 'shadcn 別名(名單住 utility-registry.json)兩支 hook 都判:check_opacity_token_usage.sh 寫入前擋(.tsx 與 .css)、post_edit_dispatcher.sh → lib/_token_hygiene.sh 寫入後擋這次新增的行(components / patterns 的 .tsx);*.stories.tsx 兩支都不看;' + CI_REPLAY + ';2026-05-31 字串精確化(原寫 check_token_hygiene.sh standalone 不存在,實際 active 路徑是 dispatcher source lib)' },
  // Group G — Home governance
  19: { tier: 'PURE-JUDGMENT', mechanism: 'Home-name-vs-scope AI judgment;dispatch 必 DS-wide enumerate folder vs actual scope' },
  20: { tier: 'PURE-JUDGMENT', mechanism: 'Spec 硬寫機械化值 — dispatch 必 grep DS-wide spec.md 找 px / hex / Tailwind class lists' },
  // Group H — Consumer
  21: { tier: 'HOOK-ENFORCED', mechanism: 'check_item_list_gap.sh write-time BLOCKER(PreToolUse proposed-text-v1:TypeScript AST 判每個 FileItem 清單外層的 gap / 外框,這次寫入新增的違規 → exit 2;2026-11-22 WP-USER 由 WARN 升級);PR CI 重播時磁碟上就是同一份、相減恆為 0,所以既有的 FileItem 清單、FileItem 以外的卡片列、AST 認不出外層的寫法都由 AI 逐份判(audit-prompts.md「21.」)' },
  22: { tier: 'PURE-JUDGMENT', mechanism: '視覺容器 inner breathing — dispatch agent DS-wide 全掃有邊界容器是否缺 inner padding;原 check_container_breathing.sh 已 retired 無 active 替代(2026-05-31 infra-audit 修假分類,原誤標 HOOK-ENFORCED)' },
  // Group I — Story auto-compile
  23: { tier: 'DETERMINISTIC', mechanism: deterministicMechanism(23) },
  24: { tier: 'PURE-JUDGMENT', mechanism: 'Story 範例重複性 AI judgment;dispatch 必 per-component DS-wide 列 stories scenario matrix' },
  25: { tier: 'PURE-JUDGMENT', mechanism: 'Story 必要性 grounding DS-wide AI judgment;dispatch 必 per-component 全掃 過 2-test(spec-tied / removal-degrade)' },
  // Group J — Form / state
  26: { tier: 'PURE-JUDGMENT', mechanism: 'Controlled/Uncontrolled dual-mode AI judgment;dispatch 必 DS-wide form-like + overlay-like enumerate dual-mode pair check' },
  // Group K — Code quality
  27: { tier: 'DETERMINISTIC', mechanism: deterministicMechanism(27) },
  // Group L — Story splitting
  28: { tier: 'PURE-JUDGMENT', mechanism: 'Manual story split principle DS-wide AI judgment;dispatch 必 per-component grep stories.tsx WithStartIcon/WithEndIcon split anti-pattern' },
  29: { tier: 'HOOK-ENFORCED', mechanism: 'check_story_invariants.sh R3 category trait-based DS-wide enforce(原 check_story_category.sh)' },
  30: { tier: 'HOOK-ENFORCED', mechanism: 'check_canonical_propagation.sh E.1 principles canonical DS-wide enforce(原 check_principles_canonical.sh)' },
  // Group M — Overlay body
  31: { tier: 'HOOK-ENFORCED', mechanism: 'Dialog / Sheet / Popover 由 post_edit_dispatcher.sh → lib/_overlay_handcraft.sh Check 6 判(2026-11-18 D4-02 起這次新增的行 exit 2);' + CI_REPLAY + ';其他浮層元件(例 FileViewer body)hook 不看,由 AI 逐檔判' },
  32: { tier: 'PURE-JUDGMENT', mechanism: 'Filter operator registry SSOT consumption — dispatch 必 grep consumer hardcode op string DS-wide' },
  33: { tier: 'PURE-JUDGMENT', mechanism: 'Component classification + abstraction discipline DS-wide AI judgment;子維照 design-system-audit SKILL.md Dim 33,per-component 全掃' },
  // Group N — State + chain
  34: { tier: 'HOOK-ENFORCED', mechanism: 'check_field_family_invariants.sh A.4 disabled placeholder color(原 check_disabled_placeholder_color.sh;2026-11-21 WP-15b 由 P1 提醒升 P0 擋,觸發只看這次寫入的內容);' + CI_REPLAY + ';它只看 placeholder,同檔有一處寫了停用換色就整檔放行,所以 value、icon 與同檔多個 placeholder 由 AI 逐元件判' },
  35: { tier: 'HOOK-ENFORCED', mechanism: 'check_pattern_invariants.sh C.1 overlay panel scroll chain(原 check_overlay_panel_scroll_chain.sh;2026-11-21 WP-15b 由 P1 WARN 升 P0 擋,只看這次寫入的內容);' + CI_REPLAY + ';它只判寫了 w-[…] 固定寬的那一層 <div>,其他包層由 AI 逐元件判' },
  36: { tier: 'DETERMINISTIC', mechanism: deterministicMechanism(36) },
  37: { tier: 'HOOK-ENFORCED', mechanism: 'check_field_family_invariants.sh(focus-dominates border-primary state machine;2026-05-30 從誤分 PURE-JUDGMENT 修正)' },
  38: { tier: 'PURE-JUDGMENT', mechanism: 'Inline-action gap canonical,DS-wide 逐處判:直接包住的排版容器由 check_pattern_invariants.sh C.2 判(*.stories.tsx 它不看),' + CI_REPLAY + ';隔著別的元件或函式才並排的、範例檔裡的由 AI 逐處判(audit-prompts.md「38.」)' },
  39: { tier: 'HOOK-ENFORCED', mechanism: 'check_pattern_invariants.sh C.4(row-slot handcraft,2026-05-30 fixed order-independent regex + 從誤分 PURE-JUDGMENT 修正)' },
  // Group O — Storybook content quality
  40: { tier: 'DETERMINISTIC', mechanism: deterministicMechanism(40) },
  41: { tier: 'DETERMINISTIC', mechanism: deterministicMechanism(41) },
  42: { tier: 'DETERMINISTIC', mechanism: deterministicMechanism(42) },
  43: { tier: 'PURE-JUDGMENT', mechanism: 'Reader-facing guidance AI judgment;dispatch 必 DS-wide NO-SAMPLE 全讀所有 Autodocs component descriptions + principles.stories Rule notes，判用途/何時用/近親分界與 rationale 品質；audit-content-quality 只兜 existence/stub' },
  44: { tier: 'PURE-JUDGMENT', mechanism: 'Internal vs Components intent 判準(ui-development.md「Public component vs Internal primitive canonical」)DS-wide — dispatch 必 enumerate ALL Internal folder + components,逐列判' },
  45: { tier: 'DETERMINISTIC', mechanism: deterministicMechanism(45) },
  46: { tier: 'PURE-JUDGMENT', mechanism: 'Manual vs Mechanical boundary — dispatch 必 grep DS-wide stories trait-derived hand-written exports' },
  // Group P — World-class tier
  47: { tier: 'HOOK-ENFORCED', mechanism: 'utility-registry.json 的 block 清單由 check_opacity_token_usage.sh 判(寫入前擋,.tsx 與 .css);其中 shadcn 別名、Tailwind 預設陰影、原料色名另由 post_edit_dispatcher.sh → lib/_token_hygiene.sh 在寫入後擋這次新增的行;*.stories.tsx 兩支都不看;' + CI_REPLAY + ';gap-px / gap-0.5 / gap-1.5 與 w-1/3 這類分數寬 hook 不出聲,由 AI 逐處判(audit-prompts.md「47.」末段);2026-05-31 字串精確化(原寫 check_token_hygiene.sh standalone 不存在)' },
  48: { tier: 'DETERMINISTIC', mechanism: deterministicMechanism(48) },
  49: { tier: 'DETERMINISTIC', mechanism: deterministicMechanism(49) },
  50: { tier: 'DETERMINISTIC', mechanism: deterministicMechanism(50) },
  51: { tier: 'DETERMINISTIC', mechanism: deterministicMechanism(51) },
  52: { tier: 'HOOK-ENFORCED', mechanism: 'chrome_header_dispatcher.sh → lib/_tab_lg_chrome_header_equal.sh + lib/_header_with_tabs_border.sh + lib/_chrome_header_handcraft.sh BLOCKER(exit 2 傳播,2026-05-31 folded-hook-audit)' },
  53: { tier: 'HOOK-ENFORCED', mechanism: 'check_spec_class_drift.sh write-time P0 BLOCKER(exit 2;2026-11-21 WP-15b 由 WARN 升級,spec 檔頭 @spec-class-drift-allow 整檔豁免)只認「固定 / 寫死 / 硬寫 / hardcode」寫在 h-NN 前面的;' + CI_REPLAY + ';其他說法(例:h-14 寫死、不消費 token)由 AI 逐份判(audit-prompts.md「53.」)' },
  54: { tier: 'HOOK-ENFORCED', mechanism: 'check_story_invariants.sh R8 story_archetype_registry + packages/design-system/ds-canonical/references/story-baseline-registry.json' },
  55: { tier: 'PURE-JUDGMENT', mechanism: 'Token cross-namespace mapping integrity — dispatch agent DS-wide 全掃 semantic.css 12-hue mapping(L246-273)逐 hue 驗 →primitive step 正確;無 deterministic hook(2026-05-31 infra-audit 修假分類,原誤標 HOOK-ENFORCED 卻無 cite hook)' },
  56: { tier: 'HOOK-ENFORCED', mechanism: 'chrome_header_dispatcher.sh → lib/_app_shell_primary_header_consistency.sh BLOCKER(exit 2 傳播,2026-05-31 修 stdin parsing + dispatcher propagate;escape @app-shell-primary-header-allow)' },
  // Group Q* — Consumer enforcement / fork-context / packaging(57-88,2026-05-30 補滿 per codex Phase B P1:原 56/88 假完整 fix)
  57: { tier: 'HOOK-ENFORCED', mechanism: 'check_ds_anchor_preflight.sh write-time P0 BLOCKER(同 turn 沒先讀 DS canonical baseline 就改 production tsx → exit 2;2026-07-07 由 WARN 升級,escape GOVERNANCE_BYPASS_DS_ANCHOR=1 audit-logged;M29 anchor)+ stop_self_audit Stop hook backstop。2026-10-07 更正:本列原寫「write-time WARN(exit 0)」停在升級前' },
  58: { tier: 'DETERMINISTIC', mechanism: deterministicMechanism(58) + ';scripts/tests/test-fork-governance.mjs 驗兩道 consumer 端執行面的兩面:template 出貨的 SessionStart launcher governance/bin/inject_fork_governance_preamble.sh(已安裝套件或 fork manifest 缺 → GOVERNANCE-COMMON-INSTRUCTION-UNAVAILABLE + npm run setup:all;不改工作樹)與 consumer 已安裝的 hard gate fork/consumer/governance-check.mjs(committed launcher 缺 → GOV-ADAPTER-005;manifest 缺 → GOV-CORPUS-001;npm run governance:check 與 setup:all 經 scripts/setup-governance.mjs 呼叫)。這兩面只在夜間 governance-harnesses.yml 與每週 packaging-canary.yml 跑,PR 必過跑不到;template 的 consumer CI(audit.yml)也不跑這道 hard gate。2026-11-21 前掛 SessionStart hook check_plugin_fork_health.sh,已 retired:DS repo 內早退、fork 分類 DROP、plugin 在非 ds-author target 不跑 = 沒有任何部署情境會出聲' },
  59: { tier: 'HOOK-ENFORCED', mechanism: 'check_substantive_edit_approval_preflight.sh scope apps/** + node_modules/@qijenchen' },
  60: { tier: 'HOOK-ENFORCED', mechanism: 'check_propose_without_benchmark.sh UserPromptSubmit(M26)' },
  61: { tier: 'HOOK-ENFORCED', mechanism: 'check_item_list_gap.sh(原 M16,BLOCKER;只擋這次寫入新增的,PR CI 重播時磁碟上就是同一份、相減恆為 0,所以既有的 FileItem 清單由 AI 逐份判)+ check_datatable_invariants.sh r2(原 check_data_table_size_num_to_meta_width.sh;M23c,WARN exit 0;' + CI_REPLAY + ')' },
  62: { tier: 'PURE-JUDGMENT', mechanism: 'Fork Netlify onboarding canonical — dispatch 必 DS-wide enumerate netlify.toml / manager-head / setup-netlify / CLAUDE.md Access-control 段' },
  63: { tier: 'HOOK-ENFORCED', mechanism: 'inject_deploy_url_after_push.sh PostToolUse + scripts/deploy-url.mjs' },
  64: { tier: 'CI-ENFORCED', mechanism: 'standard five-step live observation:PR tree=squash-merge tree=tag tree + immutable release/BOM/npm provenance;no candidate freeze,external activation,offline attestor,or import ceremony' },
  65: { tier: 'HOOK-ENFORCED', mechanism: 'check_sidebar_avatar_canonical.sh r1_chrome_header_avatar PreToolUse multiline regex BLOCKER(原 check_chrome_header_avatar_canonical.sh,2026-11-18 prune merge;exit 2,2026-05-31 folded-hook-audit 升級;verified clean on canonical + env escape CLAUDE_BYPASS_CHROME_HEADER_AVATAR)' },
  66: { tier: 'CI-ENFORCED', mechanism: 'repository_dispatch mirror + exact template lockfile and Verify consumer required check(產品 canary workspace 只開升級 PR、合併由它決定,記成 consumerOwned);dim64/66 share one atomic live-observation digest' },
  67: { tier: 'HOOK-ENFORCED', mechanism: 'check_sidebar_avatar_canonical.sh r2_menu_button_wrap PreToolUse multiline regex BLOCKER(原 check_sidebar_menu_button_implicit_wrap.sh,2026-11-18 prune merge;exit 2,2026-05-31 folded-hook-audit 升級;verified clean on canonical + env escape CLAUDE_BYPASS_SIDEBAR_MENU_BUTTON_WRAP)' },
  68: { tier: 'PURE-JUDGMENT', mechanism: 'Stories-vs-spec drift systematic — dispatch 必 DS-wide 全 stories/anatomy/principles grep anti-spec pattern(@canonical-pattern / @anti-pattern marker)' },
  69: { tier: 'HOOK-ENFORCED', mechanism: 'check_consumer_app_invariants.sh r1_no_ds_catalog PostToolUse BLOCKER(原 check_consumer_no_ds_catalog.sh,2026-06-11 prune merge)' },
  70: { tier: 'HOOK-ENFORCED', mechanism: 'check_consumer_app_invariants.sh r2_story_baseline PostToolUse BLOCKER + ds-story-manifest.json(原 check_consumer_story_baseline.sh)' },
  71: { tier: 'HOOK-ENFORCED', mechanism: 'check_consumer_app_invariants.sh r3_ds_primitive_misuse BLOCKER(原 check_consumer_ds_primitive_misuse.sh)' },
  72: { tier: 'PURE-JUDGMENT', mechanism: 'DS API surface tightening per-component review— dispatch 必 DS-wide enumerate ALL component API surface' },
  73: { tier: 'HOOK-ENFORCED', mechanism: 'check_full_story_visual_interaction_sweep.sh(length === manifest.totalStories,sample = reject)' },
  74: { tier: 'HOOK-ENFORCED', mechanism: 'check_overlay_open_focus_escape_probe.sh BLOCKER' },
  75: { tier: 'DETERMINISTIC', mechanism: deterministicMechanism(75) + ';npm run test:setup-governance(scripts/tests/test-setup-governance.mjs)驗 setup:all 依 committed exact lock 安裝、驗簽、高風險 audit 後才跑已安裝的 hooks-off checker,缺 lock / 多一份 shrinkwrap / 設定注入一律在安裝前擋;版本漂移由 checker 的 GOV-VERSION / GOV-PACKAGE-LOCK / GOV-SUPPLY / GOV-DEPS 擋。這一面只在夜間 governance-harnesses.yml 跑,PR 必過跑不到。2026-11-21 前另有 check_plugin_fork_health.sh 的 r2(legacy Claude plugin marketplace 版本差異提示,自述 non-authoritative),已 retired:只在 Claude + plugin + fork 才會跑,而 plugin 在非 ds-author target 一律不跑' },
  76: { tier: 'HOOK-ENFORCED', mechanism: 'check_escape_marker_abuse.sh(≥3 distinct OR ≥5 total = 超過額度 [consumer]:2026-11-27 起超過時理由 ≥10 字且不重複才放行,否則 BLOCK + per-line justification gate 空理由 BLOCK [consumer+DS] + -allow / -ok / -skip 三種字尾,2026-05-31 / 2026-11-27)' },
  77: { tier: 'DETERMINISTIC', mechanism: deterministicMechanism(77) },
  78: { tier: 'HOOK-ENFORCED', mechanism: 'check_audit_post_report_validator.sh(目前沒有可驗證的審查路線:宣稱做過審查一律擋;沒要求就明記,做不到標 REVIEW-BLOCKED)' },
  79: { tier: 'HOOK-ENFORCED', mechanism: 'check_tailwind_wildcard_in_docs.sh P0 BLOCKER' },
  80: { tier: 'HOOK-ENFORCED', mechanism: 'check_storybook_addon_packaging.sh r1_addon_subdir_ship P0 BLOCKER(原 check_addon_subdir_ship.sh,2026-06-11 prune merge)' },
  81: { tier: 'HOOK-ENFORCED', mechanism: 'check_storybook_addon_packaging.sh r2_preset_cjs P0 BLOCKER(原 check_storybook_addon_preset_cjs.sh)' },
  82: { tier: 'HOOK-ENFORCED', mechanism: 'check_consumer_app_invariants.sh r4_app_story_title P0 BLOCKER(原 check_consumer_app_story_title.sh)' },
  83: { tier: 'DETERMINISTIC', mechanism: deterministicMechanism(83) },
  84: { tier: 'DETERMINISTIC', mechanism: deterministicMechanism(84) },
  85: { tier: 'DETERMINISTIC', mechanism: deterministicMechanism(85) },
  86: { tier: 'DETERMINISTIC', mechanism: deterministicMechanism(86) },
  87: { tier: 'DETERMINISTIC', mechanism: deterministicMechanism(87) },
  88: { tier: 'DETERMINISTIC', mechanism: deterministicMechanism(88) },
  89: { tier: 'HOOK-ENFORCED', mechanism: 'check_tabs_content_chrome_body_double_gap.sh(write-time P0:Check 1 tabs double-gap + Check 2 overlay-body fixed macro gap)+ audit-time DS-wide sweep per SKILL dim row' },
  90: { tier: 'PURE-JUDGMENT', mechanism: 'LLM layout-space macro 合規 DS-wide 全掃(NO-SAMPLE;regex 分不出 macro/micro);判準 = layoutSpace.spec.md「該用 token vs 刻意固定」邊界段;每 finding 對抗二次驗證(2026-07-01 錨:35 raw → 8 confirmed)' },
  91: { tier: 'DETERMINISTIC', mechanism: deterministicMechanism(91) },
}

// 只收「registrations.json 的 outputMode 推不出來」的 HOOK-ENFORCED 維度:cited hook 是
// governance-context-or-block / governance-decision,擋或不擋由那條規則自己決定。每列寫明規則出處,
// 2026-10-07 逐條讀 hook 原始碼確認。outputMode 推得出來的維度**不准**列在這裡(兩份 SSOT 會漂移)。
//   block          — 該規則的違規一律 exit 2
//   warn           — 該規則只回 governance context / P1 提醒,不擋
//   block-and-warn — 同一條規則裡 [P0] 類擋、[P1] / warn 類只提醒
const HOOK_RULE_ENFORCEMENT = {
  1: { enforcement: 'block-and-warn', rule: 'post_edit_dispatcher.sh → lib/_story_compile_drift.sh:這次編輯的元件 compile-stories --all --check 有 drift → exit 2(別的元件的 drift 只列 context)' },
  4: { enforcement: 'block', rule: 'check_opacity_token_usage.sh 硬違規 → exit 2;micro-gap / fraction soft note 不屬本維度' },
  18: { enforcement: 'block-and-warn', rule: 'check_opacity_token_usage.sh 命中 shadcn 別名 → exit 2;post_edit_dispatcher.sh → lib/_token_hygiene.sh Check 1:這次新增的行有 shadcn alias → exit 2;既有行只列 governanceContext' },
  29: { enforcement: 'block-and-warn', rule: 'check_story_invariants.sh R3 category:[P0] trait 缺口 record_worst 2;其餘只印 R3 trait warn' },
  30: { enforcement: 'block-and-warn', rule: 'check_canonical_propagation.sh E.1:[P0] 新檔擋;[P1] 既有檔只提醒' },
  31: { enforcement: 'block-and-warn', rule: 'post_edit_dispatcher.sh → lib/_overlay_handcraft.sh Check 1 / 2.5 / 6:這次新增的行 → exit 2;既有行只列 governanceContext' },
  34: { enforcement: 'block', rule: 'check_field_family_invariants.sh A.4 disabled placeholder color(P0,record_worst 2;2026-11-21 WP-15b 由 P1 context 升級)' },
  35: { enforcement: 'block', rule: 'check_pattern_invariants.sh C.1 overlay scroll chain(P0,record_worst 2;2026-11-21 WP-15b 由 P1 WARN 升級)' },
  37: { enforcement: 'block', rule: 'check_field_family_invariants.sh A.3 Field state ring SSOT(P0,record_worst 2)' },
  39: { enforcement: 'block', rule: 'check_pattern_invariants.sh C.4 row slot handcraft(P0,record_worst 2)' },
  47: { enforcement: 'block-and-warn', rule: 'check_opacity_token_usage.sh 命中 registry block 清單 → exit 2;post_edit_dispatcher.sh → lib/_token_hygiene.sh Check 1 / 3 / 4(registry 管的 shadcn alias、Tailwind 預設陰影、原料色名):這次新增的行 → exit 2;既有行只列 governanceContext' },
  54: { enforcement: 'block', rule: 'check_story_invariants.sh R8:registry antiPattern 命中 → record_worst 2(2026-12-20 BL-760 起 registry 只收 severity block,沒有只出聲的路徑)' },
  53: { enforcement: 'block', rule: 'check_spec_class_drift.sh:命中且 spec 檔頭沒有 @spec-class-drift-allow → exit 2;沒有只提醒的路徑(2026-11-21 WP-15b 升級,outputMode governance-context-or-block)' },
  57: { enforcement: 'block', rule: 'check_ds_anchor_preflight.sh M29 anchor:同 turn 未讀 DS canonical baseline → exit 2' },
  61: { enforcement: 'block-and-warn', rule: 'check_item_list_gap.sh(blocking):FileItem 清單外層這次寫入新增的 gap / 外框違規 → exit 2;check_datatable_invariants.sh r2(M23c,governance-context)只提醒' },
  78: { enforcement: 'block', rule: 'check_audit_post_report_validator.sh Validator R / L:宣稱做過獨立審查、有拍板題或 deep final report 卻沒寫審查狀態、文字豁免沒綁這一輪的 run → CRITICAL_FAIL → exit 2' },
}
const ENFORCEMENT_VALUES = ['block', 'warn', 'block-and-warn']
// registrations outputMode → 這支 hook 在 adapter 契約下「能做到的」(interpretProviderHookChildResult:
// blocking 的成功必須靜默、governance-context 回 exit 2 是契約違反)。
const OUTPUT_MODE_CEILING = {
  blocking: ['block'],
  'governance-context': ['warn'],
  diagnostic: ['warn'],
  'governance-context-or-block': ENFORCEMENT_VALUES,
  'governance-decision': ENFORCEMENT_VALUES,
}

// expected dim count = canonical audit skill; missing/duplicate/interior-gap rows fail closed。
// 2026-05-30 codex Phase B P1 fix:禁寫死 56(原假完整,只覆蓋 56/88)。讀真值 88;
// 新增 dim 若未補 COVERAGE entry → gap → --check fail-closed(exit 1),強制分類。
// SSOT 優先序:audit-dims-dispatch.json `.total`(dispatch-audit-dims.mjs 從 SKILL.md parse 的權威 dim 數)
// → fallback COVERAGE map size。讀 dispatch total 才能 catch「SKILL 加新 dim 但 COVERAGE 沒補」→ gap → fail-closed。
let expected
try {
  const canonicalAuditSkill = fs.readFileSync(path.join(ROOT, 'packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md'), 'utf8')
  const dimensions = [...canonicalAuditSkill.matchAll(/^\|\s*(\d+)\s*\|\s*\*\*/gm)].map((match) => Number(match[1]))
  if (dimensions.length === 0) throw new Error('no canonical dimension rows were parsed')
  expected = dimensions.at(-1)
  const exactDimensions = Array.from({ length: expected }, (_, index) => index + 1)
  if (JSON.stringify(dimensions) !== JSON.stringify(exactDimensions)) {
    throw new Error(`canonical dimension IDs must be exactly 1..${expected} once each in order`)
  }
  const coverageDimensions = Object.keys(COVERAGE).map(Number)
  if (JSON.stringify(coverageDimensions) !== JSON.stringify(exactDimensions)) {
    throw new Error(`coverage classification IDs must exactly match canonical dimensions 1..${expected}`)
  }
  for (const dim of exactDimensions) validateAuditCoverageEntry(COVERAGE[dim], { dim })
  const textProblems = auditCoverageTextProblems({
    matrixSource: fs.readFileSync(import.meta.filename, 'utf8'),
    rubric: fs.readFileSync(path.join(ROOT, 'packages/design-system/ds-canonical/skills/design-system-audit/references/audit-prompts.md'), 'utf8'),
    coverage: COVERAGE,
  })
  if (textProblems.length) throw new Error(textProblems.join('; '))
} catch (error) {
  console.error(`❌ canonical audit dimension inventory invalid:${error.message}`)
  process.exit(1)
}

try {
  const planPath = path.join(ROOT, 'scripts/data/deep-audit-deterministic-plan.json')
  const planInfo = fs.lstatSync(planPath)
  if (!planInfo.isFile() || planInfo.isSymbolicLink() || planInfo.nlink !== 1) {
    throw new Error('deterministic plan must be one single-link regular non-symlink file')
  }
  const planState = loadDeterministicDeepAuditPlan({ repoRoot: ROOT, planPath })
  const classifiedDimensions = Object.entries(COVERAGE)
    .filter(([, entry]) => entry.tier === 'DETERMINISTIC')
    .map(([dim]) => Number(dim))
    .sort((left, right) => left - right)
  const plannedDimensions = [...planState.dimensionByNumber.keys()].sort((left, right) => left - right)
  if (JSON.stringify(classifiedDimensions) !== JSON.stringify(plannedDimensions)) {
    throw new Error(`deterministic matrix/plan dimensions differ:matrix=${classifiedDimensions.join(',')} plan=${plannedDimensions.join(',')}`)
  }
} catch (error) {
  console.error(`❌ deterministic audit plan invalid:${error.message}`)
  process.exit(1)
}
const counts = { DETERMINISTIC: 0, 'HOOK-ENFORCED': 0, 'PURE-JUDGMENT': 0, UNKNOWN: 0, 'CI-ENFORCED': 0 }
const gaps = []

for (let i = 1; i <= expected; i++) {
  const entry = COVERAGE[i]
  if (!entry) { counts.UNKNOWN++; gaps.push({ dim: i, reason: 'no classification entry' }); continue }
  counts[entry.tier] = (counts[entry.tier] || 0) + 1
  // Optional gap flag: PURE-JUDGMENT 必 含 'DS-wide' + 'sample' anti-keyword in mechanism
  if (entry.tier === 'PURE-JUDGMENT' && !/DS-wide/i.test(entry.mechanism)) {
    gaps.push({ dim: i, reason: 'PURE-JUDGMENT mechanism missing explicit DS-wide directive' })
  }
}

// M4 vaporware lint(2026-05-30 per laziness-hunt P1):cited script/hook 必存在 disk。堵「(planned) 未實作 hook」
// + folded-drift(SKILL/matrix 引用 standalone hook 已 fold 進 lib 卻沒更新)。標 DETERMINISTIC/HOOK 卻指向不
// 存在的東西 = 紙上保證(綠燈 ≠ 真有兜底)。
// retired hook 不 fire = 不該支撐 HOOK-ENFORCED claim。Active owner 必須是 canonical hook/lib 的
// 真實檔案；其他 active source 裡只出現 basename/comment 不算。`原 <name>` 只作明確 historical label。
const canonicalHooks = path.join(ROOT, 'packages/design-system/ds-canonical/hooks')
let registeredHooks
// hook 名 → 它被登記的每一處 { event, outputMode }(同一支 hook 可能同時掛 Pre 與 Post)。
const hookRegistrations = new Map()
try {
  const registrationsPath = path.join(canonicalHooks, 'registrations.json')
  const info = fs.lstatSync(registrationsPath)
  if (!info.isFile() || info.isSymbolicLink() || info.nlink !== 1) throw new Error('registrations must be a single-link regular file')
  const registrations = JSON.parse(fs.readFileSync(registrationsPath, 'utf8'))
  if (!registrations?.hooks || typeof registrations.hooks !== 'object' || Array.isArray(registrations.hooks)) throw new Error('registrations hooks map is missing')
  registeredHooks = new Set()
  for (const [event, groups] of Object.entries(registrations.hooks)) {
    if (!Array.isArray(groups)) throw new Error('registration event groups must be arrays')
    for (const group of groups) {
      if (!Array.isArray(group?.hooks)) throw new Error('registration group hooks must be arrays')
      for (const descriptor of group.hooks) {
        if (descriptor?.kind !== 'hook' || typeof descriptor.hook !== 'string' || !/^[A-Za-z0-9_][A-Za-z0-9_.-]*$/.test(descriptor.hook)) {
          throw new Error('registration descriptor is not one closed hook filename')
        }
        registeredHooks.add(descriptor.hook)
        if (!hookRegistrations.has(descriptor.hook)) hookRegistrations.set(descriptor.hook, [])
        hookRegistrations.get(descriptor.hook).push({ event, outputMode: descriptor.outputMode })
      }
    }
  }
  if (registeredHooks.size === 0) throw new Error('registration hook set is empty')
} catch (error) {
  console.error(`❌ canonical hook registrations invalid:${error.message}`)
  process.exit(1)
}

const safeHookFile = (relativePath) => {
  const absolute = path.join(canonicalHooks, relativePath)
  try {
    const info = fs.lstatSync(absolute)
    return info.isFile() && !info.isSymbolicLink() && info.nlink === 1
  } catch { return false }
}
const registeredRootHookExists = (name) => registeredHooks.has(name) && safeHookFile(name)
const dispatcherBindsHelper = (dispatcher, helper) => {
  if (!registeredRootHookExists(dispatcher) || !safeHookFile(`lib/${helper}`)) return false
  const executableLines = fs.readFileSync(path.join(canonicalHooks, dispatcher), 'utf8')
    .split('\n')
    .filter(line => !/^\s*#/.test(line))
  const helperReference = executableLines.some(line => line.includes(`/${helper}`) && (
    /\brun_helper\b/.test(line)
      || /\bbash\b/.test(line)
      || /\bsource\b/.test(line)
      || /^\s*["']?\$LIB_DIR\//.test(line)
  ))
  const genericInvocation = executableLines.some(line => /\bbash\s+["']?\$helper["']?/.test(line))
  return helperReference && (genericInvocation || executableLines.some(line => line.includes(`/${helper}`) && /\b(?:run_helper|bash|source)\b/.test(line)))
}
const vaporware = []
const dimActiveRootHooks = new Map()
for (const [dim, entry] of Object.entries(COVERAGE)) {
  if (/\(planned\)|（planned）/i.test(entry.mechanism)) { vaporware.push({ dim, reason: `「(planned)」未實作: ${entry.mechanism.slice(0, 48)}` }); continue }
  for (const m of entry.mechanism.matchAll(/scripts\/((?:[\w-]+\/)*[\w-]+\.mjs)/g)) {
    if (!fs.existsSync(path.join(ROOT, 'scripts', m[1]))) vaporware.push({ dim, reason: `cited script 不存在: scripts/${m[1]}` })
  }
  // hook 存在性 / 紙上-hook check 只對宣稱 hook 兜底的 tier(HOOK-ENFORCED);PURE-JUDGMENT 的 mechanism
  // 可在說明文字提「原 check_X retired」= 非 enforcement claim,不該被當 vaporware(2026-05-31 修 dim22 reclassify 後誤抓)。
  if (entry.tier === 'HOOK-ENFORCED') {
    const citedHooks = [...entry.mechanism.matchAll(/\b([A-Za-z0-9_][A-Za-z0-9_-]*\.sh)\b/g)]
    const activeCitedHooks = citedHooks.filter((match) => {
      const prefix = entry.mechanism.slice(Math.max(0, match.index - 12), match.index)
      return !/(?:原(?:寫|從|名)?|retired)\s*$/i.test(prefix)
    })
    const rootHooks = []
    const helpers = []
    for (const match of activeCitedHooks) {
      const prefix = entry.mechanism.slice(Math.max(0, match.index - 5), match.index)
      if (match[1].startsWith('_') || /lib\/$/.test(prefix)) helpers.push(match[1])
      else rootHooks.push(match[1])
    }
    for (const hook of [...new Set(rootHooks)]) {
      if (!registeredRootHookExists(hook)) vaporware.push({ dim, reason: `cited active hook is not a registered single-link canonical owner: ${hook}` })
    }
    dimActiveRootHooks.set(Number(dim), [...new Set(rootHooks)].filter(registeredRootHookExists))
    const dispatchers = [...new Set(rootHooks.filter(hook => /dispatcher\.sh$/.test(hook)))]
    for (const helper of [...new Set(helpers)]) {
      if (!dispatchers.some(dispatcher => dispatcherBindsHelper(dispatcher, helper))) {
        vaporware.push({ dim, reason: `cited lib helper is not sourced/executed by a cited registered dispatcher: ${helper}` })
      }
    }
    if (activeCitedHooks.length === 0) {
      vaporware.push({ dim, reason: `HOOK-ENFORCED 卻未 cite 任何 hook 檔名(紙上 hook): ${entry.mechanism.slice(0, 50)}` })
    }
  }
}

// 擋 / 只提醒:由 registrations 推導,推不出來的才讀 HOOK_RULE_ENFORCEMENT(見檔頭與該常數的說明)。
const enforcementDrift = []
const enforcementCounts = { block: 0, 'block-and-warn': 0, warn: 0, prevents_landing: 0 }
for (const key of Object.keys(HOOK_RULE_ENFORCEMENT)) {
  if (COVERAGE[key]?.tier !== 'HOOK-ENFORCED') enforcementDrift.push({ dim: key, reason: 'HOOK_RULE_ENFORCEMENT 只能列 HOOK-ENFORCED 維度' })
}
for (const [dimText, entry] of Object.entries(COVERAGE)) {
  if (entry.tier !== 'HOOK-ENFORCED') continue
  const dim = Number(dimText)
  const hooks = dimActiveRootHooks.get(dim) || []
  const registrationsForDim = hooks.flatMap((hook) => (hookRegistrations.get(hook) || []).map((item) => ({ hook, ...item })))
  if (registrationsForDim.length === 0) continue // 已由 vaporware 報出「沒有已登記的 hook」
  const ceiling = new Set()
  for (const item of registrationsForDim) {
    const allowed = OUTPUT_MODE_CEILING[item.outputMode]
    if (!allowed) {
      enforcementDrift.push({ dim, reason: `未知 outputMode:${item.hook}=${item.outputMode}` })
      continue
    }
    for (const value of allowed) ceiling.add(value)
  }
  // 一維引了兩支 hook、一支只會擋(blocking)一支只會提醒(governance-context)→ 這一維做得到的就是「一部分擋、一部分提醒」
  //(2026-11-22 dim 61:check_item_list_gap.sh 升為擋、check_datatable_invariants.sh 仍只提醒)。
  if (ceiling.has('block') && ceiling.has('warn')) ceiling.add('block-and-warn')
  const ruleEntry = HOOK_RULE_ENFORCEMENT[dim]
  let enforcement
  let source
  if (ceiling.size === 1) {
    enforcement = [...ceiling][0]
    source = 'registrations.outputMode'
    if (ruleEntry) enforcementDrift.push({ dim, reason: `outputMode 已決定 ${enforcement},HOOK_RULE_ENFORCEMENT 不得再列(第二份 SSOT)` })
  } else {
    if (!ruleEntry) {
      enforcementDrift.push({ dim, reason: `cited hook 依規則可擋可不擋(${registrationsForDim.map((item) => `${item.hook}=${item.outputMode}`).join(', ')}),HOOK_RULE_ENFORCEMENT 缺這一維的規則出處` })
      continue
    }
    if (!ENFORCEMENT_VALUES.includes(ruleEntry.enforcement) || typeof ruleEntry.rule !== 'string' || !ruleEntry.rule.trim()) {
      enforcementDrift.push({ dim, reason: 'HOOK_RULE_ENFORCEMENT 列必須是 { enforcement: block|warn|block-and-warn, rule: <出處> }' })
      continue
    }
    if (!ceiling.has(ruleEntry.enforcement)) {
      enforcementDrift.push({ dim, reason: `宣稱 ${ruleEntry.enforcement} 超出 cited hook outputMode 能做到的範圍(${[...ceiling].join('/')})` })
      continue
    }
    enforcement = ruleEntry.enforcement
    source = `rule:${ruleEntry.rule}`
  }
  const hookEvents = [...new Set(registrationsForDim.map((item) => item.event))].sort()
  // 寫入前就擋 = 整條規則都擋 + 至少一支能擋的 cited hook 掛在 PreToolUse。
  const preventsLanding = enforcement === 'block' && registrationsForDim.some((item) =>
    item.event === 'PreToolUse' && OUTPUT_MODE_CEILING[item.outputMode]?.includes('block'))
  entry.enforcement = enforcement
  entry.enforcement_source = source
  entry.hook_events = hookEvents
  entry.prevents_landing = preventsLanding
  enforcementCounts[enforcement] += 1
  if (preventsLanding) enforcementCounts.prevents_landing += 1
}

const report = {
  schemaVersion: 1,
  expected_dims: expected,
  classified: expected - counts.UNKNOWN,
  tier_counts: counts,
  hook_enforcement_counts: enforcementCounts,
  gaps,
  coverage_by_dim: COVERAGE,
}

// PNG P3.1(2026-07-16):穩定 rule-ID + Critical 初始指派(id 永不重用;critical 初始 = 有機械強制者
//   〔DETERMINISTIC/HOOK-ENFORCED〕,PURE-JUDGMENT 初始 non-critical — 後續逐 dim 細化只升不降)。
for (const [n, d] of Object.entries(COVERAGE)) {
  d.id = 'DS-DIM-' + String(n).padStart(3, '0')
  // 第 13 項改正取證方式後仍是關鍵項目，檢閱器畫面不能由章節掃描代判。
  if (d.critical === undefined) d.critical = d.tier !== 'PURE-JUDGMENT' || Number(n) === 13
}

const OUTPUT_DIR = path.join(ROOT, 'generated/governance')
const coverageOut = path.join(OUTPUT_DIR, 'audit-coverage-matrix.json')
const expectedOutput = `${JSON.stringify(report, null, 2)}\n`
let outputDrift = null
if (CHECK) {
  if (!fs.existsSync(coverageOut)) outputDrift = 'missing deterministic coverage artifact'
  else if (fs.readFileSync(coverageOut, 'utf8') !== expectedOutput) outputDrift = 'deterministic coverage artifact differs from canonical inputs'
} else {
  if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true })
  fs.writeFileSync(coverageOut, expectedOutput)
}

console.log('═════════════════════════════════════════════════════')
console.log(`▶ Audit Coverage Matrix(${expected} dims anti-sample tiers)`)
console.log(`   DETERMINISTIC(deterministic script chain): ${counts.DETERMINISTIC}`)
console.log(`   HOOK-ENFORCED(write-time hook,Pre 或 Post): ${counts['HOOK-ENFORCED']}`)
console.log(`   PURE-JUDGMENT(AI but DS-wide全 file enumerated): ${counts['PURE-JUDGMENT']}`)
console.log(`   CI-ENFORCED(protected external readback): ${counts['CI-ENFORCED']}`)
console.log(`   UNKNOWN: ${counts.UNKNOWN}`)
console.log(`   HOOK-ENFORCED 擋 / 只提醒:block ${enforcementCounts.block} · block-and-warn ${enforcementCounts['block-and-warn']} · warn ${enforcementCounts.warn}(寫入前就擋 ${enforcementCounts.prevents_landing})`)
console.log('═════════════════════════════════════════════════════')

if (gaps.length) {
  console.error('\n⚠️  Coverage gaps:')
  for (const g of gaps) console.error(`   Dim ${g.dim}: ${g.reason}`)
}
if (vaporware.length) {
  console.error('\n🚨 VAPORWARE(cited script/hook 不存在 — 紙上保證,綠燈≠真兜底):')
  for (const v of vaporware) console.error(`   Dim ${v.dim}: ${v.reason}`)
}
if (enforcementDrift.length) {
  console.error('\n🚨 HOOK ENFORCEMENT(擋 / 只提醒)無法成立:')
  for (const item of enforcementDrift) console.error(`   Dim ${item.dim}: ${item.reason}`)
}
if (outputDrift) console.error(`\n🚨 COVERAGE ARTIFACT DRIFT: ${outputDrift}`)
if (CHECK && (gaps.length || vaporware.length || enforcementDrift.length || outputDrift)) process.exit(1)
console.log(`\n✅ All ${expected} dims classified + cited mechanisms resolve on disk`)
process.exit(0)
