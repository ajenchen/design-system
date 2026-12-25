# accordion.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/Accordion/accordion.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 焦點框不壓字:依據與拆法

規則留在 `accordion.spec.md`「視覺規則」。

- **焦點框不壓字(2026-11-27)**:trigger 左右各補一個焦點框的位置 = 框寬 2px + `--stack-gap` 2px = 4px,再以同寬的負外距借回(`accordion.tsx` `ACCORDION_TRIGGER_FOCUS_ROOM_CLASS`)。結果:框內緣離字與箭頭 **2px**;平常畫面字的左緣仍對齊項目底線左端、箭頭右緣仍對齊底線右端,**零位移**,只有鍵盤聚焦時框落在字外 2px、左右比底線各寬出 4px。原本標題只有 `py-4`、左右零內距,框壓在字與箭頭上 —— 與分頁同一類問題、同一批處理(`packages/design-system/src/components/Tabs/tabs.spec.md`「焦點框不壓字」)。框內緣至少離字 2px 的依據:WCAG 沒有這一條,依據是 user 2026-09-23 在日期格焦點框選 D 的理由「我會想要選D,因為 c的白線幾乎要切到文字了，你覺得呢？」(`focus-canonical.md`「這條規則的來源總帳(M36)」段逐字),D 案每邊淨空 2px;2px 縫與全域往外框同一個 token `--stack-gap`。user 2026-11-26 在畫面確認卡 E13 選了「A:零位移補內距(推薦)」(手風琴標題同一批照做寫在該選項說明裡);4px 的拆法與負外距借回是 AI 推導,做法同 `packages/design-system/src/components/Combobox/combobox.tsx` `tagRowFocusRoomClass`。閘:`scripts/gates/browser/focus-indicator-invariants.mjs` F7(框內緣到字 ≥ `--stack-gap`、字左緣 / 箭頭右緣 = 項目兩端;對照組 `--selftest-focus-room`)

## 垂直留白世界級對照(2026-06-12)

規則留在 `accordion.spec.md`「邊界狀態」。

**垂直留白世界級對照(2026-06-12 source-verified)**:shadcn trigger `py-4`=16px(本 DS 基底,一字不差;[ui.shadcn.com/docs/components/accordion](https://ui.shadcn.com/docs/components/accordion))/ Ant Collapse header 垂直 = paddingSM 12px([github.com/ant-design/ant-design](https://github.com/ant-design/ant-design/tree/master/components/collapse))/ MUI Accordion = minHeight 48 + content margin 12px(expanded 64/20 漸進式;[github.com/mui/material-ui](https://github.com/mui/material-ui/tree/master/packages/mui-material/src/Accordion))/ Carbon = min-height token 模型([github.com/carbon-design-system/carbon](https://github.com/carbon-design-system/carbon/tree/main/packages/react/src/components/Accordion))——業界垂直節奏值域 12-16px,16px 為舒適端上緣;item 數量無內建上限與虛擬捲動(全數 render),極長清單的收納(拆頁 / 搜尋)由 consumer 內容層處理。
