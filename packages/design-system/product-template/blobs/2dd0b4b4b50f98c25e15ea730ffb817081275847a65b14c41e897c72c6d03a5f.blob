# 視覺稽核的 13 項:怎麼量、合格線在哪

合格線只住這裡;其他技能指過來,不重抄。

**共同規則**

- 座標以截圖左上角為 0,0,單位 px。同一項的量測點用同一張圖、同一個縮放比例。
- 容差:距離 ±1px(截圖的次像素誤差),比例 ±5%,下面每一項的「相等」「等於」都含;只有第 1 項四邊內距不給容差。
- 合格線的順序:元件規格(沒寫就看它的設計規格頁)→ token 與 pattern 規格 → 本檔。規格寫了什麼值就照什麼值,包含寫明不對稱;寫明不對稱卻沒寫理由的,另記「規格缺口:補理由」。
- 三處都沒寫合格線 → 不判 FAIL,記「規格缺口」。要拿世界級做法當建議時,當場查官方文件或原始碼並附連結;沒有連結的產品名不能當依據。
- 機器已經量的(第一層 `report.json` 的對比與幾何斷言、`audit:a11y`、`lint:imports`)讀結果,不再用眼睛估。

## 1. 4 邊邊距對稱

- **量**:最外層容器(有框的那一層)四個內邊到第一個子元素的距離。
- **合格**:四邊都等於規格宣告的 token 值。規格寫明各邊不同就照規格。四邊不等、規格又沒寫 → FAIL;四邊相等、但規格沒宣告是多少 → 記「規格缺口」。
- **判準住**:元件規格、`node_modules/@qijenchen/design-system/src/tokens/layoutSpace/layoutSpace.spec.md`。
- **例**:日期選擇器量到上 12、右 12、下 8、左 12,規格沒寫下邊不同 → FAIL。

## 2. 垂直對稱(to-top ↔ to-bottom)

- **量**:最上面那個功能元素到容器頂的距離,與最下面那個內容元素到容器底的距離。
- **合格**:兩個距離相等。
- **例**:日期選擇器的箭頭按鈕離頂 12,最後一排日期離底 4 → FAIL。

## 3. 水平 gap 實際值 == gap token 宣告值(hover bg 不可吃掉)

- **量**:同一列相鄰兩個可互動元素「外框到外框」的距離,不是中心到中心。平常與滑過各量一次,看滑過底色、焦點框有沒有超出外框。
- **合格**:兩種狀態都等於宣告的間距。
- **判準住**:`node_modules/@qijenchen/design-system/ds-canonical/references/ui-dev-rules.md`「同 flex 列的互動 slot 幾何鐵律」。
- **例**:16px 的操作鈕滑過底色畫到 24px(該是 18),宣告 8px 的間距只剩約 4px → FAIL。

## 4. Overlay 定位(Badge / Popover / HoverCard / Tooltip)

- **量**:浮層到觸發元件看得到的範圍有多遠;有沒有蓋住觸發元件的內容;靠近視窗邊時有沒有超出視窗。
- **合格**:距離與例外照 `node_modules/@qijenchen/design-system/src/tokens/elevation/elevation.spec.md`「浮層間距（sideOffset）」;不蓋住觸發元件的內容(規格寫明蓋在上面的除外);不超出視窗。
- **徽章**:貼著圖示或頭像的視覺重心,不是貼著按鈕外框的角落(`node_modules/@qijenchen/design-system/src/components/Badge/badge.spec.md`「1. Overlay（疊加在元件角落）」)。

## 5. 圖示與文字對齊

- **量**:圖示的中心與同一行文字的中線(大寫字母高度的中心),不是文字底線。
- **合格**:兩者相等。多行時圖示對第一行(`node_modules/@qijenchen/design-system/src/patterns/element-anatomy/item-anatomy.spec.md`「Prefix 垂直對齊」)。
- **例**:圖示中心比文字中線高 3.5px → FAIL。

## 6. Icon ↔ text gap 一致

- **量**:同一份清單每一列,圖示右緣到文字左緣的距離。
- **合格**:每一列都相等。
- **判準住**:`node_modules/@qijenchen/design-system/src/patterns/element-anatomy/item-anatomy.spec.md`。
- **例**:五列裡四列 8px、一列 12px → FAIL。

## 7. 容器寬度 fill

- **量**:元件外框寬與父容器寬。
- **合格**:規格寫填滿的(上傳區、檔案列、空狀態、欄位)等於父容器寬;規格寫貼內容的(標籤、按鈕)等於內容寬。
- **判準住**:元件規格;欄位照 `node_modules/@qijenchen/design-system/src/components/Field/field-controls.spec.md`「寬度軸(width: fill / hug)」。
- **例**:上傳區在 800px 容器裡只有 600px → FAIL。

## 8. 同 row field 高度對齊

- **量**:同一列並排的輸入框、下拉、按鈕的外框高。
- **合格**:全部相等,且等於這個密度下的欄位高(`node_modules/@qijenchen/design-system/src/tokens/uiSize/uiSize.spec.md`「Field Height」)。
- **例**:輸入框 32、按鈕 32、下拉 28 → FAIL。

## 9. 跨 OS 一致 scrollbar

- **量**:圖上的捲軸有沒有占掉內容寬。
- **合格**:沒有占寬,或規格寫明用自己的捲動盒(例:表格,`node_modules/@qijenchen/design-system/src/components/DataTable/data-table.spec.md`「捲軸(pinned header / column + scroll canonical)」)。刻意隱藏捲軸加淡出的也合格。
- **判準住**:`node_modules/@qijenchen/design-system/ds-canonical/references/build-ui-canonicals.md`「overflow 使用三規則(避免跨 OS 跑版)」。
- macOS 預設把捲軸藏起來,只有 macOS 的圖時記「無法判定」;有沒有用原生捲動,由看程式的稽核報。

## 10. Zoom / step 幅度

- **量**:縮放一格前後各一張圖,同一個固定元素的大小比。
- **合格**:元件規格有寫就照規格(檔案檢視器滾一格約 3%:`node_modules/@qijenchen/design-system/src/components/FileViewer/file-viewer.spec.md`「滑鼠滾一格約 3%」)。規格沒寫的,滾輪或加減鈕一格 1.1–1.25 倍。超出區間就 FAIL:太大會跳過想看的大小,太小要滾很久才有感。
- **區間的依據**:PDF.js 一格 1.1 倍([原始碼](https://github.com/mozilla/pdf.js/blob/v4.10.38/web/ui_utils.js#L18))、OpenSeadragon 滾一格 1.2 倍([原始碼](https://github.com/openseadragon/openseadragon/blob/v5.0.1/src/openseadragon.js#L1308));上限 1.25 是 AI 推導的初值。
- 只管「一格」。直接選 100% 或「符合視窗」不算一格,不套這個區間。

## 11. Dark mode 對比 / token 聯動

- **量**:同一個元件、同一個狀態,亮暗各一張。對比讀第一層 `report.json`,不用眼睛估;眼睛看框線、分隔線、陰影還在不在。
- **合格**:文字對比 ≥ 4.5:1,24px 以上的字或 19px 以上的粗體字 ≥ 3:1(`color.spec.md`「對比門檻」);框線與陰影在深色下仍看得到;規格寫明固定深色的區塊(例:檔案檢視器)在亮色主題下仍是深色。
- **判準住**:`node_modules/@qijenchen/design-system/src/tokens/color/color.spec.md`、`node_modules/@qijenchen/design-system/src/tokens/elevation/elevation.spec.md`「層級」;陰影只用 `--elevation-*`:`node_modules/@qijenchen/design-system/ds-canonical/rules/ui-development.md`「Tailwind 5 條核心」第 3 條。
- **例**:浮層在深色主題下陰影不見 → FAIL。

## 12. Overflow indicator 遮擋

- **量**:淡出範圍與箭頭各蓋住多少;捲到最左、最右時,那一邊的提示有沒有消失。
- **合格**:淡出寬與箭頭預留寬照 `node_modules/@qijenchen/design-system/src/patterns/horizontal-overflow/horizontal-overflow.spec.md`;淡出沒有整個蓋掉一個項目的字或圖示,箭頭沒有壓住項目的字或圖示;到底的那一邊沒有提示。
- **例**:箭頭壓住第一個分頁一半的字 → FAIL。

## 13. 箭頭按鈕定位(Carousel / ImageViewer)

- **量**:左箭頭到左邊、右箭頭到右邊的距離;箭頭的垂直位置;有沒有壓到文字。
- **合格**:左右距離相等,離邊多遠照元件規格或它的設計規格頁(輪播:`node_modules/@qijenchen/design-system/src/components/Carousel/carousel.anatomy.stories.tsx`「離 slide 邊緣 12px」);垂直置中;可以蓋在圖片上,不得壓在文字上(`node_modules/@qijenchen/design-system/src/components/Carousel/carousel.spec.md`「箭頭覆蓋範圍(canonical)」)。
- **例**:左 8px、右 16px → FAIL。

## 不在 13 項裡的

- 規格有寫值、量到超出容差 → 記 `FAIL`:寫量到的值、應該的值、差多少、哪一條規格,由接手修的人照規格修(P2E)。
- 規格沒寫、只是看起來怪 → 記成「額外觀察」:截圖座標加一兩句描述,不寫成 FAIL。同一類在三個以上元件出現,建議加成第 14 項並更新本檔。
