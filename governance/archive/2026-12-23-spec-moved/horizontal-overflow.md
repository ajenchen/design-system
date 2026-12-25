# horizontal-overflow.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/patterns/horizontal-overflow/horizontal-overflow.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 箭頭與淡出原本在兩個元件各抄一份

規則留在 `horizontal-overflow.spec.md`「為什麼存在」。

`ScrollArrow` 元件在 `Tabs/tabs.tsx` 和 `Chip/chip.tsx` **逐行 copy-paste**,`buildFadeMask` / `ARROW_BUTTON_WIDTH` / `SCROLL_PAGE_RATIO` 常數也是複製的。任何修改都要手動改兩處,是漂移溫床——實際上已經造成了一個 bug:

**Chip 的 menu trigger 曾漂移成可選 chip 的視覺語言,使用者無法區分「點擊 = 選中」與「點擊 = 打開選單」;同期 Tabs 正確用 text button 表達工具層——同一個 overflow affordance 在兩元件自相矛盾。**

## 選到的那一項沒有捲出來的根因

規則留在 `horizontal-overflow.spec.md`「選到就露出來」。

**根因**(2026-11-11 研究,MASTER-TODO 11-11):捲動原本只寫在 Chip / Tabs 的 ⌄ 選單處理程式(requestAnimationFrame + `scrollIntoView`);直接點擊走 Radix Toggle / Tabs Trigger,沒有捲動;鍵盤只靠瀏覽器的 focus 捲動,而 Chromium 對水平「部分可見」的項目不捲 —— Tabs scroll 模式方向鍵選中的分頁可以整顆落在箭頭 + 淡出底下(可讀 0)。本 module 當時沒有「選到就露出來」的 primitive 與契約,縮圖列另寫一份。現在三個消費者都只呼叫這一支。

## 「選到就露出來」的閘怎麼量

規則留在 `horizontal-overflow.spec.md`「選到就露出來」。

- **閘**:`scripts/gates/browser/overflow-reveal-selected-invariant.mjs`(`npm run test:overflow-reveal-selected`)—— 五排 × 點半露的項目 / 方向鍵 / ⌄ 選單 / 縮放,剛動到的那一項中心在容器中心 ±2px(兩端夾住另判)且完整可讀;對照組:每種輸入前一刻拿掉 primitive 的作用必紅,修前建置點擊 / 方向鍵 / 縮放必紅。**幾何不靠字型**(2026-11-12):量完項目位置後,溢出不到中間的項目就由閘自己把可視寬切到中間那一項再量(log 標「自備幾何」)—— 沒有中日韓字型的機器上整排塞得進外框時,不會變成空過或儀器失效;對照組兩面(整排塞得下 / 只切到最後一項:自備幾何關必紅、開必綠)。**上表三句與掛載那一次**(2026-11-14;守的是上表【AI 推導】的觸發規則,不是 user 的決定):閘自己的夾具頁(`scripts/test-fixtures/overflow-reveal/fixture.tsx`,不是 story;每一項寬度寫死,幾何不看字型)五排 × 掛載時選在中間 → 置中 / 掛載時選最後一項 → 夾在終點且完整可讀 / 新出現的已選項目 → 置中 / 滾輪捲過再把容器變窄 → 不搶回 / 箭頭翻頁捲過再變窄 → 不搶回(三排有箭頭)/ 捲過之後再選一項再變窄 → 照樣置中,共 28 格;對照組三種破法各自只紅該紅的格 —— `swallow`(這支 hook 對捲動容器的 `scrollTo` 不做事)紅掛載 / 新項目 / 再選一項,`no-childlist`(揭露用的觀察器不看新加入的節點 = 2026-11-12 補之前)只紅新項目,`mute-user-scroll`(滾輪 / 箭頭翻頁的訊號到不了這支 hook = 2026-11-12 補「捲過」之前)只紅兩種不搶回。**什麼時候量**(2026-11-14):不數影格 —— 等閘自己掛在同一個捲動容器上的觀察器也收到這次觸發、再過一個影格,讀這支 hook 實際傳給 `scrollTo` 的位置,等 `scrollLeft` 到那裡(真的會動到位置的再等 `scrollend`)、遮罩 / 箭頭 / ⌄ 跟上才量;hook 沒呼叫 `scrollTo` = 它決定不捲,立刻量。對照組「觸發晚到」(第 30 個影格才觸發):舊的「連續 12 格不動」回來時觸發還沒發生(會量早),新判準等得到。量不到(觸發沒送達、要求的位置上限內沒到、等不到 `scrollend`、使用者的捲動沒有真的發生)= 儀器失效(exit 2),不判產品。

## 選中的項目要不要置中:37 套對照

規則留在 `horizontal-overflow.spec.md`「選到就露出來」。

**世界級對照**(2026-11-11 研究,37 套;MASTER-TODO 11-11 研究條):預設置中的 8 套全是行動端 —— Android `TabLayout`([`TabLayout.java` `calculateScrollXForTab`](https://github.com/material-components/material-components-android/blob/master/lib/java/com/google/android/material/tabs/TabLayout.java))、Compose M2 / M3、Flutter、Vant、Ant Design Mobile([`tabs.tsx` `activeTabLeft - (containerWidth - activeTabWidth) / 2`](https://github.com/ant-design/ant-design-mobile/blob/eee5477f8d6221ced8298e3547eb03e0a037a615/src/components/tabs/tabs.tsx))、TDesign Mobile、Ionic;桌面網頁 17 套預設「剛好露出」(MUI [`Tabs.js` `scrollSelectedIntoView`](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Tabs/Tabs.js)、Carbon([`Tabs.tsx` `scrollTabIntoView`:被切到才捲、只捲到露出](https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/react/src/components/Tabs/Tabs.tsx))、VS Code([`multiEditorTabsControl.ts`「Scroll minimally until the element is fully visible」](https://github.com/microsoft/vscode/blob/36e8c0289a5f29eae15a933263220d9895302ff6/src/vs/workbench/browser/parts/editor/multiEditorTabsControl.ts))…),其中 Arco([`scrollPosition?: 'start' | 'end' | 'center' | 'auto' | number`](https://github.com/arco-design/arco-design/blob/84504beeaf68e8dd8a5fba7a74b45f4ca71c76f2/components/Tabs/interface.ts))、TDesign 桌面、Naive UI、Vuetify([`centerActive`](https://github.com/vuetifyjs/vuetify/blob/8226df31a5b8e343f31aa6f95c789c75d279e064/packages/vuetify/src/components/VSlideGroup/VSlideGroup.tsx))、rc-tabs([`scrollPosition === 'center'` → `ratio = 0.5`](https://github.com/react-component/tabs/blob/822d74dd7c706777b1dcd47eacdf1f1be555e57e/src/TabNavList/index.tsx))有置中開關。這份對照回報 user 之後,user 的回覆是上面那句「…都先B」。
