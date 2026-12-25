<!-- @benchmark-cited: D5 retrofit 2026-05-18 — verified 0 world-class DS claim in body; blanket retract removed. -->

# Opacity 設計原則

停用時用「整塊變淡」表示的元件,都用這一個透明度。不是每個元件停用都變淡:多數是逐個元素換成灰階 token(下方「何時用 opacity vs token swap」)。

## Token

下表 utility 欄是允許清單的來源(閘 `scripts/gates/static/token-allowlist-invariant.mjs` 驗 `../utility-registry.json` 的 `opacity.allow` 逐字相等)。

<!-- opacity-scale:start -->
| Token | 值 | Tailwind utility | 用途 |
|-------|-----|-----------------|------|
| `--opacity-disabled` | 0.45 | `opacity-disabled` | 停用時整塊變淡的元件 |
| —(不是 token)| 0 / 1 | `opacity-0` / `opacity-100` | 顯示 / 隱藏切換(淡入淡出的兩端、hover 才出現的動作鈕),**不是透明度角色**:只有全透明與不透明兩端,沒有「半透明」的中間值 |
<!-- opacity-scale:end -->

## 使用規則

### 何時用 opacity vs token swap

停用狀態有兩種視覺策略。**用哪一種的判準與成員,唯一住處是 `../color/color.spec.md`「兩種 disabled 策略:何時用哪個」**;這裡只說兩種各怎麼做：

- **Token swap**（預設）：disabled 時換成專用 token（`fg-disabled`、`bg-disabled`），精確控制每個層的顏色。
- **Opacity blanket**：對整個元件套 `opacity-disabled`，一次處理所有子元素。

同一塊內容只降一次:已換灰階的不再套透明、外層已透明的裡面不再套(0.45 × 0.45 = 0.2 看不見)。同一元件的不同部位可以用不同做法(例:MenuItem 的文字與圖示換灰、列尾自帶顏色的標籤與開關套透明;每一段 → `../../components/Menu/menu-item.spec.md`「選中指示器」下方的停用表)。

**opacity 只負責停用**:error / warning 換語意色(`border-error` 等),hover / active 換 `-hover` / `-active` token,都不改透明度。三個例外是借用同一個 token,不是新的角色:

- DataTable 整表重新整理時(`data-table.spec.md`「狀態處理職責邊界」)。
- 拖曳來源半透(同 spec「Drag visual SSOT」+ `lib/drag-visual.ts`)。
- AppShell 看板範例拖曳中不能放的格(`_board-view.tsx` `cellClassName`;逐字照抄 workspace 看板。原題:看板範例要不要照抄 workspace,user 2026-12-05 逐字「我覺得可以先照抄，但其中的board card確實是針對task客製化，但還是可以照抄」;歸成這類例外是【AI 推導】,BL-268)。

## 為什麼 0.45

0.45 在淺色與深色主題都看得出「這裡有一個控件、且目前停用」。它服務的是**辨識**,不是閱讀:停用控件的文字對比,WCAG 2.1 SC 1.4.3 明文豁免。

兩種主題共用一個值,桌面畫面的字又密,所以取得比 Material 的 0.38([來源](https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/tokens/versions/v0_192/_md-comp-filled-button.scss#L46))與 Atlassian 的 0.4([來源](https://unpkg.com/@atlaskit/tokens@20.9.0/dist/es2019/artifacts/themes/atlassian-light.js))清楚一點;不到 0.5,因為 0.5 不夠像停用,容易誤認成滑過。

## 設計哲學

**(1) 兩種做法並存,以換 token 為主**(我們的做法):每一層各換停用 token 最精確,但 token 會變多;整塊套透明最省事,但圖示、文字、外框該各淡多少分不出來(Bootstrap 的按鈕一律整塊套:[來源](https://github.com/twbs/bootstrap/blob/6e1f75f420f68e1d52733b8e407fc7c3766c9dba/scss/_variables.scss#L840)、[來源](https://github.com/twbs/bootstrap/blob/6e1f75f420f68e1d52733b8e407fc7c3766c9dba/scss/_variables.scss#L967))。哪個元件用哪一種見 `../color/color.spec.md`「兩種 disabled 策略:何時用哪個」。

**(2) 只有一個值,不開一整排透明度**(我們的做法):一個角色一個值,誰都不必猜該挑哪一階。Tailwind 的 5–95 百分比刻度讓每個元件自己挑,同樣是停用就會有深有淺。

## A11y（disabled 訊號不只透明度）

透明度是視覺輔助,不是 disabled 的唯一訊號:語意由 native `disabled` / `aria-disabled` attribute 傳達給輔助技術（SR 朗讀 unavailable,非依賴視覺）,並伴隨互動阻斷（無法觸發 / `cursor-not-allowed`）提供非色彩線索——色弱使用者不依賴 0.45 fade 也能辨識停用狀態。

## 消費者

直接套用 `opacity-disabled` 的元件：Avatar（Field disabled context self-dim）、Button（`aria-disabled` 分支）、MenuItem、Rating（disabled / loading 整塊）、Steps、Switch、PersonDisplay（disabled 整塊,`person-display.tsx#PersonAvatar`）、DataTable（整表重新整理）；拖曳來源半透經 `lib/drag-visual.ts`：SortableList 用 `dragSourceStyle`、TreeView 用 `dragSourceClass`、DataTable；AppShell 看板範例（拖曳中不能放的格,`_board-view.tsx` `cellClassName`）。

## 反向引用

- Disabled 策略選擇框架：`tokens/color/color.spec.md`

本檔搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/opacity.md`。
