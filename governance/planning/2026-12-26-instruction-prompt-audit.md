<!-- Authority/status: governance/planning/registry.json -->
# 規則寫法稽核(2026-12-26,BL-1383)

> 範圍:`AGENTS.md`、`CLAUDE.md`、`packages/design-system/ds-canonical/rules/` 正本、25 份 `SKILL.md`(描述逐份讀,內文查指標與體積)。底 `91b1db69c`。
> 判準:Claude Code 內建的 `/doctor prompt-audit`(同一套稽核說明;過時路徑、過時指令、互相矛盾排最前面),加下面的官方頁。
> 這份是靜態檢查,沒有拿同一件任務比改前改後;要不要退場任何一類規則,仍照 BL-1043 的同任務對照決定。

## 官方現在怎麼寫(2026-12-26 讀)

| 建議 | 出處 |
|---|---|
| 指示檔要具體、簡潔、不互相矛盾,目標 200 行內;`@` 匯入不省 context;從程式看得出來的不寫,留陷阱與理由 | <https://code.claude.com/docs/en/memory>、<https://code.claude.com/docs/en/best-practices> |
| 沒有例外的規則放 hook,不靠加重語氣 | <https://code.claude.com/docs/en/best-practices> |
| `.claude/rules/` 只讀 `paths` 一個欄位,沒寫就每次載入 | <https://code.claude.com/docs/en/memory> |
| 技能:`SKILL.md` 500 行內;清單裡的描述截到 1,536 字元、總量約 context 的 1%,超過先掉最少用的;對話壓縮後每支只留前 5,000 token | <https://code.claude.com/docs/en/skills> |
| 技能描述 1,024 字元內、第三人稱、不含 XML 標籤;超過 100 行的參考檔放目錄 | <https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices> |
| `AGENTS.md` 由根往下合併,合計到 32 KiB 就不再加檔 | <https://developers.openai.com/codex/guides/agents-md> |

## 上一次(2026-09-25)留下什麼

`2026-09-25-interaction-and-hover-remediation.md` G2 / C10 / N14:276 條(高信心 62 條),逐條清單與建議修改檔已遺失,記得到處理結果的只有 4 條。這次重讀正本,不靠舊清單:

- `CLAUDE.md` 發版段漏寫同意關卡 → 現在整段指回 `AGENTS.md`,沒有第二份流程。
- `tsc -b` 當型別證明 → 規則與技能裡提到它的 10 處,現在都寫它不算型別證明。
- 沙箱指引與 M36 打架 → M36 已寫明以哪一條為準。
- `check-agents-bootstrap.mjs` 沒人呼叫 → CI 在跑。

## 逐條判定

| # | 對象 | 查到什麼 | 判定與理由 |
|---|---|---|---|
| 1 | 引用的檔、指令、旗標、段名 | 檔案、`npm run`、腳本旗標、232 處「檔 + 段名」比對,失效 0 處 | 不處理:沒有壞的 |
| 2 | `CLAUDE.md` 的機制說法(`paths`、匯入、`MEMORY.md`、commands、hook 事件) | 逐句對官方頁與 `.claude/settings.json`,都還成立 | 不處理:現況正確 |
| 3 | `CLAUDE.md`「Hooks」裡退役鏡像的註記 | 沿革,不影響現在怎麼做,每次開場都載入 | **處理**:拿掉;兩份 README 仍留著這段沿革 |
| 4 | `meta-patterns.md` M7 / M8 / M20 / M22 / M32 的「哪天併進來」註記 5 處 | 同上;併入經過另記在 `meta-pattern-history.md` 與 `historical-bugs.md` | **處理**:只拿掉註記,規則句一字不動 |
| 5 | 規則裡其他日期、「user 拍板」與「AI 推導」標記 | 官方建議不寫沿革 | 不處理:M36(a) 要靠它分清誰決定的 |
| 6 | 重字(數「必、禁、強制、鐵律、不得、❌」六種:`meta-patterns.md` 109 處、`AGENTS.md` 46 處) | 官方原文「piling on emphasis mostly makes Claude over-apply the rule」(<https://code.claude.com/docs/en/best-practices> 的對照表,加 IMPORTANT 或全大寫那一列) | 不處理:多半寫明對象與理由,也有出自使用者原話的;要減照 BL-1043 先對照 |
| 7 | `AGENTS.md` 32 KiB「超過會靜默截斷」 | 官方頁兩種說法都有(不再加檔 / 截斷) | 不處理:要做的事一樣 |
| 8 | 開場固定載入 | 改前 71,500、改後 71,330(上限 71,505 bytes) | **處理**:只減不加,上限不動;還是接近滿,之後要加規則得先減 |
| 9 | 25 份技能描述 | 最長 771 字元,都沒有 XML 標籤;合計約 7,900 字元 | 不處理:單份都在上限內。總量有沒有超過清單預算,要在實際 session 用 `/doctor` 看,這次沒量 |
| 10 | `prototype` 描述的大寫 DO NOT 與例句清單 | 觸發用字可以重,官方稽核把它列在保留清單 | 不處理:它擋的是閒聊時誤觸發 |
| 11 | `standard-release` 等會動到外部的技能 | 官方建議這類技能設成不能自動叫用 | 不處理:開 PR 前規定要先讀它;合併發布另有同意收據擋 |
| 12 | 「想清楚一步一步來」、草稿標籤、寫死的模型名稱、固定要派代理 | 搜尋 0 筆 | 不處理:沒有 |

## 只列出、這次不動的(會改做法或要搬大段)

1. `design-system-audit/SKILL.md` 71 KB。估計流程段從第 15,800 個 token 才開始,對話壓縮後只留前 5,000,流程會整段不見。建議維度表搬進 `references/`,流程放前面。`propose-options`、`knowledge-prune`、`consumer-feedback-triage` 估計也超過 5,000。
2. M20 前半「每回合自動打分數」:照官方說法屬於沒指名檢查什麼的自我複查,列為 BL-1043 對照的候選。後半(不拿額度當理由縮範圍)不在候選內。
3. 12 份超過 100 行的技能參考檔沒有目錄。現在靠段名指過去,找得到;下次改到那份時再補。
4. 讓這件事固定發生:`prune-dimensions-d5-d10.md`「新模型上線:同任務對照」加一步先跑 `/doctor prompt-audit`,逐條判定寫進檔,免得又像上次遺失。這會多一步流程,交 BL-1043 決定。
