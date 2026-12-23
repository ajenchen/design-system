# scroll-area.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/ScrollArea/scroll-area.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## ScrollArea 的起因(DataTable 橫向捲動跑版)與 DataTable 後來不用它的經過

規則留在 `scroll-area.spec.md`「何時用」。

**結果**:同一個 DataTable 橫向捲動、Sheet / Dialog 內容垂直捲動在 macOS 視覺對齊,在 Windows 右側被 scrollbar 吃 17px 跑版。「Left pinned + Row Actions」的 DataTable 截圖即是此類已觀察的跨 OS bug。

- **寬內容橫向捲動**——內容寬於容器的一般場景(寬表格類 demo、程式碼區塊等)。**例外:DataTable 表身捲動盒不用 ScrollArea**——走 native `overflow: auto` 單一捲動盒(表頭與每列三條 lane 都在盒裡)+ 兩條原生代理捲軸(2026-12-14 BL-011 起;結構對照的標竿與一手原始碼出處只住 `packages/design-system/src/components/DataTable/data-table.spec.md`「標竿」節,scroll-area.spec.md不重述;2026-12-13 第 2 步是單一直向捲動盒 + 原生代理水平捲軸,更早是 native `overflow-x-auto` + JS scrollLeft 同步)(pinned column 結構需求,理由見 `data-table.spec.md`「捲軸(pinned header / column + scroll canonical)」節;2026-06-12 收斂跨 spec 張力,以已實作且有 rationale 的 DataTable 側為準)。分頁列不捲動、不用 ScrollArea(`pagination.spec.md`「為什麼不捲」;2026-09-10 撤銷的「例外二」原文 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)

## 「捲動區撐到邊界」的由來(BL-632、BL-354)

規則留在 `scroll-area.spec.md`「捲動區撐到邊界(留白放進捲動內容)」。

**由來**:workspace Docs 切換 space 選單中間那段捲動清單,被兩條自帶 `my-2` 的 DropdownMenuSeparator 夾住,8px 落在捲動區外(組法見 `packages/design-system/src/components/DropdownMenu/dropdown-menu.spec.md`「上下固定、中間一段捲動」);同一個病還有 FileViewer 縮圖列、頁首裡 menu 模式的分頁列(BL-632 修)與看板(BL-354 修)。

## 深色模式捲軸曾畫成亮色的經過(2026-09-12)

規則留在 `scroll-area.spec.md`「邊界案例」。

  DS 原本從沒宣告過 `color-scheme`(計算值 `normal`)→ dark mode 下瀏覽器照樣畫亮色捲軸
  (user 2026-09-12 截圖)。現在 `tokens/color/semantic.css` 在 `:root, [data-theme]` 宣告 `color-scheme: light`、
  在 `[data-theme="dark"]` 宣告 `color-scheme: dark`,巢狀 theme 邊界一併翻。

## 捲動區停點改成「捲得動才掛」(2026-12-01)與名稱改掛 Viewport(2026-12-22)的經過

規則留在 `scroll-area.spec.md`「A11y 預設」。

- **鍵盤捲動**:不傳 `viewportTabIndex` 時,**內容真的放不下(任一軸捲得動,差 1px 以內當放得下)才**在 Viewport 加 `tabIndex={0}` 使其可被鍵盤聚焦(Radix 不自動把 scroll container 標 focusable,Safari 尤其需要;此即 axe `scrollable-region-focusable` fix),**放得下時不掛 tabindex、不多一個 Tab 停點**;viewport 或內容尺寸一變就重量(`scroll-area.tsx` `useViewportOverflows`,2026-12-01 BL-042,修前一律 0 → DialogBody / SheetBody / AgentPanel 新對話 / FileViewer 不支援的檔案一般尺寸也多一站)。依據:W3C ACT 規則「Scrollable content can be reached with sequential focus navigation」只適用捲動距離 > 0 的元素(<https://www.w3.org/WAI/standards-guidelines/act/rules/0ssw9k/> Applicability:「the element has a vertical scroll distance greater than the computed top or bottom padding of the element」);Chrome 132 起捲動容器在沒有可聚焦子元素時自動可聚焦(<https://developer.chrome.com/blog/keyboard-focusable-scrollers>:「scrollers are keyboard focusable by default if they have no keyboard focusable children」);Adrian Roselli 指出寫死的 tabindex 在區域還不會捲時就生效、讀屏多一段說明(<https://adrianroselli.com/2022/06/keyboard-only-scrolling-areas.html>)。要「不論捲不捲得動都是停點」才明傳 `0`。聚焦後 `ArrowUp/Down/Left/Right` / `PageUp/Down` / `Home/End` 捲動為瀏覽器原生行為,非 Radix 提供。**`viewportTabIndex={-1}` opt-out(2026-07-14)**:內容已有自帶 focusable + 鍵盤處理的元素(如 TimePicker `role="listbox"` `tabIndex={0}`)時傳 `-1`,消除「Viewport+內容雙 tab stop、焦點落 Viewport 時方向鍵觸發原生捲動非元件行為」;axe 由內部 focusable 內容滿足。**`viewportTabIndex={null}` composite opt-out(2026-07-31)**:ScrollArea 被 `role="menu"` 等 ARIA composite 當純結構 wrapper、鍵盤與 focus 由其 item family own 時,完全省略 viewport `tabindex`;`-1` 仍會留下 `div[tabindex]`,不能滿足 composite 的 required-children 結構

本元件已內建 `tabIndex`(預設 = 捲得動時 0、放得下時不掛;`viewportTabIndex={-1}` / `{null}` 依上述兩種 owner 情境 opt-out;閘 `scripts/gates/browser/scroll-area-tab-stop-invariant.mjs`)+ focus ring(滿足 axe `scrollable-region-focusable`)。但 Viewport 預設**無 `role` / accessible name**——**若 scroll 區域有具體語意(如「留言列表」「程式碼區塊」),consumer 應提供 `aria-label`**(或 `aria-labelledby`),否則 SR 只報「可捲動區域」無內容描述;純視覺裝飾容器可省略。**名稱直接傳給 `<ScrollArea aria-label="…">`**:元件把它跟 `role="region"` 一起掛在真正捲動、會聚焦的 Viewport 上,只在捲得動時掛,放得下時兩者都不掛(不是捲動區,不多一個地標);不用自己寫 `role`。明傳 region 以外的 `role` 時,`role` 與名稱照原樣留在根層【AI 推導 2026-12-22 BL-781,修前名稱落在根層的一般 div:沒有角色的 div 不准有名稱(<https://www.w3.org/TR/wai-aria-1.2/#generic>),而且鍵盤停的是 Viewport、念不到。世界級:Primer `ScrollableRegion` 捲得動時才在捲動元素上同時給 `role="region"`、名稱、`tabIndex={0}`(<https://github.com/primer/react/blob/main/packages/react/src/ScrollableRegion/ScrollableRegion.tsx>);Mantine 以 `viewportProps` 傳給捲動元素(<https://github.com/mantinedev/mantine/blob/master/packages/@mantine/core/src/components/ScrollArea/ScrollArea.tsx>);Radix 的 Viewport 本身收 div 屬性(<https://github.com/radix-ui/primitives/blob/main/packages/react/scroll-area/src/scroll-area.tsx>);shadcn 只展在根層(<https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/ui/scroll-area.tsx>)、不採】。(本段 2026-05-31 / 09-05 / 09-24 等更正原句 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)
