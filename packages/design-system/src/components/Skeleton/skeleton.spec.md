---
component: Skeleton
family: self-contained
variants: {}
sizes: {}
traits: []  # 2026-07-04 audit:移除幻影 isMatrixHeavy(spec body「為何無 Matrix」明文 rationale + 0 matrix stories,trait 與自家宣告矛盾)
benchmark:
  - Ant Design Skeleton: github.com/ant-design/ant-design/tree/master/components/skeleton
  - MUI Skeleton: github.com/mui/material-ui/tree/master/packages/mui-material/src/Skeleton
  - Polaris SkeletonBodyText: github.com/Shopify/polaris/tree/main/polaris-react/src/components/SkeletonBodyText
---

# Skeleton 設計原則

## 定位

Skeleton 是**載入中的內容佔位符**——在資料載入完成前，用灰色色塊模擬真實內容的形狀與排版，讓使用者預期即將出現的佈局。

**Layout Family**：非上述 family — self-contained primitive（獨立視覺，無 slot 結構）。

**實作基礎**：shadcn passthrough——純 CSS opacity-pulse div（`animate-pulse`，不透明度脈動，非掃光/漸層動畫）。本 DS 保留 shadcn 原結構 + 橋接 DS token([來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/skeleton.tsx#L3-L10))。

---

## 何時用

**判準:版面長怎樣已經知道,只差資料。**

- **初次載入資料的 list / table / card grid**：保留內容形狀讓使用者預期佈局(table = DataTable 的 `loading`,表頭與骨架由它照欄位畫,不在外層自己拼:`../DataTable/data-table.spec.md`「十三、狀態處理職責邊界」)
- **非同步載入的 dashboard widget / chart**：資料抵達前保留既定版面區域，降低 cumulative layout shift
- **內容切換後的短暫載入**：router 切換、tab 切換後的過渡狀態

**同一筆資料到齊,再一起換掉骨架**(例:成員列的姓名和信箱都拿到才換掉整列;確定沒有信箱就顯示「-」):只剩一格還是骨架時,看不出這筆是還在載入還是本來就沒有【AI 推導】。同類:Ant 的 `Skeleton` 用一個 `loading` 把頭像、標題、段落一次換成內容(<https://ant.design/components/skeleton>);Primer 以一筆為單位,載好一筆就顯示、不等整份清單(<https://primer.style/product/ui-patterns/loading/>);Carbon 把整頁分批載入(<https://carbondesignsystem.com/patterns/loading-pattern/>)。

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 小區塊 / 按鈕內的 loading、整頁載入、有百分比的進度 | 照 `../CircularProgress/circular-progress.spec.md`「定位 + 姊妹元件分界(SSOT)」選 | 骨架只占內容的位置,不說「正在處理」 |
| 確認「沒有資料」的空狀態 | `Empty` | Empty 是「確定沒有」,Skeleton 是「還沒來」 |
| 錯誤 / 失敗狀態 | `Alert` + 重試 | Skeleton 無錯誤語意 |

---

## Skeleton vs CircularProgress

**知道版面長怎樣、內容第一次載入 → Skeleton**(先把位置留好);其他等待用 `CircularProgress`。整張選擇表(含整頁載入、有百分比、時間長短)住 `../CircularProgress/circular-progress.spec.md`「定位 + 姊妹元件分界(SSOT)」。

**超過 3 秒建議換手**:改成有說明的載入畫面 `<Empty icon={<CircularProgress size={48}/>} description="正在載入訂單…" />`,說明點名在載入什麼。超過 10 秒還用骨架是違規:使用者會懷疑是不是卡住。

---

## 禁止事項

- ❌ 用 Skeleton 代替空狀態（用 `Empty`）或錯誤（要明確提示加解決方法）
- ❌ 形狀跟真實內容差很多——預期被打破，體感更慢
- ❌ 超過 10 秒還用 Skeleton（超過 3 秒起就建議換手，見上一段）

---

## 為何無 Inspector / ColorMatrix / SizeMatrix / StateBehavior

Skeleton 只是一塊會脈動的占位,刻意沒有變體:

- **無 Inspector**:Skeleton 唯一變因是「形狀」(w / h / rounded),由 consumer 透過 className 決定;怎麼畫出像內容的形狀看 `Overview`。
- **無 ColorMatrix**:底色固定 `bg-muted`(照 `color.spec.md`「Static Subtle」段「placeholder / 退化」),深色主題由 token 自動切換。載入中沒有好壞,不加顏色變體。
- **無 SizeMatrix**:沒有 size prop,尺寸要跟內容一樣,由 className(`w-32 h-4`)或外層決定。
- **無 StateBehavior**:只有顯示與不顯示,不能互動。

對應 anatomy story:`Overview`(底色與常見形狀)+ `Accessibility`。

---

## A11y 預設

Skeleton 是**純視覺 loading placeholder**,預設 ARIA 行為:

- **不自動帶 ARIA**:它只是一個有脈動的 div(`{...props}` 原樣傳遞)。讀屏不該念一堆占位塊,要藏起來時由使用端在容器設 `aria-hidden="true"`
- **`aria-busy="true"` 由使用端的容器設**(如 DataTable / Card / Sidebar group),告訴讀屏這一區還在載入;資料到了就拿掉,同時卸載 Skeleton
- **不取得 focus**
- **動畫**:要求減少動態時停止脈動(`skeleton.tsx` 的 `motion-reduce:animate-none`):占位塊靜止後仍看得懂。脈動是自動循環的動畫,WCAG 2.2.2 Pause, Stop, Hide(Level A)靠這一條滿足。**例外(2026-09-09)**:一次數百格、只活幾十到幾百毫秒的佔位(DataTable 快速捲動的列殼,`../DataTable/data-table-scroll-performance.spec.md`「快速捲動的列殼」)傳 `className="animate-none"` 關掉脈動 —— 幾百個透明度動畫會讓畫面跟不上捲動(實測空白幀 42 → 20);形狀、底色、元件都仍是本 Skeleton
- **替代文字**:超過 3 秒的載入,建議換成有說明的載入畫面,讀屏才知道在載入什麼(見「Skeleton vs CircularProgress」)
- **包進有語意的容器時**,名稱由那個容器給;Skeleton 沒有文字、沒有互動,不需要 label

## 相關

- `../CircularProgress/circular-progress.spec.md` — 載入中該用哪一種的唯一住處
- `../Empty/empty.spec.md` — 確定沒有資料的空狀態
- `../Alert/alert.spec.md` — 錯誤 / 失敗狀態
- `../../tokens/color/color.spec.md` — Skeleton 底色 token（`bg-muted`）
- 搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/skeleton.md`

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `data-table.spec.md`
- `progress-bar.spec.md`
