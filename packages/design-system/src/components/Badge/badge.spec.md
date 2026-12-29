---
component: Badge
family: self-contained
variants:
  critical:
    when: "最高優先級通知 — 錯誤計數 / 緊急徽章（例:未讀私訊）"
    world-class: ["Polaris Badge tone=critical", "Material Badge error", "Ant Badge status=error / count"]
  high:
    when: "高優先級通知 — 主要計數（待審 PR 數）與提示點"
    world-class: ["Polaris Badge tone=info", "Material Badge primary"]
  medium:
    when: "中優先級提示 — 次級計數（議題數）"
    world-class: ["Polaris Badge tone=info subtle", "Ant Badge status=processing"]
  low:
    when: "低強度指示 — 使用者切 tab 才看的計數（側欄、分頁上的總數）"
    world-class: ["Polaris Badge tone=new"]
sizes: {}
traits:
  - hasVariants
  - isMatrixHeavy
benchmark:
  - Ant Design Badge: github.com/ant-design/ant-design/tree/master/components/badge
  - MUI Badge: github.com/mui/material-ui/tree/master/packages/mui-material/src/Badge
  - Polaris Badge: github.com/Shopify/polaris/tree/main/polaris-react/src/components/Badge
---

# Badge 設計原則

## 定位

Badge 是通知計數指示器，用於未讀數量、待辦計數、狀態紅點。不是分類標籤（那是 Tag）。

**Layout Family**：非上述 family — self-contained primitive（獨立視覺，無 slot 結構）。

**實作基礎**：純視覺 atom——styled span，無 external primitive base。

---

## 何時用

- **通知計數**：收件匣未讀數（3）、待辦事項數（12）、notification center 新訊息數
- **狀態紅點**（dot 模式,只 critical/high）：新功能提示、「有新內容」不需具體數字的單一 attention 點
- **疊加在互動元件右上角**：Button iconOnly + Badge 通知 icon（鈴鐺 + 3）

## 何時不用

**Badge、Tag、Chip 的分界(唯一住處)**:只看放的是什麼、能不能按。

| 你要放的是 | 用 | 原因 |
|------|------|------|
| 一個數字,或「有東西要看」這件事本身 | `Badge` | 小,貼在圖示角或標籤後面,只回答「有沒有」「多少」 |
| 用文字說的分類、狀態、角色(「已出貨」「Beta」「Admin」)、多選後的已選值 | `Tag` | Badge 只有數字與圓點兩種模式,**不放文字**;狀態由文字說,`color` 只輔助掃視,見 `../Tag/tag.spec.md`「何時用」 |
| 使用者會點它來篩選或切換 | `Chip` | Badge 與 Tag 都不能按 |
| 人在不在線 | Avatar 的 `status` | 在線狀態不是待看的通知,`../Avatar/avatar.spec.md` |
| 還在載入 | `CircularProgress` | Badge 是數字或圓點,載入用轉圈 |

---

## 層級（Variant）

層級說的是**錯過這則內容會怎樣**,不是 Badge 要多顯眼。**從 `low` 起跳,有明確理由才升**:critical 的顏色要少見,才有急迫的意思。

| Variant | 視覺 | 使用者錯過會怎樣 |
|---------|------|------------------|
| `low`（起點）★ cva default | 灰底灰字（neutral-3 + neutral-7） | **無影響**:只是「目前有這麼多」 |
| `medium` | 淺藍底藍字（bg-info-subtle） | **輕微不便**:少了資訊,但不影響主要流程 |
| `high` | 藍底白字（bg-info） | **有感影響**:工作會堆積、待辦會過期,但不是立即傷害 |
| `critical` | deep-orange 底白字（bg-notification = `--color-deep-orange-6`,hue 38;不是類別色的紅 hue 25） | **直接傷害**:資料遺失、錯過機會、帳戶出問題 |

### Dot 變體（只 `critical` / `high`;2026-06-05 commit `9254e6cc` 記為 user 拍板 Option A,查無原話 —— 2026-12-06 knowledge-prune 改標 AI 推導）

**圓點只接 `critical` / `high`,預設 `critical`**(型別擋住 `medium` / `low`)。圓點只有 6px、沒有文字,只回答「這裡有沒有東西要看」:淡灰與淺藍的點幾乎看不見,一顆點也分不出四級輕重;要分輕重就用數字。中性、未啟用的實心灰點走 presence 的 `--status-offline`,不是 Badge。

### 選 level 的流程

從 `low` 開始問,有理由才往上一級,沒理由就停:

1. 被動計數（Inbox 總數、已完成數、分頁的內容總數）→ **`low`**
2. 供參考、可以晚點看的資訊（評論數、可更新數）→ **`medium`**
3. 有感影響的待辦（未完成 task、未讀的通知、已套用 filter 數）→ **`high`**
4. 要立刻處理的急迫（錯誤計數、付款失敗、未讀私訊）→ **`critical`**

### 具體場景對照（從 low 起跳順序）

流程分不清時,用這幾個界線最近的例子比:

| 場景 | Level | 為什麼 |
|------|-------|--------|
| Inbox 總數、Archive / Trash 數量 | `low` | 參考數字,不用採取動作 |
| Email / 聊天的**未讀**訊息 | `critical` | 錯過就錯過溝通 |
| Active toggle 的套用數（Filter [3]、Bold pressed 的套用數） | `high`（或 `medium`） | 補充「目前套用了幾個」,不是急迫 |
| 新功能提示(dot) | `high` | 重要但可以延後 |
| 通知中心 bell icon 的數字 | `high` 或 `critical` | 看裡面的通知,全是急迫才 critical |
| 名字叫 Inbox / 收件匣的未讀數 | 看裡面裝什麼 | 信件、聊天訊息 → 照上面「未讀訊息」那一列;等你處理的項目、通知(提及、指派)→ `high`,同通知中心那一列。例:側欄展示「混合內容」的 Inbox 是待處理議題 → `high`【AI 推導】 |

### 色彩硬規則（不可違反）

- critical 永遠是 `bg-notification`(deep-orange-6),high 不用這個顏色:換了色,「急迫」的意思就散了。
- 不為了「視覺統一」把 badge 降 level,也不為了「強調」把 low 升 level:level 是「這件事多重要」的承諾,使用者靠它分配注意力。
- 一個畫面**最多 1–2 個 `critical`**。更多時,先檢查是不是把不急的事標成了 critical。同一份清單每一列各自的未讀數是同一件事,合起來算一個,不因為列多就降級(`../../patterns/element-anatomy/item-anatomy.stories.tsx` 的對話清單就是這樣用;這一句是 AI 推導)。

### 層級與容器的關係：雙重約束

**最後用的 level = 內容的急迫程度,與容器的可見度下限,取較高的那個**。

- **Contrast floor（可見度下限）**：container 的 bg 決定 badge **至少** 要是哪個 level 才看得清(底色越深、下限越高)。下限只往上推、不封頂:內容更急時照樣再升。

### 三種常見情況

| 情況 | 內容該用 | 可見度下限 | 最終 | 說明 |
|------|---------|----------------|------|------|
| **Case 1：內容 ≥ 下限** | `high` | `low`（text button）| `high` | 照內容用 |
| **Case 2：內容 < 下限** | `low`（passive count）| `critical`（primary button）| `critical` | 被容器逼上去——**設計錯配訊號** |
| **Case 3：後來業務升級** | 原 `high` → 新 `critical` | `low` / `medium`（按下的淺灰底）| `critical` | 內容升,最終跟著升 |

### 各容器的 contrast floor 對照

| 容器 | 可見度下限 | 怎麼用 |
|------|----------------|---------------------|
| text / tab item / icon button（透明 / 極淺） | `low` | 照內容用 |
| secondary / tertiary（淺底帶邊框，含 secondary+danger） | `low` | 照內容用 |
| checked（按下的狀態，通常淺灰或 subtle 底） | `low` / `medium` | 多數照內容用；底色較深時下限提高 |
| primary（飽和深底） | `critical` | low / medium / high 都會被逼上去（high 跟按鈕同一個藍,只剩白字、看不出徽章形狀）；critical 直接用 |
| primary+danger（紅底） | 不放徽章 | critical 跟按鈕同一個顏色(deep-orange-6) |

### Case 2 是設計錯配訊號

內容是 low、容器卻逼到 critical(差兩級以上),代表 **badge 放錯地方**,不是該升級。可以這樣改:

1. **換容器**:primary 強調動作,被動計數跟它矛盾 → 按鈕降成 tertiary,badge 回到 low。
2. **用圓點代替數字**:只說「有東西」,不搶主要動作。
3. **移到外面**:計數放在按鈕旁邊的標籤,不疊在按鈕上。
4. **乾脆不放**:被動資訊在強調的按鈕上本來就次要。

內容本身就急(Case 1、Case 3)時,level 高永遠合法。

---

## 字體例外：`text-[10px]`（documented micro-indicator 例外）

數字用 `text-[10px]`,不用 `text-footnote`:它的語意是法律文字與來源標注。這個例外只給 Badge 與 OverflowIndicator:

- **行高跟著外層,不另寫 `leading-*`**:寫在字級前面,會不會被 `tailwind-merge` 刪掉要看裝到哪一版;寫在字級後面,就跟外層不一致,數字上下偏半個像素。

- **為什麼不用 12px(caption)**:16×16 的圓裡 12px 的字沒有留白。
- **為什麼不加新字級 token**:全系統只有這兩處用,為它們開一個 token 太多。
- **其他元件不得比照**:先問 12px 是不是就夠;真的不夠,跟這兩處一起討論。

---

## 模式：Count vs Dot

先問：「**使用者想知道『有沒有』還是『多少』？**」知道有就夠 → `dot`;數量會改變他先做哪一件 → `count`。

### Count — 精確數字

- **例**:未讀訊息數、錯誤數、待辦事項數、購物車品項數。
- **形狀**:高度固定、比 Field 元件小;個位數是正圓,多位數變膠囊,由數字長度決定(值見 `badge.tsx`)。
- **空值 / 零值**:不傳 `count`(`undefined` / `null`)→ 整顆不出現;`count={0}` → 照實顯示「0」。0 沒有意義(多數通知)就不傳,有意義(報表計數)才傳。不做 `showZero` 開關:零值有沒有意義由資料決定,元件不猜(Ant [ant.design/components/badge](https://ant.design/components/badge)、MUI [mui.com/material-ui/api/badge](https://mui.com/material-ui/api/badge/) 預設也不顯示零)。

### Dot — 存在性指示

- **例**:新功能提示、「有新內容」、unsaved changes 標示(在線狀態不是徽章 → Avatar `status`,`../Avatar/avatar.spec.md`)。
- **如果 count 永遠顯示 max+（例如 99+）**：代表資訊超出計數承載力——改用 dot 或提高 max threshold，別讓使用者永遠看到「99+」失去數字價值。

---

## Max 上限的選擇

| Max | 適合場景 | 原因 |
|-----|---------|------|
| `max={9}` | 錯誤 / 嚴重告警 / 關鍵 task | 超過 9 代表資料異常,或流程要重新設計 |
| `max={99}`（常見預設） | 一般通知、訊息 | 多數產品平常就在這個範圍 |
| `max={999}` | 高頻通知 | 99+ 變成常態時升到這裡 |
| 無 `max` | 要照實反映的資料（報表計數） | 寬度由設計側處理 |

---

## 放置模式（Placement）

三種放法:Inline(跟標籤並列)、Overlay(疊在角上)、Standalone(獨立)。**先考慮 Inline;容器只有一個視覺重心、沒有文字標籤時才用 Overlay**。

### 判斷流程（企業 > 消費級）

1. 容器有文字標籤嗎(分頁、選單項、區段標題、清單列)?有 → **Inline**。
2. 沒有標籤,但只有一個視覺重心嗎(純圖示按鈕、純圖示、頭像)?是 → **Overlay**。
3. 沒有宿主元件,自己就是一個狀態(「● 同步失敗」的一列)→ **Standalone**。

工作用的畫面多半是「標籤 + 計數」,所以 Inline 最常見;讀屏也直接念得出「文件 12」,Overlay 要另外把數量寫進 `aria-label`。

### 1. Overlay（疊加在元件角落）

```tsx
// ✅ Canonical:Button 的 overlayBadge prop — badge 內部貼 icon 右上角
<Button variant="tertiary" size="sm" iconOnly startIcon={Bell}
        aria-label="通知 (3 則)"
        overlayBadge={<Badge count={3} variant="high" />} />

// ✅ Avatar 走自己的 badgeCount / status prop(見 avatar.spec.md)
<Avatar alt="Ada" size={40} status="online" badgeCount={3} />

// ❌ Anti-pattern:手刻 relative + absolute 定位 button chrome 角落
<div className="relative inline-flex">
  <Button iconOnly startIcon={Bell} />
  <Badge count={3} className="absolute -top-1 -right-1" />  // ← 離 icon 太遠
</div>
```

- **定位看視覺重心**:badge 的中心對齊圖示或頭像的右上角,不對齊按鈕外框 —— 按鈕有內距,對外框會讓 badge 飄離圖示。Button 的 `overlayBadge` 內部就是這樣包;自己包圖示時,`relative` 放在圖示外層。
- **讀屏**:宿主元件的 `aria-label` 要包含 badge 的資訊(見「無障礙」)。

### Overlay 適用元件 canonical(2026-04-20)

**Overlay 只疊在「單一視覺重心」元件上**:純圖示按鈕(`iconOnly`)、頭像、純圖示。**禁止疊在**:

- **有文字的按鈕**:按鈕比圖示寬很多,badge 會跑到按鈕右邊緣,看不出跟圖示有關。改成 `iconOnly`,或把 badge 移到文字後面(Inline)。
- **主要按鈕(primary)**:底色會把 badge 逼到 critical,見「Case 2 是設計錯配訊號」。

**一個元件有幾個具名的位置,就最多疊幾個**:Button 只有 `overlayBadge` 一個,所以只能疊一個;Avatar 有 `status`(右下)與 `badgeCount`(右上)兩個,各佔一角、意思不同,可以同時出現。要說兩件事,就合併成一個 badge(數字 + level),或重想資訊怎麼放。

### 2. Inline（跟 label 並列）

Tab / Menu item / Section title 旁邊顯示計數。

```tsx
<div className="flex items-center gap-2">
  <span>文件</span>
  <Badge count={12} variant="low" />
</div>
```

- 用 `gap` 隔開,不用 `absolute`;有標籤的場景做成 Overlay,標籤和 badge 會看起來無關
- **放在清單列 / 選單項裡**：緊跟名字、放那一行的最右邊、還是整列的最右邊,照 `../../patterns/element-anatomy/row-suffix.spec.md`「列後面的東西:三個位置」(每一列都有、要上下比較的計數 → 行尾,右緣對齊;本段的緊跟寫法只用在分頁、區段標題這類單一標籤)

### 3. Standalone（獨立狀態指示）

狀態圓點加描述文字並列,沒有宿主元件;通常是 dot 模式。

```tsx
<div className="flex items-center gap-2">
  <Badge dot variant="critical" aria-label="同步失敗" />
  <span>同步失敗</span>
</div>
```

---

## 無障礙

Badge 必須讓 screen reader 使用者獲得**同等資訊**——不能只靠視覺（顏色 / 位置）傳達意義。

### 數字變了會自動播報

Badge 預設 `role="status"`:數字改變時讀屏自動念出來。外層自己也會在數字改變時念出來,或同一頁有很多顆會一起變時,傳別的 `role`(例 `role="img"`)關掉。按鈕 `aria-label` 裡寫著數量不算「外層也會念」:它只在焦點移到按鈕時才念,數字變了不會出聲,所以通知鈴鐺照預設【AI 推導】。

### aria-label 模式

**Count 模式**：badge 的數字會被讀出，但需要 context 才有意義。在 parent 元件加 aria-label 整合主內容 + 計數：

```tsx
<Button
  iconOnly
  startIcon={Bell}
  aria-label="通知 (3 則未讀)"
  overlayBadge={<Badge count={3} variant="critical" />}
/>
```

**Dot 模式**：無文字 → screen reader 完全看不到 → **必須**給 `aria-label`：

```tsx
<Badge dot variant="critical" aria-label="有新訊息" />
```

### 色彩不獨立承載意義（color-blind）

色盲使用者可能分不出 critical 與 high,所以 level 一定要有顏色以外的線索:數字或 `aria-label` 說出具體內容(「3 則緊急錯誤」,不是「紅色 badge 3」),或旁邊的圖示、文字標籤說出意思。

---

## 禁止事項

- ❌ 不用 Badge 做分類標籤——那是 Tag(「何時不用」)
- ❌ dot 模式不帶 `aria-label`——無文字的 dot 對 screen reader 完全不存在
- ❌ 單靠顏色傳達 urgency(「色彩不獨立承載意義」)
- ❌ 一個元件疊加**多個同類 badge**(signal crowding),例:手刻「右上 count + 右下 dot」——看元件提供幾個具名的位置(「Overlay 適用元件 canonical」)
- ❌ Overlay badge 的 `absolute` 定位相對於 interactive chrome(button / card padding)——要對齊圖示或頭像(「1. Overlay」)
- ❌ Count 永遠顯示 max+（如永遠 99+）——改用 dot 或升高 max
- ❌ 為了「視覺統一」把所有 badge 降 level、為了「強調」把 low 升 level、為了 contrast 把 low 跨兩級以上往上推

---

## 為何無 StateBehavior

Badge 不能互動,沒有 hover / focus / active / selected / disabled;依附的元件(Button / Nav Item)才有自己的狀態。數字改變是資料更新,不是狀態切換。

對應 anatomy story:`Overview` + `Inspector` + `ColorMatrix` + `Accessibility`。無 `SizeMatrix`:數字與圓點兩種模式的尺寸都固定,在 `Inspector` 看。

---

## 相關

- `../Tag/tag.spec.md` — 分類標籤、狀態標記（三者分界住本 spec「何時不用」）
- `../Avatar/avatar.spec.md` — `badgeCount` 內部消費 `<Badge variant="critical">`（遵循本 spec）;`status` 是 Avatar 自有 presence dot（內部 SVG,非 Badge 系統）,兩者可並存,詳該 spec
- `../Button/button.spec.md` — iconOnly Button + Badge overlay 通知 icon 的組合模式
- `../Chip/chip.spec.md` — 可互動 filter（不是 Badge 的用途）
- `../CircularProgress/circular-progress.spec.md` — Loading 狀態指示(取代 Spinner)

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `avatar.spec.md`
- `button.spec.md`
- `overflow-indicator.spec.md`
- `sidebar.spec.md`
- `tag.spec.md`
