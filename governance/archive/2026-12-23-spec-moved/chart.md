# chart.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/Chart/chart.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 系列名跟原料色同名的稽核經過(2026-11-15)

規則留在 `chart.spec.md`「邊界案例」。

- **系列名跟原料色同名**(2026-11-15):`--color-{key}` 這個寫法照 shadcn 的慣例保留(shadcn `ChartStyle` 逐 key 注入 `--color-${key}`,[chart.tsx#L104](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/chart.tsx#L104);產品寫 `var(--color-desktop)`;本 spec 開頭「實作基礎」:本 DS 保留 shadcn chart 的 API 形狀,`ChartConfig` → `--color-{key}` 是那個形狀的一部分),但原料色的名字也是 `--color-*`。真的會出事的只有兩種(稽核 P19 反查):(1)系列名剛好是原料色名(例 `blue-6`、`neutral-4`),而圖表裡又有直接讀原料色的東西(分類色的標籤 / 頭像 / 月曆事件);(2)系列名取 `white` / `black`,而圖表裡又有帶 `data-theme` 的子元素 —— 語意色在那裡重算時會讀到被換掉的值。語意色與 `bg-*` / `text-*` 這類 class 不受影響(產出的 CSS 讀的是 `var(--success)` 這種語意名,`--color-*` 轉接名執行期不存在)。`ChartContainer` 在開發期對這兩種系列名印警告(`console.warn`,只在非 production;不改任何行為),請換一個系列名。【AI 推導 2026-11-15:稽核把「保留慣例 + 擋同名」與「改成 --chart-series-<key>」列為待決,user 沒有回覆這一題;選了保留 shadcn API 形狀、畫面不變的保留慣例,而且只警告不報錯。2026-11-16 補:原本這裡另寫了「不改名是為了相容」,0.x 相容政策下不成立(`packages/design-system/ds-canonical/references/props-naming.md`「相容政策」),已刪;留下的理由只有 shadcn API 形狀】
