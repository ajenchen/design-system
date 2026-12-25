# circular-progress.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/CircularProgress/circular-progress.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 圓形進度的六家對照與 Spinner 併入(2026-04-20)

規則留在 `circular-progress.spec.md`「定位 + 姊妹元件分界(SSOT)」。

查 6 家世界級 circular progress 命名策略:
- **合一派**(一元件 determinate + indeterminate):Material `CircularProgress` / Chakra `CircularProgress`([來源](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/docs/data/material/components/progress/progress.md#L25-L41)、[來源](https://github.com/chakra-ui/chakra-ui/blob/a1005f7f129f225058e7616c52e580b6cf8dcfdc/packages/components/src/progress/circular-progress.tsx#L63))
- **分離派**(2 元件):Ant(`Spin` + `Progress type=circle`) / Mantine(`Loader` + `RingProgress`)([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/spin/index.en-US.md#L43)、[來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/progress/index.en-US.md#L23)、[來源](https://github.com/mantinedev/mantine/blob/82fb128c43f9927c1370a2732cd5aa9e6663ca11/packages/@mantine/core/src/components))
- **只有 indeterminate**:Polaris(Spinner;ProgressBar 只有線形)([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris.shopify.com/content/components/feedback-indicators))
- **混合**:Apple HIG(ActivityIndicator indeterminate / ProgressView determinate circular+linear 合)([來源](https://developer.apple.com/design/human-interface-guidelines/progress-indicators))

**本 DS 採合一派**(Material / Chakra),理由([來源](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/docs/data/material/components/progress/progress.md#L25-L41)、[來源](https://github.com/chakra-ui/chakra-ui/blob/a1005f7f129f225058e7616c52e580b6cf8dcfdc/packages/components/src/progress/circular-progress.tsx#L63)):
1. **語義一致**:「CircularProgress」天然涵蓋兩態,不像「Spinner with value」語義拉扯
2. **元件數少**:不拆 Spinner + CircularProgress 兩元件,consumer 只要記一個
3. **視覺結構共用**:同一 SVG skeleton(`size` + strokeWidth + 雙 circle),`value` 有無只切換 dashoffset 計算 + animate-spin class,無 code 重複

(2026-04-20 從「Spinner + CircularProgress 分離」改為本架構;`Spinner` 元件已廢除並遷至本元件。consumer 改 import `CircularProgress`。)

## 選單搜尋列不轉圈(2026-09-09)與建議值改寫(2026-11-26)

規則留在 `circular-progress.spec.md`「API」。

| Select・Combobox・PeoplePicker 觸發點 loading | `iconSize`(16 / 20) | trigger 內部程式化(`select.tsx#Select`、`combobox.tsx#chevronEl`);搜尋列 2026-09-09 起不轉圈(原記 user 拍板,核准查無、2026-12-19 改標 AI 推導(BL-269);最接近的一句是 user 問句提案「那乾脆選單的讀取狀態就只會出現在選單內，field control 右側的circular progress留給該field control 的value讀取與驗證，這樣不是更乾淨嗎？」(2026-09-09,對話紀錄 b1e3fe19 第 105815 行);理由見 `command.tsx#CommandInput` 的註解) |

本 DS 的**建議值**收斂成 inline / field 走 16 或 20、獨立使用走 24、有明確大型 host 的 composition 才用 32 / 48;元件 API 仍是自由 number(見上方「尺寸策略」),建議值不強制(見下方「邊界案例」的「Size 極端值」)。(2026-11-26 前此句寫「不再暴露其他 size 階」,讀起來像型別只收這幾個值,與「尺寸策略」的自由 number 矛盾,已改。)
