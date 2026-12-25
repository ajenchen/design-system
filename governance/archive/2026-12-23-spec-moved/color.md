# color.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/tokens/color/color.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 2026-09-26 淡底的滑過改用原料第 2 階

規則留在 `color.spec.md`「Tag 為什麼是「primitive 靜態 + semantic 互動」混合存取」。

> 2026-09-26 範圍更正(user 同意,條件「確保這符合我們一致的設計語言且不違背世界級的設計」):原表把「互動狀態」一律寫成「hover 永遠較亮」,實際只對實心色成立 —— 淡底與中性灰的滑過在淺色本來就是變深(color.spec.md「Hover 換色配對總則」:往上一階)。淡底滑過改成第 1→2 階後,深色第 2–4 階同步改成半透明淡底,兩個主題的第 2 階都是「離底更遠一格」,不需要 mode 知識,依color.spec.md「只有真的需要切換主題的東西才開 semantic token」直接用 primitive,不另開 12 個 `--{hue}-subtle-hover`。

## 2026-12-01 主要文字改實色時的同族盤點

規則留在 `color.spec.md`「文字 / Icon 層級」。

**同族盤點(2026-12-01,BL-163)**:語意 token 裡當「主要文字」又帶透明度的只有兩顆 ——(1)`--inverse-fg`(`--foreground` 的反相對應,深色主題原是黑 85%)→ 照本條改成實色;(2)`--on-emphasis-dark`(亮色實心底上的深字,`black-a85`,兩主題同值)→ **不在本條**:它不是 `--foreground` 家族(本條【AI 解讀】的「主色字」),而且沒有與現況同色的單一實色 —— 黑 85% 疊在 yellow / amber / lime / `--warning` 底上各是不同的暖深色(淺色實測 rgb(38,31,5) / (37,25,4) / (26,32,0)),換成任何單一實色都會讓字色變成另一個顏色,屬畫面變化,不由工程決定(登記 BL-169,只記)。次要 / 弱化 / 停用三顆照本條維持 alpha。

## 2026-09-21 `--fg-muted` 未達 AA 的掃描數與外部對照

規則留在 `color.spec.md`「已定案(禁再問):`--fg-muted` 在淺色主題未達 WCAG AA —— 維持現狀」。

**這不是疏漏,是明示的已知取捨。** 2026-09-21 全庫 axe 掃描 1040 個 story:critical = 0、
serious = 5051,其中 **color-contrast 佔 5046**,壓倒性來自這一個 token(placeholder、caption、
弱化說明文字)。當時量過的選項:`--_na7` 調到 55% → `#737373` = 4.74:1(剛過 AA)、
60% → `#666666` = 5.74:1。

> **外部對照的信心等級**:Atlassian `color.text.subtlest` = `#6B6E76`(算出來 5.10:1)([來源](https://unpkg.com/@atlaskit/tokens@20.9.0/dist/es2019/artifacts/themes/atlassian-light.js))
> 與「白底最淺可過 AA 的灰 `#767676` = 4.54:1」兩筆,**只有搜尋摘要來源,沒有一手官方檔案佐證**
> —— 數值取自 @atlaskit/tokens 20.9.0 的發布檔(unpkg),不是 token 文件頁(文件頁是前端渲染,抓不到原文)。
> 依 M26 標記為 **search-only confidence**;要當硬依據前須實地確認。
> 本表 `3.36 / 4.74 / 5.74 / 8.42` 四個數字則是用 WCAG 公式對**本 repo 實際 token 值**算出來的,可重算驗證。

## Slider 停用填充段借用文字色的案例

規則留在 `color.spec.md`「⚠️ fg token 不可當 bg 用(跨 family 借用是 smell)」。

> **Case**:Slider disabled 的 Range(填充段)一開始寫成 `bg-fg-disabled`。理由:`--fg-disabled`(neutral-6)剛好是我想要的「比 track 深但比文字淺」的灰度。但 `--fg-disabled` 語意是「**disabled 文字的前景色**」,拿來當 bg 等於借 fg token 當 bg 用。
>
> **問題**:(1)**語意矛盾**——consumer 讀 `bg-fg-disabled` 會困惑這是 bg 還是 fg;(2)**耦合未來變動**——微調 `--fg-disabled`(如 n-6→n-7 提高 disabled 文字可讀)會被迫連動 range,但 range 非文字、無文字可讀性約束;(3)**缺單一來源 bg token**——應存在「disabled 中層填充」bg token(沒有就新增 semantic alias,不是借 fg)
>
> **修正**:改用 `bg-border`(neutral-5)。`--border` 屬於 Border family,語意是「視覺分隔線 / 容器邊框 / 階層分隔的視覺元件」——跟 range 的「填充視覺指示器」角色接近,且 family 對得上(非文字的視覺填充類)。

## 2026-11-15 顏色稱呼混用的經過

規則留在 `color.spec.md`「用詞」。

**為什麼有這段**:2026-11-15 前 `semantic.css` 把 `--primary` 那段標成「品牌主操作色」、註解寫「brand 改色」「隨 brand 走」「brand swap」,範例與規格也有十幾處把互動色叫成品牌色 —— 同一個字指兩顆不同的值,違反命名三重檢驗第 (3) 題(同一個字串在別處已有不同語義,`AGENTS.md`「命名與語言一致性」)。user 2026-11-15 原話:「而且按照 ds 品牌色和主題色是相同的東西嗎？ 你確定？」、「所以主操作色就是主題色的意思嗎？然後就是primary的意思？」。**機械**:`scripts/gates/static/token-creation-invariant.mjs` C11 掃設計系統的原始碼與規格(`packages/design-system/src`、`packages/design-system/ds-canonical`),出現上面「不用的說法」就紅;本段是唯一可以寫出這些字的地方。

## 2026-06-05 四個狀態元件由 `--primary` 改 `--info`

規則留在 `color.spec.md`「Status」。

**機械強制**:此規則對 status 元件(ProgressBar / CircularProgress / Steps / Calendar today)由 `scripts/gates/static/status-color-invariant.mjs` 鎖住(required CI:`ci.yml` verify-static 直呼,2026-11-20 接上;它在該紅的時候會紅,由同一步接著跑的配對測試 `scripts/tests/gates/static/test-status-color-invariant.mjs` 證明;接上前的住處 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段),回潮 `--primary` 即 fail。2026-06-05 把這 4 個元件的 progress/step/in-progress 填色從 `--primary` 全遷 `--info`(同色 blue-6 零視覺差,語義正確 + 互動色換色時不受牽連)—— 當時 commit `96f75ac1` 記載 user 在選項題選了『改用 --info(對齊 token 字典)』(選項由 AI 提供);那段對話紀錄已不存在、登記簿查無原話,來源以該 commit 記載為準。

## 2026-08-28 反白與搜尋三顆 token 的研究依據

規則留在 `color.spec.md`「Highlight — 文字反白與搜尋配對」。

設計依據(2026-08-28 AI 建議、user 採納:值是 user 先提的,原話(逐字)「我現在想要定義 文字反白時的背景色 (30% 的primary-5 )和ctrl + f那種搜尋之後針對有配對到的文字的highlight被景色(amber-3) ，該定義color token?」(對話紀錄 b1e3fe19 第 44473 行);三個 token、字尾 `-current` 是 AI 建議,user 回「用你建議的」(第 44578 行)。下列理由是 AI 研究的):

- **反白必半透明**:對齊 VS Code theme-color 對 selection 類 token 的鐵律「The color must not be opaque so as not to hide underlying decorations」(https://code.visualstudio.com/api/references/theme-color);反白後文字須維持對比 ≥ 4.5:1(https://developer.mozilla.org/en-US/docs/Web/CSS/::selection)
- **搜尋雙檔制**是編輯器/瀏覽器普世慣例:VS Code `editor.findMatchBackground`(「Color of the current search match」)與 `editor.findMatchHighlightBackground`(「Color of the other search matches」)兩 token 分立;琥珀/黃族底色 = 瀏覽器原生 find 慣例
- **對階**:amber-3 / -5 對齊 Radix scale 語意 step 3 =「UI element background」/ step 5 =「Active / Selected UI element background」(https://www.radix-ui.com/colors/docs/palette-composition/understanding-the-scale);行內 highlight 鐵約束 = 文字保持原色可讀 → 底色停留亮階(≤ step 5)
- **為何字尾是 `-current` 不是 `-active`**:`-active` 在本系統 = 按壓語意且映射第 7 階(`--amber-active` = amber-7,見「互動狀態推導」),同字不同映射會破壞一致性;`current` 取自 VS Code 官方描述原詞
- **Dark**:`--text-selection` / `--search-match` 由 primitive 階梯公式自動換值免 override(2026-09-26 起深色 amber-3 是半透明淡底,卡片上 `#5F4A28`、白字 8.41);`--search-match-current` **需覆寫**——dark amber-5 配白字對比 3.03 過不了 4.5;原本用 amber-4(5.89),深色 step-2..4 改成淡底後 amber-4 與 amber-3 區辨只剩 1.21 → 改 `color-mix(in oklch, var(--color-amber-6) 45%, transparent)`:卡片上 `#81622D`、白字 5.65 ✓、與全部配對區辨 1.49(light 1.30)。light 量測不變:反白 11.41 / amber-3 12.21 / amber-5 9.82

## 2026-09-03 放置區兩顆 token 的研究依據

規則留在 `color.spec.md`「Drop target — 「可以放到這裡」的區域配對」。

設計依據(2026-09-03 原記拍板;最接近的一句是 user 問句「此外你認為藍框區域是否要上底色？用帶有透明度的藍？可能是 primary-subtle 那個顏色？如果其light mode沒有透明度那應該是 dark mode那種帶有透明度的？」(對話紀錄 b1e3fe19 第 64005 行),核准查無 —— 2026-12-19 改標 AI 推導,BL-269):

- **底色必半透明**:區域覆蓋在別人的內容之上,沿用 Highlight 段同一條鐵律——VS Code theme-color「The color must not be opaque so as not to hide underlying decorations」(https://code.visualstudio.com/api/references/theme-color)。這也是它與 `--primary-subtle` 的分工:`-subtle` 是**元件自己的**淡底(底下沒有別人的內容:Button toggle 持續按下、DataTable range cell);`--drop-target` 是**蓋在別人內容上的暫態區域**。
  > 淺色的 step-1 是不透明色票,**深色的 step-1 是 alpha 公式**(`primitives.css` 深色區塊 `--color-{hue}-1: oklch(from var(--color-{hue}-6) l c h / calc(0.12 / l))`),本身就半透明。兩者的分工看的是「底是誰的」(元件自己的 vs 蓋在別人內容上),不是透不透明(2026-09-25 更正前的原句 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。
  > 已知後果(實測,2026-09-25):深色主題下 `-subtle` 底會透出父層的滑過底色 —— DataTable 區間格在被滑過的列上由 `#1C304A` 變 `#243851`;淺色因為 step-1 不透明,同一情境維持 `#E3F1FF` 不變。兩個主題在這一格表現不一致。修法(列被滑過時把區間格釘住)已備妥、**未套用**:屬「試算表模式」那組,user 2026-09-26 仍在提問(待辦總帳〇節把它列在『被質疑、先不做、研究中』那組、C12⑦)。
- **為什麼是 15%(先對內、再對外)**:先取 **DS 自家 alpha 階梯上的既有階** —— `primitives.css` 的 `--_na5`(light)/ `--_na4`(dark)就是 15%,也是 `--black-a15` / `--white-a15` 用的那一階,是少數**兩個模式都存在**的階;不自創新階(`opacity.css` 禁新增)。再確認它落在世界級區間內:Material 3 `dragged` state layer 0.16(拖曳是所有狀態中最高階,https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-sys-state.scss)、VS Code light `editorGroup.dropBackground` 0.18(https://github.com/microsoft/vscode/blob/main/src/vs/workbench/common/theme.ts)、Atlassian `color.background.selected.hovered` #CFE1FD ≈ 0.20(`--ds-background-selected-hovered: #CFE1FD;`,https://unpkg.com/@atlaskit/tokens@20.14.0/dist/esm/artifacts/themes/atlassian-light.js ;2026-11-21 前的舊值 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)—— 15% 是這個區間的下緣,對「暫態、只出現一兩秒、面積不小」的區域最不吵。
  > 註:同為色相覆蓋層的 `--text-selection` 用 30%(不在階梯上),因為反白必須在文字上一眼可辨;drop target 是整片區域提示,不需要那麼重。階梯是「優先取用」不是「唯一合法」,偏離要像這樣寫明理由。
- **一個公式兩個模式**:`--primary` 在 dark 由 primitive 階梯自動變亮,故不需 dark override,也不新開 opacity 階(`opacity.css` 禁新增)。
- **邊框取 `--primary-hover`**:瞬時態一律歸 hover 階(同 FileUpload 拖入區 2026-07-06 的收斂);值與該元件原本硬指的 `--primary-hover` 相同 → 改消費本 token **零視覺差**,兩處從此同一 SSOT。

> 2026-09-03 收斂:TreeView / nested row 的 inside-drop 整列**已改用 `--drop-target`** —— 它蓋在該列的文字之上,正是「覆蓋層必半透明」要管的情形(VS Code 對應 token 就叫 `list.dropBackground`),而且「可以放進這一列」與「可以停靠在這條帶」是同一件事,不該有兩個 token。視覺差極小(light 13/255、dark 8/255)。DataTable 的範圍選取維持 `--primary-subtle`:那是**持續選取**,不是拖放目標([來源](https://github.com/microsoft/vscode/blob/ccf7045f40625e4ed0080da9c65dc342f7cfa132/src/vs/platform/theme/common/colors/listColors.ts#L73))。

## 2026-06-04 `--warning-foreground` 改名、2026-12-23 移除鈕的 × 改回

規則留在 `color.spec.md`「`--on-emphasis` / `--on-emphasis-dark` 配對:飽和 / 填色底的對比文字」。

**實心底字色原則**:step-6 實心底上,白字對比**不低於綠色** → `--on-emphasis`;低於綠色 → `--on-emphasis-dark`;淺色、深色兩個模式各自比。**只管類別色,不外推到中性灰底**:0.1.0-beta.162 到 167,AI 把這條套到 PeoplePicker 頭像移除鈕的中灰底上、把 × 從白改深,沒問過 user(user 2026-12-23:「你把多選人員輸入框內的avatar stack 的avatar右上角的那個delete的x改成黑色的有問過我嗎？」)。0.1.0-beta.168 起那顆鈕是淺灰底配 `--foreground`(下方「現有配對一覽」`--secondary` 列),不屬於本節的實心底。standing decision 與原話 → color.spec.md「已定案(禁再問):類別色實心底的前景以綠色為基準」;原則全文、三段原話、12 色相逐色實測表、深字桶 ≥ 3:1(solid chip / avatar 的字視為大粗字)、換桶與改原則的權限、2026-06-04 起的沿革(含 2026-07-16 turquoise 字色) → `tokens/categorical-color.ts`「實心底字色原則」(owner)。機械:`scripts/gates/static/categorical-color-invariants.mjs` I4 每次由 primitives 現算門檻、兩個方向都驗(該白卻深、該深卻白都紅),I6 擋元件自己寫死實心底的字色。

**`--warning-foreground` 2026-06-04 移除(改名 + 不留 alias;user 要求以乾淨為主 —— 轉述,那段對話紀錄已不存在、登記簿查無原話)**:原 `--warning-foreground`(= black-a85)被 categorical yellow/amber 借用 = 誤名(它跟 warning 無關,本質是「亮底深字」通用概念)→ 統一改名 `--on-emphasis-dark`,**不保留 warning 專屬 token**(grep 確認無任何元件消費 `text-warning-foreground`)。warning solid surface 若需黃底深字,一律消費通用 `--on-emphasis-dark`(與其他亮色 hue 同),不再有 warning 專屬前景。

## 2026-09-26 色階號碼方向的各家原文

規則留在 `color.spec.md`「Dark mode subtle」。

**色階原則:號碼 = 離所在底色多遠(與底色的對比)** —— 淺色號碼越大越深,深色號碼越大越亮,兩個主題同一個意思。世界級同派:Adobe Spectrum「As the color token name increases in number (e.g., blue-700, blue-800, blue-900), the color value's contrast with the background also increases. Because of this, colors progressively get darker in light theme and lighter in dark themes.」([color-fundamentals](https://spectrum.adobe.com/page/color-fundamentals/));Radix Colors 深色 1 → 12 由暗到亮(3.0.0 發布檔 `red-dark.css`:`--red-1: #191111` … `--red-12: #ffd1d9`,https://cdn.jsdelivr.net/npm/@radix-ui/colors@3.0.0/red-dark.css);Ant Design 深色色板 1 → 10 由暗到亮(https://ant.design/docs/spec/dark,「Pick your background color #141414」下方色板 color-1 `#111d2c` … color-10 `#b7e3fa`);Primer 中性色階「The light and dark scale directions are inverted, with the light scale starting with white and the dark scale starting with black.」(https://primer.style/foundations/color/base-scales)。另一派:號碼是絕對深淺、深色主題另挑號碼 —— Material 3 參考色調只有一份、0 = 黑 … 100 = 白(https://github.com/material-components/material-web/blob/c6e9a66360b1fdac82970dfa5e168a9817b89a93/tokens/versions/v0_192/_md-ref-palette.scss#L68-L80)、Carbon「The light themes are based on White and Gray 10 backgrounds, and the dark themes use Gray 100 and Gray 90 backgrounds.」(https://carbondesignsystem.com/elements/color/overview/)、Tailwind「with 50 being the lightest, and 950 being the darkest」(https://tailwindcss.com/docs/colors)—— 本 DS 屬前一派。(2026-09-26 user:「色階本來就是以其與背景的對比程度在升級的吧？換言之在深色模式，越大的色階通常就是越亮越白，這樣對比才是越來越高吧？」研究確認後寫入。Radix / Ant / Primer / Material / Carbon / Tailwind 的一手來源 2026-09-27 逐一抓取核對。)

- **除以 l**:亮度越高的色相 alpha 越低,感知亮度自動統一;K 的比例 1 : 1.5 : 2 : 2.5 ≈ Radix Colors 3.0.0 深色 alpha **第 3–6 階**(a3 : a4 : a5 : a6,不是 a1–a4)的比例 —— red 45 : 68 : 86 : 104 = 1 : 1.51 : 1.91 : 2.31、blue 58 : 87 : 107 : 127、green 30 : 45 : 60 : 75、amber 34 : 50 : 65 : 81(sRGB 8-bit alpha,https://cdn.jsdelivr.net/npm/@radix-ui/colors@3.0.0/red-dark-alpha.css 等四檔);31 個色相的中位數 1 : 1.48 : 1.89 : 2.37(2026-09-27 依同一版發布檔算;Radix Colors 原始碼庫沒有 v3.0.0 tag,故引 npm 發布檔)。

  > 已知後果(實測 2026-09-26):第 7 階字在深色滑過中的格(第 2 階淡底疊 `#272727`)上,7 個色相對比 < 4.5(紅 3.07、靛 3.20、紫 3.22、洋紅 3.68、藍 3.75、深橘 3.77、青 4.36),全部 ≥ 3.0;user 2026-09-26 對此說「這個先忽略」→ 擱置,記在待辦總帳,不再提問。2026-11-26 起月曆日期格滑過不上底(user 點選「A:拿掉日期格的滑過底色,只留手形游標」,`components/Calendar/calendar.spec.md`「Cell 規則」滑過條),月曆不再出現這個組合;色階閘的「滑過格」底照舊(色階本身的性質)。

## 2026-09-07 已按下的滑過由 neutral-1 改 neutral-3、`-focus` 退役

規則留在 `color.spec.md`「Selected state family」。

> **2026-09-07 從四件變三件**:`-focus` 退役(見下表該列);退役後名字與值一一對應。當時一併更正的「四件成套」舊宣稱 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

| `bg-neutral-selected-hover` | neutral-3 | **可取消切換鈕專屬**（**列元件禁用本 token**;選中列滑過釘住,owner `item-anatomy.spec.md`「選中 × 互動疊加」）。**2026-09-07 由 neutral-1 改為 neutral-3(變淺 → 變深)**:neutral-1 正好等於 `--neutral-hover` —— 實測兩主題皆同(淺 2%、深 4%),加上 `variant='text'` 兩態文字色都是 foreground,結果**切換鈕按下與未按下在懸停時像素完全相同**,「這顆開著沒」的訊號在 hover 當下消失。值是 AI 於 2026-09-07 改的(當時 user 是問句);2026-09-25 user 選『甲：保留，維持 2→3→4 (Recommended)』(選項由 AI 提供)。撤回的兩則舊文 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段;同方向(選中後滑過更強調)的一手前例有 Atlassian 選中鈕 `color.background.selected` → `.hovered` → `.pressed`([all-tokens](https://atlassian.design/components/tokens/all-tokens))與 Carbon 表格選中列 `layer-selected` → `layer-selected-hover`([@carbon/styles 1.116.0 `css/styles.css`](https://cdn.jsdelivr.net/npm/@carbon/styles@1.116.0/css/styles.css) `.cds--data-table--selected:hover`);Carbon 選中的圖示鈕則是滑過不變(同檔 `.cds--btn--icon-only.cds--btn--selected`) |
| ~~`bg-neutral-selected-focus`~~ | — | **2026-09-07 退役**。原用途是「鍵盤焦點停在選中列 → 底色深一階」；user 拍板改為**畫框**(原話(逐字)「A5畫框」,2026-09-07 對話紀錄 b1e3fe19 第 89040 行,回的是 A5「選中的列被鍵盤停在上面,用深一階底色還是畫框?」;同 `patterns/element-anatomy/item-anatomy.spec.md`、`components/Menu/menu-item.spec.md` 的記載)（`focus-ring-inset`），底色通道不再承載第二個意義。owner = `patterns/element-anatomy/item-anatomy.spec.md`「選中 × 互動疊加」格 |

## 2026-09-26 圖表色深色由第 5 階改第 6 階

規則留在 `color.spec.md`「Utility Tokens」。

| `--chart-1` ~ `--chart-5` | 5 色類別標記（Chart 元件 data viz 用；固定到 primitive 而非 semantic — 避免互動色換色污染 data viz 色義；兩主題都 step-6、淺色的 yellow 用 step-7 提對比(2026-09-26 深色由 step-5 改 step-6:深色 step-5 是 `l × 0.82`,比 step-6 **暗**,舊註解「較淡、提升可讀度」是反的 —— 實測卡片底上藍 2.92、紫 2.20、深橘 2.75,低於圖形 3:1(WCAG 1.4.11);step-6 為 4.51 / 3.45 / 4.39,綠 7.56、黃 11.68。黃在淺色用 step-7 是為了白底對比,深色 step-6 已夠亮。這組數字只住這裡,`semantic.css` 與 `chart.spec.md` 只指回來)）。**Numbered naming = industry canonical**(Material Data Viz palette / Polaris ChartPalette / Carbon Charts colors-N / IBM data-viz / D3 schemeCategory10)— categorical color 本質無 inherent priority,只能 by-index;**1→5 順序 ≠ priority**,只是 consumer 取色 idx convention。色相選擇 rationale:blue(冷靜入門)→ purple(分類二)→ green(成長 / 正面)→ yellow(警戒對比)→ deep-orange(暖色平衡)。互動色換色不影響 data viz(`--chart-*` 直連 primitive,跳過 `--primary` 等 semantic 中間層)。<!-- @benchmark-cited: Material Data Viz https://m3.material.io/styles/color/the-color-system/color-roles + Polaris https://polaris.shopify.com/tokens/color + Carbon https://carbondesignsystem.com/data-visualization/color-palettes/ + D3 https://d3js.org/d3-scale-chromatic/categorical --> |

## 自管主題範例的 Storybook 原文與閘的檢查內容

規則留在 `color.spec.md`「主題」。

**切換當下不做顏色過場**:換的那一刻暫停全頁 transition、下一幀恢復,整頁的語意色在同一幀換成新主題的值 —— 不會有帶 `transition-colors` 的元件(Checkbox、Tag、Tabs…)150ms 淡過去、其餘立即換的兩段變色(BL-358 owner 原話:「為何有時候切換主題，反應的速度會很慢？沒有辦法馬上變色？」)。值沒變就不動。對標三家「換主題時插一段 `transition: none !important`、換完拿掉」:next-themes `disableTransitionOnChange`([原始碼](https://github.com/pacocoursey/next-themes/blob/3a43743798db3008a0fc59e8bcc9d6e1bb5d4752/next-themes/src/index.tsx#L225-L245))、Chakra UI `getColorModeUtils({ preventTransition })`([原始碼](https://github.com/chakra-ui/chakra-ui/blob/57cb707593b56292c7f61825ac9f1be82c280c3f/packages/components/color-mode/src/color-mode.utils.ts#L48-L67))、Mantine `useMantineColorScheme`(預設暫停,`keepTransitions` 才保留;[原始碼](https://github.com/mantinedev/mantine/blob/6c7b84b6c46173397789f9f0ea1e2e05734ea6ed/packages/@mantine/core/src/core/MantineProvider/use-mantine-color-scheme/use-mantine-color-scheme.ts#L7-L40))。

**Storybook 裡自己管主題的範例**(例:產品的設定頁,範例內選 Light / Dark / 跟著系統):story 或 meta 寫 `parameters: { themes: { disable: true } }`,共用 decorator 就不寫主題(全域 `theme` 怎麼換都不蓋掉範例選的值),管理介面工具列的「主題」在這則範例上也不出現(「介面密度」照常);沒宣告的範例由 decorator 照工具列寫,而 decorator 的 effect 排在範例子樹之後,會蓋掉範例掛載時寫的主題。參數名與兩半行為照 Storybook addon-themes `parameters.themes.disable`「Remove the addon panel and disable the addon's behavior」([型別](https://github.com/storybookjs/storybook/blob/deb929b1e1a943a37da82946fa11b42b983d704e/code/addons/themes/src/types.ts#L12-L17);它的工具列按鈕 `if (disable) { return null; }`,[原始碼](https://github.com/storybookjs/storybook/blob/deb929b1e1a943a37da82946fa11b42b983d704e/code/addons/themes/src/theme-switcher.tsx#L69-L71))。閘 `scripts/gates/browser/theme-switch-invariant.mjs`:(a) 經工具列切一次主題後沒有顏色類 CSSTransition、下一幀取樣元素(含 `::before` / `::after`)的顏色已是新主題的值;(b) 系統深色 + 範例內選 Light / Dark / 跟著系統,`data-theme` 每次都照選的值、全域主題切換不蓋掉自管範例,管理介面上自管範例沒有「主題」、有「介面密度」,沒宣告的範例兩個都有;`--selftest` 兩面對照(舊寫法直接 `setAttribute`、沒宣告的範例都必紅)。
