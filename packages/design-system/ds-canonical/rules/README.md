---
paths:
  - "packages/design-system/ds-canonical/rules/**"
---

# Canonical rules charter

## 大多是 path-scoped 規則;meta-patterns.md 與 work-process.md 每次載入。

每條 rule 一個 `.md` file,內含:
- frontmatter `paths:` glob(`**/*.spec.md` / `**/*.tsx` 等)— provider materializer 可投影成原生 path-scoped discovery view
- body — 該 file family 的設計 / 撰寫 / 命名 / 紀律規則

**Authority 邊界**:本目錄是唯一可編輯 owner；`.claude/rules/**` 等 provider discovery home 是可重建 adapter view。支援 path-scoped rules 的 provider 只在編對應 file 時載入；其他 provider 由 canonical bootstrap/skill 主動讀取。

## 當前居民

有哪幾份、各管什麼 → `AGENTS.md`「Rule Index」;何時自動載入 = 各檔 frontmatter 的 `paths`(沒有 `paths` = 每次載入)。這裡不另列一份。

## 跟 provider bootstrap 分工

| | Canonical/provider bootstrap | Canonical rules |
|---|---|---|
| 載入時機 | 每 session start 載入(行數上限見 `packages/design-system/ds-canonical/hooks/lib/_size_budget.sh` 上限表 + `packages/design-system/ds-canonical/hooks/session_start_governance_check.sh` Check 1;本檔不硬寫數值)| 支援 path scope 的 adapter 於編對應 file 時載入；其他 provider 按 index 讀取(字數上限見同一張上限表;`packages/design-system/ds-canonical/hooks/check_file_size_budget.sh` 寫入當下判:超過過渡上限而且變長就擋,其餘提醒)|
| 內容 | 6 mindset + 治理 / 稽核 / SSOT canonical / 任務導航 / fundamental rules | 該 file family 細節規則(spec 撰寫 / UI 開發 / story / self-verify)|

## 改了每次載入的規則之後

(DS repo 專用)改到意思(不是錯字或換位置)的那一版,最後候選推送前跑一次固定題庫,只記漏抓數、不擋:`governance/benchmarks/README.md`「AI 稽核的固定題庫」。每次載入的 = 上面標題那兩份,加 `AGENTS.md`、`CLAUDE.md`。

## 新增 rule 流程

1. **過 3 題**(per AGENTS.md `# 治理 canonical`)— 既有 rule cover?Rule-of-3?7 天後還 fire 嗎?
2. **檔名**:`<topic>.md`(kebab-case),內含 frontmatter
3. **paths frontmatter**:glob 該 rule 該 load 的 path
4. **加進 `AGENTS.md`「Rule Index」**(唯一的清單)
