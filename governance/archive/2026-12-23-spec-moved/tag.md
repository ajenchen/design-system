# tag.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/Tag/tag.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 盒高與寬度上限的搬家、改名經過(2026-11-11、2026-11-15、2026-12-06)

規則留在 `tag.spec.md`「尺寸」。

**盒高的 token(唯一住所)**：`--tag-height-sm` = 1.25rem(20px)、`--tag-height-md` = 1.5rem(24px)、`--tag-height-lg` = 1.5rem(24px，md alias)，住本資料夾 `tag.css`(2026-11-11 從 `tokens/uiSize/uiSize.css` 搬來，user 2026-11-10 token「2甲」第二批；名字與值不變，產品經對外彙總檔 `styles/tokens.css` 拿到)。沒有 Tailwind 轉接名(`h-tag-*` 2026-12-06 刪除,0.1.0-beta.161,BL-266:分類表 `product: no` 的值不開,規則住 `packages/design-system/src/tokens/token-system.spec.md`「擺放」),讀者都直接讀 token。讀者：本元件 cva、`Field/field-wrapper.tsx` 的 `fieldTagInsetX` / `fieldTagInsetY`(下方「圓角與間距」的四邊等距公式)、`DatePicker.Range` 作用端盒子的高(`packages/design-system/src/components/DatePicker/date-picker.spec.md`「Active-end 機制」)、`DescriptionList` horizontal 值裡的 Tag(一個或一組)上下各收 (1lh − Tag md 盒高)/2,不撐高那一行(`packages/design-system/src/components/DescriptionList/description-list.tsx` `VALUE_TAG_LINE`,`packages/design-system/src/components/DescriptionList/description-list.spec.md`「標籤與值的對齊」做法第 3 點)、`Calendar`(事件列、日期框、「+N」列、星期列內容盒的高 = Tag md 盒高,`h-[var(--tag-height-md)]` / `min-w-[var(--tag-height-md)]`;JS 側 `calendar-geometry.ts` 的列高常數與 `TAG_HEIGHT_PX.md` 同值、由 `scripts/gates/static/calendar-geometry-invariant.mjs` 鎖住(不 import,免得整個 Tag 模組進 Calendar 的包),`packages/design-system/src/components/Calendar/calendar.spec.md`「間距」)。程式對照常數 `tag.tsx` `TAG_HEIGHT_PX`(兩邊相等由 `scripts/tools/token-twin-invariant.mjs` 靜態鎖住；畫出來的高度由 `scripts/gates/browser/tag-field-vertical-inset.mjs` I7 量)。分類與誰可以讀 → `tokens/token-registry.json`「--tag-height-」那一列。只准這一個住所(M17;2026-09-15 收斂前的散落經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。

**寬度上限 `--tag-max-inline-size`**(Tag 的值,沒有預設宣告):Tag 的 `max-width` 讀它 —— 預設 `min(var(--tag-max-inline-size, 10rem), 10rem)`(上限 160px,裝 Tag 的那一列量到更窄時取更小的);`unbounded` 時 `var(--tag-max-inline-size, 100%)`(`tag.tsx`)。寫它的是**裝 Tag 的那一列**:`packages/design-system/src/components/OverflowIndicator/overflow-tag-list.tsx` 量出這一列扣掉「+N」與欄位內搜尋框之後的可用寬,寫成 px(為什麼不用百分比見 `tag.tsx` 那段註解);Combobox 換行加欄位內搜尋時寫 `100%`(`packages/design-system/src/components/Combobox/combobox.tsx`)。拿掉 Tag 這個值就沒有意義 → Tag 的值;產品不讀不寫。2026-11-15 前叫 `--combobox-tag-area-inline-size`:名字掛 Combobox,實際讀它、決定它意思的是 Tag,寫它的主要是共用的標籤列;規格也沒有寫它 —— 依 `packages/design-system/src/tokens/token-system.spec.md` 規則 1 改名、補進本段,值與行為不變(稽核 P17)。【AI 推導 2026-11-15:主人選 Tag 是照判斷流程第 2 題(拿掉誰它就沒意義)判的;同一份稽核的 B4 建議過主人是標籤列,兩條都在稽核裡,選了只改名、不動寫入端 API 的這一條】

## 淡底與實心底選用準則的對照來源

規則留在 `tag.spec.md`「Subtle vs Solid 選用準則(2026-06-11 原記 user 拍板補,查無原話 —— 2026-12-19 改標 AI 推導,BL-269;M8 benchmark)」。

| 被動分類 / 屬性標示(列表標籤、檔案類型、多 Tag 並排掃視)| **subtle**(預設)| 大量並排時低視覺噪音;對齊 Ant Tag filled 預設(淡底)、Atlassian Lozenge default(非 bold)|
| 高訊號狀態(當前工作流狀態、需立即辨識的單一重點、選取/啟用態區分)| **solid** | 一眼鎖定;對齊 Ant Tag solid「更濃郁視覺」([ant.design/components/tag](https://ant.design/components/tag))、Atlassian Lozenge `isBold` 強調態([atlassian.design/components/lozenge](https://atlassian.design/components/lozenge),search-only confidence)、Carbon selectable tag 必 high-contrast 區分 selected([carbondesignsystem.com/components/tag/usage](https://carbondesignsystem.com/components/tag/usage/),search-only confidence)|

## 移除鈕參數改名(2026-07-17)

規則留在 `tag.spec.md`「Props」。

| ~~`dismissLabel`~~ | — | **已移除**(2026-07-17 改名 `removeAriaLabel`,2026-11-15 拿掉舊名;dismiss 保留給 Alert/Notice/Toast「通知被忽略」)。升版對照:`dismissLabel="…"` → `removeAriaLabel="…"` |

## 截斷時可聚焦、對比照實寫的經過(2026-07-06、2026-12-11 BL-033)

規則留在 `tag.spec.md`「A11y 預設」。

- **Keyboard**:靜態 Tag 不取得 focus(無互動);**例外:截斷時條件性 `tabIndex=0`**(2026-07-06 拍板)——全文 tooltip 需鍵盤可達,APG Tooltip pattern 原文「popup 在元素收到鍵盤焦點或 hover 時顯示」= trigger 可 focus 是 W3C 官方前提;Radix Tooltip focus-open 自動生效,未截斷不入 tab 序。dismissible 的 X 走原生 button 鍵盤(Tab → focus → Enter/Space → dismiss)([來源](https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/tooltip/tooltip-pattern.html#L27))
- **驗證**:Storybook a11y addon panel 0 critical violation。**對比照實寫**(2026-12-11 BL-033 改;改前寫「WCAG AA contrast ≥ 4.5:1(text)/ 3:1(icon)」,有色 Tag 沒有全部做到):字 4.5:1 / 圖示 3:1 是目標,下面兩處先從寬、不拿 AA 門檻當改色理由 ——(1) **淡底(subtle)的 step-7 前景**(字;圖示與移除 × 不另設色、跟字同色):yellow / lime / amber / green / orange 未達 AA,user 2026-09-29 確認維持 step-7,實測數字與原話住 `packages/design-system/src/tokens/color/color.spec.md`「文字色 Step 原則」的「例外：step-6 滿版底色上的字不用 step-7…」那段,tag.spec.md不抄;(2) **實心底(solid)的字與移除 ×**:照同檔「已定案(禁再問):類別色實心底的前景以綠色為基準」。這幾格 axe 量到的 color-contrast 記在 `infra/governance/baseline/a11y-baseline.json` 當已知帳。先從寬的依據(user 原話,逐字):「我認為就只是針對某些地方的對比度的檢查可以先從寬 而不是叫你完全耍廢忽視真的是問題的問題欸」(`governance/memory/feedback_propose_discipline.md` Sub-rule 9 更正 2;錨例即有色 Tag 淡底字)—— 從寬 = 仍記帳追蹤,不是不管
