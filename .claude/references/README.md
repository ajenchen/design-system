# Canonical references charter

`rules/` 的檔編到對應檔案就自動載入;這裡的檔**用到才讀**。

## 這裡收兩類

- **做事時按需查的資料**:對照表、步驟、陷阱清單、給機器讀的登記檔。
- **跨元件互動 canonical**:`hit-area-canonical.md`(滑過與可點範圍)、`focus-canonical.md`(鍵盤游標與焦點框)、`keyboard-model-canonical.md`(鍵盤模型、彈出框的 Tab / Esc)、`drag-canonical.md`(拖曳)。一條規則管整個 DS、不屬於任何一個元件,所以正本在這裡,各元件 `spec.md` **只准放指標,不准另抄一份**。新的跨元件互動 canonical 照同一個形狀:一個能力一份檔。

**單一元件的設計判斷不收**:做產品的人必讀元件 spec,不一定會讀這裡。

## 現有的檔

| 檔 | 什麼時候讀 |
|-----|------|
| `ssot-consultation.md` | 動版面、元件、token 之前:哪件事的正本在哪;新 tsx 檔頭的註解怎麼寫 |
| `build-ui-canonicals.md` | 動手做 UI 之前:這個情境該用哪個既有元件;捲軸三規則 |
| `ui-dev-rules.md` | 同一列放新的鈕、要寫新數值、內距放哪一層、圖示尺寸與線條粗細 |
| `tailwind-gotchas.md` | class 沒效果、被吃掉、顏色不見(Tailwind v4 / tailwind-merge) |
| `cva-patterns.md` | 變體要不要用 cva;不用 cva 的例外清單 |
| `props-naming.md` | 替 prop 取名、尺寸參數、改名 / 移除(相容政策)、常用 icon |
| `naming-conventions.md` | 替元件、檔案、token、story 取名;命名三重 test |
| `item-anatomy-recipe.md` | 建立新的列元件(7 步);改既有列的內距或滑過樣式 |
| `spec-rules.md` | 寫規格時:兩個元件的比較放哪一份、邊界狀態寫多少、規則進 spec 還是 `.tsx` |
| `composition-fidelity.md` | 怎麼驗使用端有沒有用對 DS、什麼時候才比畫面 |
| `hit-area-canonical.md` | 滑過要不要變化、可以點的範圍多大 |
| `focus-canonical.md` | 誰能移動鍵盤游標、游標長什麼樣、焦點框畫在外面還是裡面 |
| `keyboard-model-canonical.md` | 一串東西用 Tab 逐項走還是進去後用方向鍵;彈出框的 Tab / Esc |
| `drag-canonical.md` | 拖曳的行為與外觀由誰管、現在哪些元件支援 |
| `hit-area-sources.md`、`focus-sources.md`、`keyboard-model-sources.md` | 只在要查上面同名那份的某條規則是誰定的、或要改那條規則之前 |
| `third-party-licenses.md` | 加相依之前、改公開 Storybook 或 npm 產物時:要附哪些授權聲明 |
| `engineering-check-rules.md` | 改安裝、CI 環境、視覺基準、豁免時:沒有別的正本的工程要求 |
| `scenario-definition.md` | 兩種使用方式(直接 fork DS / 用範本開產品)各由哪些檔與流程負責 |
| `certified-surfaces.md` | 要把某個 AI 執行環境標成「已認證」時;狀態只看 `infra/governance/providers/certifications.json` |
| `governance-audit-coverage.md` | 每個治理檔由哪個稽核看、多久看一次 |
| `meta-patterns-enforcement.md` | meta-patterns 各條由哪支 hook / 閘擋 |
| `runtime-evidence-retention.md` | 本機的稽核 / 審查證據與 `infra/governance/runtime/` 留多久、怎麼清 |
| `repository-hygiene.md` + `repository-hygiene-policy.json` | 全庫稽核時判一個檔該不該在;後者給機器讀 |
| `structural-token-retention.md` | 不用讀:只剩一行,指到 `packages/design-system/src/tokens/orphan-tokens.spec.md` |
| `failure-class-registry.json` | 給機器讀:抓過的錯誤類別由哪道檢查或稽核守 |
| `principle-dim-map.json` | 給機器讀:M-rule / trait / hook 對到哪個稽核維度 |
| `story-baseline-registry.json` + `story-baseline-registry.schema.json` | 給機器讀:範例包 DS 元件時該對照哪個範例(`check_story_invariants.sh` R8) |

## 這裡不收

| 內容 | 正確去處 |
|---------|---------|
| 單一元件的設計判斷 | 元件 `spec.md`;跨檔的編輯規則進 `packages/design-system/ds-canonical/rules/*.md` |
| 實作值 / 計算公式 | tsx / cva / CSS |
| 跨 session 狀態 | `governance/memory/` |
| 多步驟流程 + 檢查點 | `packages/design-system/ds-canonical/skills/`(reference 是技能按需讀的資料) |

## 新增一份之前

技能、AGENTS.md 或某份 spec 至少有一處會指過來,不然沒有人讀得到;加完在上表補一列。
