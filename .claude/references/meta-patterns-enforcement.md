# meta-patterns 機械面:各條由哪支 hook / 閘擋

`rules/meta-patterns.md` 每次對話都載入;本檔收它「句中寫明由哪支 hook / 閘機械擋」的實作細節句,逐字搬來(BL-494 甲,2026-12-14),原處各留一句「機械面 → meta-patterns-enforcement.md「M<編號>」」。**條文的要求只住 meta-patterns.md**,本檔只寫擋法;用到才讀(hook 擋下時的訊息自帶豁免寫法)。

- **收**:句中寫明由哪支 hook / 閘擋,而且那支擋得住該句說的事。
- **不收**(留在 meta-patterns.md):指名 9 支動作守門 hook(`failure-class-registry.json` 的 `hookActionGuards`)的句子;只提醒、不擋的機制;說明機械面**不足**、要 AI 自己做的句子;門檻值住在哪的指向。
- 宣告實作某一列的 hook / 閘在檔頭寫 `@implements packages/design-system/ds-canonical/references/meta-patterns-enforcement.md#M<編號>`,改這裡的字它們會一起紅(`scripts/lib/implements-trace.mjs`)。

| # | 機械面(逐字搬自 meta-patterns.md 同編號那一列;同列多句依序標 ①②;M22 的 `hooks/lib/` 短路徑補成完整路徑,懸空引用閘才查得到) |
|---|---|
| **M3** | 機械 = `scripts/gates/browser/overlay-density-follows-trigger-invariant.mjs` |
| **M7** | 機械面 = `scripts/gates/static/gate-reachability-invariant.mjs` |
| **M18** | ① Hook `check_propose_discipline.sh` r3 在 Stop 端擋 Q0(scope 僅本輪寫進 planning/report/handoff 開頭目錄的 md 的 cite-presence;chat reply propose 靠 discipline)。② Hook:folded 入 `check_naming_and_abstraction.sh` D.1(P0 BLOCK,2026-05-08 cluster D consolidation;escape @separate-component-rationale)。 |
| **M22** | Hook `check_benchmark_citation.sh` 機械強制(P0 BLOCKER exit 2;只看這次寫入的字),全樹由 `scripts/gates/static/benchmark-citation-invariant.mjs`(CI 必跑)檢查,兩邊讀同一支判定 `packages/design-system/ds-canonical/hooks/lib/benchmark-citation.mjs`,**逐家比對**:段裡每個被提到的名稱都要有自己的來源(2026-11-16)。 |
| **M23** | ① 機械=`scripts/gates/static/agent-panel-fixed-anatomy-invariant.mjs`(必填 + 無閘兩層);規格沒列成固定元素的(提示條、教學氣泡、名片的按鈕)不在 (f) 裡,照「有傳才畫」【AI 推導 2026-12-23】 ② Registry SSOT `packages/design-system/ds-canonical/references/story-baseline-registry.json` + canonical hook `packages/design-system/ds-canonical/hooks/check_story_invariants.sh` R8 **+ R9 hand_craft_overlay_header(零誤判 px-loose+border-divider 簽名,BLOCKER)**。 |
| **M24** | Hook `check_field_family_invariants.sh` A.4(原 check_disabled_placeholder_color folded,2026-11-21 起 P0 擋)。 |
| **M25** | Hook `check_pattern_invariants.sh` C.1(原 check_overlay_panel_scroll_chain folded,2026-11-21 起 P0 擋)。 |
| **M29** | Hook `check_ds_anchor_preflight.sh` P0 BLOCKER(exit 2,2026-07-07 升級;bypass `GOVERNANCE_BYPASS_DS_ANCHOR=1` 會寫稽核紀錄 `governance-bypass.jsonl`,功能狀態、不需遙測)。 |
| **M30** | Hook `check_wrapper_primitive_schema_drift.sh` 機械強制(P0 BLOCKER):grep `export interface .*Option \{` cross components/,同名 ≥ 2 處且未 `extends` primitive → BLOCK。 |
| **M32** | Hook `post_edit_contract_dispatcher.sh`(lib `_pixel_quantified_audit.sh`)在編輯 `scripts/gates/browser/visual-audit*.mjs` 時擋(scans `getAttribute(` without paired `getBoundingClientRect(`;檔首 `// @pixel-quantified-allow: <理由>` 豁免)。 |
