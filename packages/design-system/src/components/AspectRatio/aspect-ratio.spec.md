---
component: AspectRatio
family: self-contained
variants: {}
sizes: {}
traits: []  # 2026-07-04 audit:移除幻影 isMatrixHeavy(spec body「為何無 Matrix」明文 rationale + 0 matrix stories,trait 與自家宣告矛盾)
benchmark:
  - Radix AspectRatio primitive: github.com/radix-ui/primitives/tree/main/packages/react/aspect-ratio
---


# AspectRatio 設計原則

## 定位

AspectRatio 是**固定長寬比容器** primitive——確保內部 children(通常是 image / video / illustration)永遠保持指定 ratio,避免未載入時容器坍塌或 content-fit 造成的位移。

**實作基礎**:`@radix-ui/react-aspect-ratio` 薄包裝,只把比例收成一個 `ratio` prop,不另加尺寸規則。Radix 用 padding-bottom 百分比撐高,SSR-safe、跨瀏覽器一致;父層寬度變了高度自動跟著變,無需 JS。

**Layout Family**:非上述 family — self-contained primitive(container 型 layout,無 slot 結構,只暴露 `ratio` 數值 + children)。

---

## 何時用

- **圖片載入前保留比例**:src 尚未 ready 時先保留已知 media geometry，降低 cumulative layout shift
- **Coachmark / Tour media 區**:onboarding 截圖 / illustration 統一 ratio
- **Carousel item 圖像**:輪播各張圖保持一致高度

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| content 高度需隨內容變 | 不包 AspectRatio | AspectRatio 鎖死,無法 hug content |
| 圖片已固定 width + height 屬性 | 直接 `<img>` 即可 | AspectRatio 是給 responsive(width 100%)場景 |
| 只是要換圖表的比例 | 直接給圖表 `className`,例 `aspect-[2/1]` | 圖表自帶比例,少包一層;要跟旁邊的圖片共用同一個比例框時直接放進來,會照框的比例填滿(`../Chart/chart.spec.md`「定位」) |
| Flex/Grid 子元素高度由父層控 | 不包 | 父層已規定高度,包 AspectRatio 多餘。圖要跟旁邊那一欄一樣高時,圖脫離排版:外層 `relative`、圖 `absolute inset-0 w-full h-full object-cover`(只寫 `h-full` 圖會反過來把整列撐高)。窄到改成上下排時,那一格沒有別人給高度了 → 那時才用 AspectRatio 給比例【AI 推導】 |

## 近親元件分界

AspectRatio 是純結構 layout 元件:只建立比例 box,不擁有 media styling、loading state 或內容語意。

| vs | 差異 |
|---|---|
| **Card / 自訂 wrapper** | Card 一般 hug content;要保證 width:height 固定比才用 AspectRatio |
| **Skeleton** | Skeleton 是載入中的佔位、有預設尺寸;AspectRatio 裝載入好的圖片 |
| **Empty(image slot)** | Empty 表達頁面狀態;AspectRatio 跟內容狀態無關 |

---

## DS 標準 ratio(慣例)

| Ratio | 用途 |
|-------|------|
| `16/9`(寬螢幕) | onboarding / tour 截圖(Coachmark 預設)、video embed |
| `4/3`(傳統) | 產品照片、screenshot |
| `1/1`(方形) | Avatar、icon preview、Instagram-style 貼文 |
| `3/4`(直式) | 人物 portrait 照、手機截圖 |
| `21/9`(ultrawide) | hero section banner、儀表板頂部公告橫幅 |

**主視覺橫幅(hero banner)的圖片用 `21/9`,不用 `16/9`**:橫幅撐滿整頁寬,16:9 會高到占滿第一屏【AI 推導】。同類也用扁的:Sky UI 標準主視覺在桌機是 21:9(<https://sky-ui.cf.sky.com/sections/hero/image-sizes>)、馬里蘭大學 2000 × 720(<https://designsystem.umd.edu/components/image-hero>)、加拿大亞伯達省最寬 1920、最高 600(<https://www.alberta.ca/hero-banner>)。

**數值計算**:consumer 傳 `ratio={16/9}`(= 1.7777...),高 = 寬 ÷ ratio(16:9 = 寬的 56.25%)。

---

## Consumer 範例

```tsx
import { AspectRatio } from '@/design-system/components/AspectRatio/aspect-ratio'

<AspectRatio ratio={16 / 9} className="bg-muted rounded-md overflow-hidden">
  <img src={url} alt="..." className="w-full h-full object-cover" />
</AspectRatio>
```

children 通常要 `className="w-full h-full object-cover"` 讓圖填滿容器。不寫的話圖照自己的比例、最寬到容器寬:比容器小就留空,比容器高就往下溢出(見「邊界案例」)。

---

## 禁止事項

- ❌ **不用 AspectRatio 做 flex/grid layout**(它是 container 鎖比例,不是佈局)
- ❌ **不在 AspectRatio 內放不該鎖比例的 content**(文字 / form / button — 這些應隨內容高)
- ❌ **不重疊多層 AspectRatio**(意義不明,比例衝突)

---

## 邊界案例

- **極端 ratio**:`ratio` 接受任意正數,元件不驗證、不設上下限(`1/10` 極窄高 / `10/1` 極扁都照算);是否合理由 consumer 把關
- **children 超出**:元件不自動裁切 — 超出 ratio 容器的內容會溢出;裁切由 consumer 加 `overflow-hidden`(見 Consumer 範例)
- **媒體原始比例 ≠ 容器 ratio**:呈現由 children 的 `object-cover`(裁滿)/ `object-contain`(留白)決定,元件不介入

## 常見誤解

- **AspectRatio 不是 responsive 佈局工具** — 只鎖比例;寬度仍由父層 / className 控制
- **「直接寫 CSS `aspect-ratio` 就好?」** — DS 內一律消費本元件(既有 primitive 優先;例外:Chart 自帶)

---

## 為何無 ColorMatrix / SizeMatrix / StateBehavior

AspectRatio 只鎖比例,所以:

- **無 color token** → 不建 `ColorMatrix`:背景色由 consumer 用 className 給(慣例 `bg-muted` 作 image placeholder)
- **無 size prop** → 不建 `SizeMatrix`:寬度由 parent / className 控制、高度由 `ratio` 推導,不同尺寸靠外層容器寬度;DS 慣用的 5 種 ratio 在 `Inspector` 切換著看
- **無互動狀態**(hover / focus / active / selected / disabled)→ 不建 `StateBehavior`

對應 anatomy story:`Overview` + `Inspector`(ratio 切換互動)+ `Accessibility`。

---

## A11y 預設

元件本身不引入 a11y 干預,consumer 對 children(如 img)負責 `alt` / `aria-label`。

---

## shadcn 薄包裝說明([來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/aspect-ratio.tsx#L5-L9))

Radix `AspectRatioPrimitive.Root` 的薄包裝:`React.forwardRef` 顯式轉發 ref、`...props` 原封不動傳給 Radix、設 `displayName = 'AspectRatio'`(本 DS 每個對外 export 的統一慣例,React DevTools / Storybook Inspector 才顯示正確名字;shadcn 的 AspectRatio([來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/aspect-ratio.tsx#L5-L9))是不轉發 ref、不設 displayName 的函式元件,只多掛 `data-slot`)。不加任何預設樣式,只把 `ratio` 用 CSS 變數 `--aspect-ratio-value` 交出去,給自己有預設比例的元件讀(Chart,`../Chart/chart.spec.md`「定位」);日後要加預設 className / 自訂 ratio 常數 / 視覺 guard(如強制 border-radius),改這一層。

---

## 相關

- `../Coachmark/coachmark.spec.md` — **本元件 consumer**:media 區預設 `mediaRatio=16/9`
- `../Carousel/carousel.spec.md` — 範例的商品圖用 1:1
- `../FileViewer/file-viewer.spec.md` — **本元件 consumer**:縮圖列
- Radix AspectRatio — `@radix-ui/react-aspect-ratio`
- 本元件 source 與 Radix wrapper contract — production authority

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `file-viewer.spec.md`
