核對 commit:f3b54b6db45492df5342a88de04fd499a4eb56ba(分支 pkg/b168-split;範圍 `git diff 09287723bab85b18f32411990aab3e4384078ff9..HEAD` 12 個檔,加上工作樹未提交的 `packages/design-system/ds-changes.json` 兩條帳本)

# split 包(BL-008 SplitButton)規格核對報告

性質:work-process.md「每一包」第 2 點的規格核對,不是 AGENTS.md 的獨立第二意見,不能當成那份收據。
基準:`node scripts/generators/backlog.mjs --brief BL-008` 寫明「規格基準 = 原話逐字 + 逐句覆蓋表;title / suggestion / 派工摘要都是 AI 的整理,不是基準」。八則原話我對過 session 逐字紀錄,與草稿 sourceAdd 相同(`merge-point.mjs --check-draft` 原話那段也是 ✓);23 列每個落地錨點都在所寫的那一行(逐列機械比對,35 處全中)。

## 一、23 列逐句覆蓋判定

| 列 | 原話(逐字節錄) | 判 | 檔:行 | 說明 |
|---|---|---|---|---|
| 1 | 這題先放在 backlog 之後再做 | 做到 | packages/design-system/src/components/SplitButton/split-button.spec.md:39 | 出處記下原本暫緩、2026-12-21 當天重開;草稿 userHoldRemove 解除暫緩 |
| 2 | 我的ds待辦是否有一個 split button 的設計？ | 做到 | split-button.spec.md:44 | 問句,答「有,即 BL-008」,規格逐字記下 |
| 3 | 目前有其他人正在本機修改ds, | 做到 | split-button.spec.md:44 | 只新增 `components/SplitButton/`、字表一個鍵,既有元件原始碼 0 行改動(diff 只有新資料夾、barrel、字表三檔、i18n README、llms 兩檔);另開分支 pkg/b168-split |
| 4 | 我目前想要開啟這個設計，但應該很獨立不影響本機才對 | 做到 | split-button.spec.md:39、split-button.spec.md:44 | 當天開工;範圍同上一列。帳本兩條直接寫在共用的 ds-changes.json 工作樹,實作者在草稿 $comment 自己寫明偏離,見第五節非必修 F |
| 5 | 支援 primary, secondary, tertiary 和 icon only 的 text 按鈕 | 做到 | packages/design-system/src/components/SplitButton/split-button.tsx:57、split-button.tsx:68、split-button.spec.md:57-62 | 四型都有;我在瀏覽器逐型量過(第三節) |
| 6 | primary 是由label btn和icon only btn(下拉icon) 組成，之間間隔1px | 做到 | split-button.tsx:166、split-button.spec.md:59 | `gap-px`;實測四個尺寸接縫都是 +1px |
| 7 | 且交接處沒有圓角 | 做到 | split-button.tsx:181、split-button.tsx:191、split-button.tsx:208、split-button.spec.md:64 | 實測主鈕圓角 4px 0 0 4px、箭頭鈕 0 4px 4px 0;四型相同 |
| 8 | secondary 和 tertiary則是label btn & icon only btn(下拉icon)組成，之間視覺上看其來是共用粘接處的邊框 | 做到 | split-button.tsx:212、split-button.spec.md:60-61 | `-ms-px` 疊 1px;實測接縫 −1px,只看到一條框;滑過那一半往上疊、框色換成滑過色 |
| 9 | icon only的text的split按鈕則是由兩個 icon only btn 組成，且不需要有間隔…下拉箭頭 icon only btn 的寬度直接取決於 icon 寬度，不會再有多餘內距 | 做到 | split-button.tsx:149-152、split-button.spec.md:62 | 實測接縫 0;箭頭鈕寬 10、高 24/28/32(lg 寬 12、高 36),內距 0 |
| 10 | 以上是我預期的結果，你可以研究查證 | 做到 | split-button.spec.md:44、split-button.spec.md:162-173 | 世界級對照 6 家附一手原始碼連結;我抽讀 Carbon、Fluent、Ant、Primer、Atlassian、Polaris、MUI、shadcn、Material 3 的連結,對照表各欄與原始碼相符 |
| 11 | 以上是 ds 的範疇不是workspace | 做到 | split-button.spec.md:44 | workspace repo 沒有改動、搜不到 SplitButton(`git -C /home/user/workspace status` 乾淨) |
| 12 | 圖示型的感覺要用小的，我不確定怎樣定義比較符合我們一致的ds設計語言，查證一下 | 做到 | split-button.spec.md:71、split-button.tsx:83 | 四型都用 DS 下拉箭頭(`DISCLOSURE_INDICATOR_SIZE`,button.spec.md:279);實測圖示 10(lg 12)、線寬 1.17px |
| 13 | 可以 | 做到 | split-button.spec.md:42 | 對到 09:06 的提案(四型都用 DS 下拉箭頭、text 型箭頭鈕寬 = 箭頭寬、交接處直角),三點都照做 |
| 14 | 所以目前的定義都合理嗎 | 做到 | split-button.spec.md:44、split-button.spec.md:148-160 | 問句,規格每條附來源、沒有原話的標【AI 推導】。另:09:13 對話回答裡說的「停用…兩半可以分開設定」「左半可以是切換鈕」「選單少於 6 項」沒有進規格,和規格的「只整組停用」不同,見第五節非必修 B |
| 15 | 誰說最窄跟觸發按鈕一樣寬？ | 做到 | split-button.spec.md:79 | 最窄 = max(180, 整組寬);實測整組 139 → 選單 180 |
| 16 | 有一個最小寬度在吧？ | 做到 | split-button.spec.md:79 | 180 = `DROPDOWN_MENU_MIN_WIDTH_PX`,規格寫明住處 |
| 17 | 你有查證過？ | 做到 | split-button.spec.md:79、split-button.spec.md:166 | Carbon index.tsx L120-131(選單寬 = 整組寬)、scss L30-35(整組最窄 10rem 扣 1px 與觸發鈕)我讀過,與規格所述相同 |
| 18 | carbon真的跟我們情境類似且真的這樣定義觸發按鈕的話就參考他的 | 做到 | split-button.spec.md:173、split-button.tsx:99-122、split-button.tsx:220 | 參考 Carbon 以整組為基準;不照抄的(間距 8、最窄 180)照 DS 既有值 |
| 19 | 這種分開型按鈕主鈕永遠做主動作，箭頭會打開下拉選單 | 做到 | split-button.tsx:5、split-button.spec.md:77 | 實測:點主鈕任務 3→4、不開選單;鍵盤 Enter 在主鈕也只執行;`aria-haspopup` / `aria-expanded` 只在箭頭鈕 |
| 20 | 選單可以與整組為定為基準 | 做到 | split-button.tsx:220、split-button.spec.md:78 | 實測選單左緣 = 整組左緣(建立任務 500 = 500;工具列 158 = 158),在整組下方 8px |
| 21 | 寬度就是按照ds規則 | 做到 | split-button.spec.md:79 | 實測整組 143 → 選單 180;長標籤整組 255 → 選單 255 |
| 22 | 然後把split button交給現在正在本機工作的鞋調整，看要怎麼交，讓他在版本168安排這個元件,同時請他確認一下這個元件的分類和命名看要怎麼定義 | 做到 | split-button.spec.md:47-51、packages/design-system/ds-changes.json:1739(工作樹) | 分類 Button 家族、名字 SplitButton,三重 test 寫在規格;排 0.1.0-beta.168 的帳本條目目前只在工作樹與草稿 dsChanges,合回時才進 commit(見第五節非必修 F) |
| 23 | 你可以啊我已經給你repo了，而且我早就封存ds了 | 做到 | split-button.spec.md:45 | 由本 session 直接在 DS repo 實作 |

23 列:做到 23、漏做 0、做錯 0。沒有規格沒要求卻多做的東西:做多 0 處。

## 二、goalAlignment / consumerImpact / basis 逐列判定

### goalAlignment(18 列)

| 目標 | 草稿判 | 我判 | 檔:行 / 理由 |
|---|---|---|---|
| G1 | 滿足 | 不同意 | ref 寫「本機跑過本包會觸發的靜態檢查」,但 `audit-linkto-integrity.mjs --check`、`add-reciprocal-pointers.mjs --check`、`consumer-uiux-coverage-invariant.mjs` 三支靜態檢查在 HEAD 都紅(第四節),實作者的紀錄裡沒有它們。→ 必修 7 |
| G2 | 不適用 | 同意 | 本包沒改原則或工作規範 |
| G3 | 滿足 | 同意 | 八則原話逐字登記、23 列都對到落地處(第一節) |
| G4 | 滿足 | 同意 | split-button.spec.md:71、split-button.tsx:83 消費 Button 的常數;180 與 8 讀 DropdownMenu 正本。修必修 2 之後四份規格的「被引用」才會指回本檔 |
| G5 | 滿足 | 同意 | 排 0.1.0-beta.168,本版做完 |
| G6 | 不適用 | 同意 | 沒碰安裝 / registry |
| G7 | 滿足 | 同意 | ref 所述屬實(BL-008 改 done、兩個已知沒做的寫進建議欄)。舊建議欄第 (5) 條(governance/backlog/items.json:626 的 Atlassian 三條準則)被新建議整段換掉、沒寫去處,見第五節非必修 B |
| G8 | 不適用 | 同意 | 不是回報版本內容 |
| G9 | 滿足 | 同意 | split-button.spec.md:71、split-button.spec.md:162-173;對照表我抽查相符 |
| G10 | 滿足 | 同意 | 09:06、09:25 兩則提案都寫具體數字(10 / 12、8px、180)與畫面,user 逐題回覆 |
| G11 | 不適用 | 同意 | 本包沒有另派核對;理由屬實 |
| G12 | 滿足 | 同意 | split-button.spec.md:77;四型共用同一套接縫與選單程式(split-button.tsx:160-222) |
| G13 | 不適用 | 同意 | 不發版、不推 main |
| G14 | 滿足 | 同意 | 既有元件原始碼 0 行改動;字表多一個必填鍵是型別上的新要求,帳本 ds-changes.json:1709 寫明,workspace 三份 `satisfies I18nLabelCatalog` 的字表會收到提醒(這正是要的),不算改壞 |
| G15 | 不適用 | 同意 | 新元件 |
| G16 | 滿足 | 同意 | split-button.spec.md:159-160;沒需求的載入中、只停一半、危險色都沒做 |
| G17 | 不適用 | 同意 | 沒有空狀態 |
| G18 | 不適用 | 同意 | packages/design-system/package.json 的 files 收 `src/**/*.{tsx,ts,css}` 與 `src/**/*.spec.md`,新檔會出貨;建置設定沒改 |

### consumerImpact(7 列)

| 列 | 檔 | 我判 | 檔:行 / 理由 |
|---|---|---|---|
| 1 | split-button.tsx、index.ts | 同意 | 新匯出,既有匯出不變(實作者 test:public-surface、build:lib 綠) |
| 2 | split-button.spec.md | 不同意 | 影響描述正確,但「驗證」欄只列 test:benchmark-citation、test:code-pointer-liveness;這份規格讓 test:reciprocal-pointers 與 consumer-uiux-coverage 紅(必修 2、3),修完要補進驗證欄;必修 2 會改到 button / action-bar / dropdown-menu / resize-handle 四份出貨的規格,要各補一列 |
| 3 | 三支範例檔 | 不同意 | 「驗證」欄沒列 audit-linkto-integrity(principles.stories.tsx:96 斷鏈,必修 1),也沒列 Storybook 清單;出貨的 packages/design-system/ds-story-manifest.json 沒重生,使用端拿到的清單沒有 SplitButton(必修 4),修完要補一列 |
| 4 | src/index.ts | 同意 | 我跑 `gen-design-system-barrel.mjs --check` 綠 |
| 5 | i18n-label-catalog.ts | 同意 | 帳本 ds-changes.json:1709 寫明誰要補鍵 |
| 6 | en-us.ts | 同意 | packages/design-system/src/lib/i18n/en-us.ts 多 `'split-button': { more: 'More options' }` |
| 7 | llms.txt、llms-full.txt | 同意 | 實作者 check:llms-txt 綠 |

### basis(6 列)

| 列 | 決定 | 我判 | 檔:行 / 理由 |
|---|---|---|---|
| 1 | 四型的接縫 | 同意 | Carbon scss L19-22 `column-gap: 1px`、Fluent L20-28 圓角 0 / 左框 0、Ant compact-item L34 起 margin 負 lineWidth、Primer L8 −1px,我逐一開過,都支持 |
| 2 | 選單以整組為基準、最窄 max(180, 整組寬) | 不同意 | 四個連結只有 Carbon 兩個支持(index.tsx L120-131 選單寬 = 整組寬、scss L30-35 整組最窄)。Atlassian divider.compiled.css 只有分隔線的樣式;Material 3 SplitButton.kt L115-124 是 SplitButtonLayout 兩半間距的參數,兩個都和選單擺放無關。180 是 DS 既有值(類 b),讀法是 AI 推導(類 c,規格 split-button.spec.md:79 自己也這樣標)。→ 必修 6 |
| 3 | 滑過 / 聚焦 / 開著的那一半往上疊 | 同意 | Ant compact-item L34-47 的 z-index 2/3/4、Primer L36 hover z-index 1、shadcn button-group 的 `focus-visible:z-10`,都支持 |
| 4 | 箭頭四型都用 DS 下拉箭頭 | 同意 | packages/design-system/src/components/Button/button.spec.md:279 + user「可以」(source[4]) |
| 5 | 獨立元件、歸 Button 家族、名字 SplitButton | 同意 | Fluent 在 react-button 套件、Atlassian 在 button 套件的 containers/split-button、Material 3 同名、Carbon 獨立元件;都支持 |
| 6 | 只整組停用、不提供載入中 | 同意 | 類 c 照實標;split-button.spec.md:159 另附 Atlassian / Carbon 只整組停用的來源 |

## 三、看得見的狀態怎麼確認、缺收據算不算必修

新元件在起點建置裡沒有範例,`state-compare.mjs` 拍不到起點,所以沒有逐狀態對照收據。我改用 Storybook 開發伺服器(本機 6123 埠,用完已關)加 Playwright 直接量,腳本放在本 session 的暫存目錄(measure.cjs、tip.cjs、tip2.cjs、axe/axe-split.mjs、axe/focus-split.mjs;完整路徑寫在交件回覆),淺色與深色、dpr 2:

- **靜止**:接縫 primary +1、secondary / tertiary −1、text 0(xs / sm / md / lg 都一樣);有字型箭頭鈕是正方形 24 / 28 / 32 / 36,text 型箭頭鈕寬 10(lg 12);箭頭圖示 10(lg 12)、線寬 1.17px(lg 1.46px);圓角只有交接處兩邊是 0;深色幾何相同。截圖看過總覽淺色 / 深色、尺寸矩陣。
- **滑過**:只有滑過那一半變色、z-index 10 疊在上面(有框型共用的那條框換成滑過色)。工具列 text 型滑過箭頭顯示「螢光筆顏色」提示。
- **點擊 / 選單開著**:點箭頭開選單,選單在整組下方 8px、左緣 = 整組左緣、寬 max(180, 整組寬);點主鈕只執行不開選單。開著時箭頭鈕維持滑過樣子並往上疊。選「綠色」後主鈕名字變「螢光筆(綠色)」。
- **鍵盤焦點**:Tab 先到主鈕再到箭頭鈕;箭頭鈕 Enter / ↓ 開選單、焦點到第一項「從範本建立」;Esc 關、焦點回箭頭鈕;主鈕 Enter 只執行。
- **停用(有原因)**:兩半 `aria-disabled` 仍可聚焦;點擊、按下、Enter、↓ 都不開選單;滑過與鍵盤聚焦都顯示原因(箭頭鈕「其他匯出格式報表還在產生中」、主鈕「報表還在產生中」)。
- **示範焦點**:11 則載入後都沒有畫出線的 `:focus-visible`(開著的快照那則焦點在選單內容上、沒有外框)。
- **axe(WCAG 2A / 2AA + 表單控件名字)**:展示 4 則 0 違規;設計規格 / 設計原則 6 則只有說明文字 `.text-fg-muted` 的對比,是 DS 說明頁共用外框,基線已有同類 656 筆(例如 columns 的設計規格總覽),不是本元件造成的。

**判定:缺收據不算必修。** 理由:實作者沒有可補的收據(起點本來就沒有這個元件);同一個缺口 BL-509 已併入同族(governance/backlog/items.json:21312-21314,bl724 Columns 包同樣情況,修法「新元件、起點沒有」那一格另標),不另開待辦;看得見的狀態上面逐項量過,和規格「狀態」表(split-button.spec.md:148-157)相符,只有「直排 ButtonGroup 裡」那一列沒有範例可量(第五節非必修 C)。`merge-point.mjs --check-draft` 目前紅在兩處:23 列還沒寫 review(協調者照本報告第一節寫回)、stateCompare 缺收據(照 BL-509 那條的做法處理)。

規則落地有沒有改到 user 定過的畫面:沒有。本包是新元件,必修各項只改連結字、自動維護的「被引用」段、清單與基線,不改既有畫面。

## 四、跑了哪些檢查

`node scripts/gates/static/ci-steps-for-changes.mjs --base=09287723bab85b18f32411990aab3e4384078ff9`(exit 0)列出 13 個改到的檔對應 107 步。

**實作者已有紀錄、引用不重跑**:eslint(SplitButton)、typecheck:stories、story-quality:check、test:story-layer-drift、test:story-determinism、test:story-helper-duplication、test:public-surface、check:naming-structure、test:content-quality、test:button-variants、test-i18n-label-catalog.mjs、test:release-notes-coverage、test:code-pointer-liveness、check:llms-txt、test:compat-policy、test:benchmark-citation、build:lib。

**紀錄綁的不是 HEAD 本身(讀工作樹的帳本),我重跑**:

| 指令 | exit | 結果 |
|---|---|---|
| `node scripts/gates/static/release-notes-coverage-invariant.mjs` | 0 | 綠;讀的是工作樹裡未提交的帳本 |
| `node scripts/gates/static/compat-policy-invariant.mjs` | 0 | 綠 |

**缺紀錄、我跑的**:

| 指令 | exit | 結果 |
|---|---|---|
| `node scripts/gates/static/audit-linkto-integrity.mjs --check` | 1 | 斷鏈 1:split-button.principles.stories.tsx:96 `name="總覽"` 找不到範例(必修 1) |
| `node scripts/gates/static/add-reciprocal-pointers.mjs --check` | 1 | button / action-bar / dropdown-menu / resize-handle 四份規格「被引用」缺本檔(必修 2) |
| `node scripts/gates/static/consumer-uiux-coverage-invariant.mjs` | 1 | split-button.spec.md#選單「只有箭頭那一半開選單」沒有族收(必修 3) |
| `node scripts/gates/static/consumer-uiux-coverage-invariant.mjs --selftest` | 1 | 「真實 repo:綠」那項因同一條紅 |
| `node scripts/gates/static/gen-ds-story-manifest.mjs --check` | 2 | 沒有 storybook-static(沒量到)。改用開發伺服器的 index.json 在記憶體裡比對已提交的清單:只有 splitbutton 不同(11 則),其他元件 0 差異 → CI「Verify the shipped Storybook manifest」那步的 `git diff --exit-code` 會紅(必修 4) |
| `node scripts/gates/browser/a11y-corpus-invariant.mjs` | 2 | MISSING-BUILD(沒量到) |
| `node scripts/gates/browser/a11y-corpus-invariant.mjs --static=<暫存目錄>/fake-static`(目錄裡只放開發伺服器的 index.json) | 1 | 用開發伺服器的 index.json:基線 1165 則、建置 1176 則,少 splitbutton 11 則(必修 5) |
| `node scripts/gates/static/merge-point.mjs --check-draft tmp/merge168/split/split.json --pkg=split --base=09287723bab85b18f32411990aab3e4384078ff9` | 1 | 23 列缺 review、stateCompare 缺收據;原話 ✓;帳本兩條「帳本已有,略過」 |
| `npm run governance:check` | 1 | 停在待辦那一段:工作樹帳本寫 BL-008 已解,items.json 還是 blocked(草稿還沒套用);後面各段沒量到 |
| `node scripts/lib/implements-trace.mjs --check-files=<12 個改到的檔>` | 0 | |
| `node scripts/gates/static/check-three-layer-stories.mjs --check` | 0 | |
| `node scripts/gates/static/audit-spec-deadlinks.mjs --check` | 0 | |
| `node scripts/gates/static/tutorial-page-invariant.mjs` | 0 | |
| `node scripts/gates/static/sizing-props-invariant.mjs` | 0 | |
| `node scripts/gates/static/hover-own-pair-invariant.mjs` | 0 | |
| `node scripts/gates/static/token-allowlist-invariant.mjs` | 0 | |
| `node scripts/gates/static/named-constant-drift-invariant.mjs` | 0 | |
| `node scripts/gates/static/focus-geometry-invariant.mjs` | 0 | |
| `node scripts/gates/static/field-label-binding-invariant.mjs` | 0 | |
| `node scripts/gates/static/inline-action-hand-craft-invariant.mjs` | 0 | |
| `node scripts/gates/static/owner-claims-invariant.mjs` | 0 | |
| `node scripts/gates/static/action-row-order-invariant.mjs` | 0 | |
| `node scripts/gates/static/check-skill-deadref.mjs --check` | 0 | |
| `node scripts/gates/static/gen-design-system-barrel.mjs --check` | 0 | |
| `node scripts/gates/static/i18n-hardcoded-cjk-invariant.mjs` | 0 | |
| `node scripts/gates/static/category-classification-invariant.mjs` | 0 | |
| `node scripts/gates/static/audit-layout-family-frontmatter.mjs` | 0 | |
| `node scripts/gates/static/user-review-page.mjs --check` | 0 | |
| `node scripts/gates/static/categorical-color-invariants.mjs` | 0 | |
| `node scripts/gates/static/anatomy-chip-palette-invariant.mjs` | 0 | |
| `node scripts/gates/static/demo-people-roster-invariant.mjs` | 0 | |
| `node scripts/gates/static/token-creation-invariant.mjs` | 0 | |
| `node scripts/gates/static/composite-role-keyboard-invariant.mjs` | 0 | |
| `node scripts/gates/static/check-agents-bootstrap.mjs --check` | 0 | |
| `node scripts/gates/static/gen-figma-make-artifacts.mjs --check` | 0 | |
| `node scripts/gates/static/audit-motion-delay-invariants.mjs` | 0 | |
| `node scripts/gates/static/check-clean-install-safety.mjs --check` | 0 | |
| `node scripts/gates/static/checkbox-group-handcraft-invariant.mjs` | 0 | |
| `node scripts/gates/static/visual-approved-baselines.mjs --check-branch` | 0 | |
| `npx --no-install eslint --config eslint.config.mjs --max-warnings=0 packages/design-system/src apps`(= check:react-hooks) | 0 | |
| `node scripts/generators/backlog.mjs --brief BL-008` | 0 | |
| `node scripts/gates/static/gate-reachability-invariant.mjs` | 2 | 淺 clone 讀不到合併基底(量具失效、沒量到;CI 有完整歷史) |
| `npx --no-install size-limit` | 1 | 根目錄 production build 的 dist/assets 那兩項找不到檔(本機沒跑根目錄 build,沒量到);其餘元件項都在上限內,SplitButton 不在 size 清單 |
| 瀏覽器量測腳本(第三節五支) | 0 | 結果見第三節 |

**沒量到、交 CI**:全部 story 的瀏覽器掃描(圓角用途、說明頁標題區、容器底距、示範焦點全量、axe 全量回歸)、test:storybook-static-snapshot、test:browser-build-artifact、test:storybook-third-party-notices、overlay 系列瀏覽器閘。本機沒建 storybook-static(build-storybook 會重寫 repo 裡的清單與 llms 檔,本次只讀),上面兩項清單比對是用開發伺服器的 index.json 代替。

## 五、必修與非必修發現

### 必修(7 條)

1. **會讓 CI 紅**:split-button.principles.stories.tsx:96 的 `StoryLink name="總覽"` 指向不存在的範例;設計規格頁的範例名是「元件總覽」(split-button.anatomy.stories.tsx:93)。改成 `name="元件總覽"`,`audit-linkto-integrity.mjs --check` 轉綠。
2. **會讓 CI 紅**:test:reciprocal-pointers 紅;本規格引用的 button.spec.md、action-bar.spec.md、dropdown-menu.spec.md、resize-handle.spec.md「被引用」段缺 split-button.spec.md。跑 `node scripts/gates/static/add-reciprocal-pointers.mjs` 後 commit,consumerImpact 補這四份規格各一列。
3. **會讓 CI 紅**:consumer-uiux-coverage 判定與 --selftest 都紅;split-button.spec.md:77「只有箭頭那一半開選單」沒有族收。在 scripts/data/consumer-uiux-coverage.json 擴一族的 claim 收它(或新開一族寫防線 / 缺口)。
4. **會讓 CI 紅**:CI「Verify the shipped Storybook manifest」(.github/workflows/ci.yml:196;指令在 199-200)build-storybook 後 `git diff --exit-code -- packages/design-system/ds-story-manifest.json` 會紅;已提交的清單沒有 splitbutton 的 11 則。重生清單一起 commit,consumerImpact 補一列(這個檔會出貨)。
5. **會讓 CI 紅**:同一步的 test:a11y-corpus(ci.yml:205)會紅;infra/governance/baseline/a11y-baseline.json 少 splitbutton 11 則。跑 `npm run build-storybook && npm run a11y:check -- --baseline-write` 後 commit,commit 訊息寫原因(新增 11 則;新多的只會是說明頁共用外框的對比那類)。
6. **內容不實**:草稿 basis 第 2 列標類 a、附四個連結,其中 Atlassian divider.compiled.css 與 Material 3 SplitButton.kt L115-124 都不是選單擺放的出處。只留 Carbon 兩個連結;180 改標類 b(DropdownMenu 規格)、「最窄 = max(180, 整組寬)」的讀法標類 c,與規格 split-button.spec.md:79 一致。
7. **內容不實**:草稿 goalAlignment G1 的 ref「本機跑過本包會觸發的靜態檢查」與實況不符(必修 1-3 的三支靜態檢查都紅、實作者沒有紀錄)。修完 1-5 重跑後,照實際跑過的檢查改寫這句。

### 非必修發現

- **A. 設計規格頁的範例選單內容不對題**:split-button.anatomy.stories.tsx:76、155、157、230 的「螢光筆」「匯出 Excel」都用建立任務的選單(從範本建立 / 從 CSV 匯入),點開箭頭看到的選項跟按鈕無關。判定:修。依據:價值閘 ①(看得見的錯)、story-rules.md「範例最高準則」與 AGENTS.md 第 4 條(真實情境);每處換成對應的選單,成本小。
- **B. 對話裡跟 user 說的和規格不同**:09:13 回答「所以目前的定義都合理嗎」時,把「停用:…兩半可以分開設定」「左半可以是切換鈕」「預設動作不再放進選單，選單少於 6 項」列為不用 user 定、照做;09:01 也說選單那條「實作時跟著做」。規格實際是只整組停用(split-button.spec.md:144、156、159),沒有切換鈕,也沒有選單項目數或預設動作的規則;舊建議第 (5) 條(items.json:626)被草稿新建議換掉、沒寫去處。基準是原話,不是 AI 的回答,所以不算必修。判定:修。依據:價值閘 ①(user 讀規格會發現和對話不同)。合回說明照實跟 user 更正停用與切換鈕以規格為準;規格「禁止事項」補 Atlassian 那兩條(預設動作不放進選單、選單少於 6 項),或在建議欄寫明不採的理由。
- **C. 「直排 ButtonGroup 裡」沒有範例**:split-button.spec.md:157 寫了這個狀態,三支範例檔都沒有直排的例子(搜 orientation / vertical / 直排都沒有)。判定:修。依據:story-rules.md「規格與範例雙向檢閱」第 1 點(會改變結果的邊界要能從範例找到);和必修 1 同一組範例檔、同一輪改,在「狀態行為」加一列。
- **D. 展示頁出現程式值**:split-button.stories.tsx:154、157 的狀態文字顯示「項目符號清單:disc」這類內部值。判定:修。依據:價值閘 ①(看得見的錯);改成顯示選項名(實心圓點 / 空心圓點 / 方塊)。
- **E. 草稿 $comment 說「本草稿不重複加」,但 dsChanges 兩條都在**:套用時顯示「帳本已有,略過」,不影響結果。判定:修(順手改一句,和必修 6、7 同一份草稿)。依據:內容要與實際一致;不影響套用,所以不列必修。
- **F. 帳本兩條只在工作樹**:HEAD 本身沒有 0.1.0-beta.168/SplitButton 與 I18nLabelCatalog.split-button 兩條,release-notes-coverage、compat-policy 的綠都是讀工作樹;governance:check 在工作樹停在待辦那一段。草稿 dsChanges 有這兩條,套用後即一致。判定:不修(實作者不用動)。依據:價值閘不符 ①②③;只提醒協調者在一棵樹上套用並 commit,不要讓工作樹那份和套用結果重複或遺失。
- **G. 右到左排版**:split-button.tsx:99-122 讀計算後的方向、量右緣,算法正確;但只在 html 設 `dir="rtl"`、沒有 Radix 方向設定時,選單本身仍照左到右擺(實測選單 547-802、整組 770-1025)。DS 沒有匯出方向設定元件,也沒有右到左的產品需求。判定:不修(只記)。依據:G16(沒有明確需求不做)、價值閘不符 ①②③。

本次不需要新開待辦:記追蹤 0 條(缺收據那件已在 BL-509)。
