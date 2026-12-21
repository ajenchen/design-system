# @qijenchen/storybook-config

設計系統與產品共用的 Storybook 設定(外掛清單 `preset`、預覽參數與 decorator `preview`)。

## 第三方授權

本套件自己是 MIT(見 `LICENSE`)。用它建出來的 Storybook 靜態站會把 Storybook 本體、外掛與元件用到的第三方程式打包進去,部署出去就是把這些程式散布給每個訪客,所以要照各自的授權附上該附的東西:MIT / ISC / BSD 要版權聲明與授權聲明隨複本附上,Apache-2.0 要附授權全文與套件的 `NOTICE`,MPL-2.0(axe-core,`@storybook/addon-a11y` 帶進來)還要告訴收到的人原始碼在哪、不得刪掉原有的授權聲明(條文:<https://www.mozilla.org/en-US/MPL/2.0/> 第 3.2(a)、3.4 條)。

共用 preset 內建的 `third-party-notices` 外掛(`sharedAddons` 裡的 `@qijenchen/storybook-config/addons/third-party-notices/preset`;原始碼 `addons/third-party-notices/preset.ts` 與 `addons/third-party-notices/plugin.ts`)在建置時自動做這些事:

1. 在建置輸出根目錄寫 `THIRD_PARTY_NOTICES.txt`:預覽實際打包進去的每一個第三方套件(JS、CSS、字型圖片等資產;CSS 也沿 `@import` / `@plugin` 找,所以 Tailwind 編譯時內嵌的 `tailwindcss`、`tw-animate-css` 也算),加上管理介面的 Storybook 本體與各外掛,逐一列出名稱、版本、授權、版權行、在建置裡的檔、原始碼位置與授權全文。全文先用套件自帶的授權檔與 `NOTICE` 檔;套件沒附授權檔時用本套件 `addons/third-party-notices/licenses/` 裡上游同版 git tag 的授權檔,同版找不到才用 package.json 授權欄的 SPDX 標準全文加 author 版權行,並寫明全文來源。
2. 字型(例:Storybook 介面用的 Nunito Sans)讀字型自己的 name 表,列出版權行、授權與檔名,附 OFL-1.1 全文。
3. axe-core 的檔最前面加一行原始碼位置(GitHub 對應版本的 tag 與 npm 該版頁面),原檔頭一字不動。

清單、版本與授權檔都從建置當下實際打包進去的那一份套件讀,不寫死。若缺少授權全文、無法核對散布義務或寫入後讀回的聲明不符，建置會停止並指出原因。`THIRD_PARTY_NOTICES.txt` 要跟著其他檔一起部署。用 `{ ...preset }` 或 `sharedAddons` 就會自動帶到;自己另列 `addons` 時要把這個 preset 一起列進去。外掛另外把建置的模組清單寫在 `node_modules/.cache/qijenchen-third-party-notices/`(不進建置產物),給檢查用。

一般 Vite 網站要隨建置附上聲明時，在 `vite.config.ts` 加入同一個外掛。既有 Storybook preset 已載入，不要再加一次。

舊產品完成受管升級後，仍須核對各個應用的 `vite.config.ts`。這份產品設定由團隊維護，`sync-all` 不會代寫。若缺少聲明，保留原有設定與外掛，只加入下例的匯入和 `thirdPartyNoticesPlugin()` 呼叫。執行原有建置後，核對最終散布的 `THIRD_PARTY_NOTICES.txt` 是否保留實際打包套件的授權與聲明全文。

```ts
import { thirdPartyNoticesPlugin } from '@qijenchen/storybook-config/addons/third-party-notices/preset'
import { defineConfig } from 'vite'

export default defineConfig({ plugins: [thirdPartyNoticesPlugin()] })
```

這項檢查讀取本次建置的模組和素材。自行放在 `public/` 的檔案、手動改寫的程式及部署後另外加入的內容，仍需核對來源與再散布權。產品自己的額外授權限制仍適用。

專案自己的原始碼裡照抄或改寫了第三方程式時,把那份聲明檔交給外掛,它會逐字併進 `THIRD_PARTY_NOTICES.txt`(沒傳就不併):

```ts
addons: sharedAddons.map((addon) =>
  addon === '@qijenchen/storybook-config/addons/third-party-notices/preset'
    ? { name: addon, options: { extraNotices: [{ title: 'my-app: adapted third-party code', path: 'THIRD_PARTY_NOTICES.md' }] } }
    : addon,
),
```

`path` 可以是絕對路徑或相對專案根目錄;檔不在建置就失敗。

加外掛或相依前怎麼查授權(先列進建置產物的相依、再看各授權散布時的要求、同一次查完名稱以外的義務),規則正本在設計系統 repo 的 `packages/design-system/ds-canonical/references/third-party-licenses.md`。

## 從產品原型建立流程

用 `createUiFlow` 建立一則流程 story。開啟時先看全圖，按任務名稱聚焦該段，再按「全圖」回到完整流程。點畫面或標題就能在新分頁操作原型。開啟 Dev Mode 後點元件看規格，用方向鍵切換圖層，按 H 隱藏或顯示標示。把產品放在 `loadPrototype` 內動態匯入，操作檔也避免在頂層載入產品。既有 `prototype` 參數仍可使用，兩者擇一。

```tsx
import { composeStories, type Meta } from '@storybook/react-vite'
import { createUiFlow } from '@qijenchen/storybook-config/ui-flow'
import { sections } from './sections'

export default {
  title: 'Apps/chat/流程',
  id: 'apps-chat-flow',
  tags: ['ui-flow'],
  globals: { theme: 'light', density: 'md' },
} satisfies Meta

async function home() {
  const { default: meta, ClientVersion } = await import('./Chat.stories')
  return composeStories({ default: meta, ClientVersion }).ClientVersion
}

const flow = createUiFlow({
  ...sections,
  loadPrototype: home,
  checkpoint: {
    roots: ['home', 'list'],
    load: async (root) => {
      if (root === 'home') return home()
      const { default: meta, ManageChatsAndSections } = await import('./ManageChatsDialog.stories')
      return composeStories({ default: meta, ManageChatsAndSections }).ManageChatsAndSections
    },
    locate: async (doc, root) => (await import('./enter')).locate(doc, root),
    enter: async (doc, target, root) => (await import('./enter')).enter(doc, target, root),
  },
})
export const Manage = { ...flow, name: '管理聊天室區段', play: flow.play }
```

### 讓流程跟著產品更新

沿用產品的狀態、操作與測試資料。在功能 story 的預設匯出加上 `tags: ['ui-flow']`，再把產品已定義的轉移交給 `defineUiFlow`。每個狀態的 `from` 指向前一個狀態，`run(doc)` 操作真實原型，回傳證明結果已出現的元素。所有操作只用本機測試資料。建置會真的執行這些步驟。

```tsx
import { defineUiFlow } from '@qijenchen/storybook-config/ui-flow'

// openList、openOrder 和 viewOrderLabel 取自產品的測試步驟和文字。
export const orders = defineUiFlow({
  title: '查看訂單',
  start: 'list',
  nodes: {
    list: { title: '訂單清單', detail: '列出可查看的訂單。', run: openList },
    order: {
      from: 'list',
      action: '查看明細',
      trigger: { role: 'button', name: viewOrderLabel },
      title: '訂單明細',
      detail: '核對這筆訂單的收件地址。',
      run: openOrder,
      links: [{ action: '關閉', trigger: { key: 'Escape' }, to: 'list' }],
    },
  },
})
```

在 story 傳入 `createUiFlow({ ...orders, loadPrototype })`。未另行命名的終點會自動成為任務。需要主線和分支時，在對應狀態指定 `journey` 的 `id`、`title`、`goal` 和可選的 `displayFrom`、`branchOf`。路徑由來源關係推導。移除狀態時也要處理指向它的回跳。新增 JSX 按鈕本身無法說明使用者的目的，請從產品的轉移表產生節點，或在產品增加任務時補上對應的操作。

在已安裝 Playwright 與相符 Chromium 的產品加入以下 npm scripts。目錄請換成專案實際使用的路徑。保留既有建置參數。

```json
{
  "build-storybook": "storybook build -o storybook-static && node node_modules/@qijenchen/storybook-config/ui-flow-tools/sync.mjs storybook-static --write",
  "flow:check": "node node_modules/@qijenchen/storybook-config/ui-flow-tools/sync.mjs storybook-static --check",
  "flow:watch": "node node_modules/@qijenchen/storybook-config/ui-flow-tools/watch.mjs build-storybook apps/chat/src packages/platform-ui/src .storybook"
}
```

- **交付**　讓 CI 只發布建置成功的整站。工具從當次 Storybook 索引找出已標記的故事，重播每個狀態，核對操作集合、畫面與連線起點，再一起產生 `ui-flow/<story id>/` 下的流程圖、Mermaid、圖片、連線與檢閱規格。取景失敗會讓建置失敗。不要把舊取景或手寫檔案複製進該輸出目錄。
- **驗收**　`npm run flow:check` 唯讀比對當次靜態站。驗證剛修改的原始碼前要先重新編譯。逐條走過返回、取消、驗證失敗及快速入口，確認操作真的抵達預期畫面。只量到觸發位置不足以證明結果。
- **預覽**　取景同時產生原圖和 `*.thumb.webp`，共用一份連線座標與規格。畫布先讀縮圖，放大停穩後才替可見畫面換原圖。舊版取景和缺少縮圖的站點會用原圖。部署時讓伺服器以 `image/webp` 回傳縮圖，並保留圖片網址的版本參數。連線缺漏時仍可用畫面標題開啟原型，重新同步後再按「重新載入」。
- **開發**　`npm run flow:watch` 第一次與來源變更後都會重建。等建置成功再重新整理 Storybook。使用開發伺服器時，只在 dev 環境把 `../storybook-static/ui-flow` 掛到 `/ui-flow`。勿監看輸出目錄。
- **舊專案**　可繼續傳入 `graph` 和 `steps`。啟用自動同步前，先移除建置時會複製到 `/ui-flow` 的舊 staticDirs。完全沒有啟用標記的乾淨站點會報錯，請檢查標記或在移除最後一則流程時移除建置步驟。

### 焦點提示

畫布、取景與原型預設呈現滑鼠操作。重播時保留真實焦點，讓輸入欄和對話框能直接操作。使用者按 Tab 或方向鍵會顯示鍵盤提示，點滑鼠或觸控時收起。

若某張畫面專門示範鍵盤操作，請在該節點設定 `keyboardDemo: true`，並在重播與快速進入的步驟中重現相同焦點。一般選單請用指標開啟。改動後一併重取畫面與規格，舊的 PNG 已包含當時的焦點框。

### 直接進入任一畫面

每個功能只建一則 story。預設顯示流程，狀態由 [Storybook args](https://storybook.js.org/docs/10.6/writing-stories/args#setting-args-through-the-url) 指定。畫面和來源圓點使用[原生獨立預覽](https://storybook.js.org/docs/10.6/sharing/embed#embed-a-story-without-the-toolbar)連結。右鍵可複製，Ctrl 或 ⌘ 點擊沿用瀏覽器行為。部署在子目錄時，連結沿用該 Storybook 的路徑。

- `?path=/story/apps-chat-flow--manage` 開啟畫布。目錄不會多出各節點的 story。
- `iframe.html?id=apps-chat-flow--manage&viewMode=story&args=node:invalid&uf=play` 在整個分頁操作輸入驗證畫面。網址指向起始狀態，重整會重新進入該狀態。分頁間的資料隔離由原型負責，避免使用共用儲存區保存示範草稿。
- `?path=/story/apps-chat-flow--manage&args=node:invalid` 保留 Storybook 工具列，可以用 Dev Mode 檢閱完整畫面。取景和檢查一律走正式重播步驟。

將要重用的原型傳給 `composeStories` 時，帶入預設設定和對應 story，保留原型裝飾器。每次開啟都會執行產品程式及操作，只能使用隔離的本機測試資料。畫布不再掛載背景原型，舊的 `warmup` 選項已停用。Storybook 仍可能預取鄰近故事的程式碼。

需要加快進入深層畫面時，可選用 `checkpoint`。在 `roots` 用節點 ID 字串陣列列出起點和常用分岔點。每個 ID 都必須完整對應一個現有節點。新分頁依照 `from` 找到距離目的地最近的入口，用 `load` 載入真實畫面，`locate` 等資料完整後回傳代表元素。目標不在入口時，再由 `enter` 操作產品，回傳能證明結果的元素。找不到目標時拋出錯誤，頁面會用 `uf=replay` 從乾淨的原型重播一次。載入與抵達目標各限時 18 秒。完整重播仍失敗時會顯示「重新開啟」，避免把中途畫面當成結果。舊版依賴隱藏框架的快速入口須一併更新。未提供快速入口時直接走正式重播。

### 操作和驗收

`check-gestures.mjs` 檢查觸控、拖曳、圓點與回到畫布的視野。`check-handoff.mjs` 驗證鍵盤焦點、分頁隔離、原位檢閱、放大及關閉 Dev Mode。首次選取後連續縮放和平移 60 幀，核對游標錨點、選取框、距離線和原型位置。分開量測載入畫布、新分頁首次可操作及縮放幀間隔。首次載入和快取命中都要實測。

從 Accessibility 面板檢查畫布。獨立原型連結帶 `uf=play` 或 `uf=replay` 時使用手動無障礙檢查。無此參數的獨立預覽保留自動檢查。部署時為 JS、CSS、JSON 與 HTML 啟用壓縮，帶版本雜湊的資源可長期快取，固定檔名的畫面、規格與清單則需重新驗證。

| 目的 | 操作 |
| --- | --- |
| 看流程 | 從任務切換起點。點畫面外的線或動作標籤看結果。需要確認取消或返回時再打開返回線。 |
| 操作原型 | 點畫面、標題或來源圓點，在新分頁進入該狀態。按 Esc 由原型處理。切回原分頁保留視野，再回原型可繼續編輯。 |
| 查規格 | 開啟 DS Dev Mode，點畫面中的元件，或點標題放大檢閱。檢閱不執行產品操作。按 Shift + Esc 離開放大檢閱，關閉 Dev Mode 回到畫布。 |
| 量距 | 點選後看四周的間距。再移到同一畫面的另一個元件，紫框保留選取，青框標出比較對象，紅線顯示水平或垂直距離。重疊時面板顯示 0 px。移開就回到原選取。縮圖與放大檢閱都能使用。 |
| 移動 | 拖曳縮圖或空白處、按住空白鍵或中鍵拖曳、滑動觸控板、單指拖曳或滾動滾輪。Shift 加滾輪可左右移動。 |
| 縮放 | Ctrl 或 ⌘ 加滾輪，以游標為中心。雙指捏合時，畫面跟著兩指中點移動。畫布有焦點時，鍵盤加減跟隨游標。游標在畫布外或按工具列加減時，以可見畫布中央縮放。 |
| 重新定位 | 點百分比或按 0 檢視中央畫面的原尺寸。中央是留白時，優先選用可見的已選畫面，再找最近的畫面。點「適合視窗」或按 1 看完整流程，長流程會自動縮到 6% 以下。 |

紅線與面板使用原型的 CSS px。縮放只改變顯示比例。預設量到同一排或同一欄最近的元件，沒有相鄰元件的方向則量到容器外框。過長的預設線或放不下的數字請看面板。盒模型另列到父層內容區的距離。兩者相差的部分可能包含邊框及內距。

取景與即時檢閱共用同一套四周量距。更新套件後重新取景，讓舊畫面也包含當時的相鄰元件距離。首次檢閱會先顯示取景時量到的外框、尺寸、間距、樣式與 token。原型就緒後即可查看圖層、模擬狀態和原始規則。一般瀏覽不讀取規格檔。開啟 Dev Mode 後，移入或選取畫面才按需載入，最多保留兩張。

取景時若有指定 `trigger.hoverText`，檢閱會用樣式重現該文字所在列的滑入狀態。需要 JavaScript 才能顯示的互動請在重播步驟明確還原。若實際目標已經不同，保留取景規格與量距，請檢查取景檔及原型是否來自同一版。

仍要手動取景的舊專案更新共用套件後，用 `shots.mjs --write` 重新取景，將同一次產生的 PNG、`anchors.json` 和 `*.spec.bin` 一起放進 Storybook 靜態目錄，重建後執行 `--check` 與 `check-handoff.mjs`。只用可公開的測試資料。舊版畫面、檔案不符或無法判定的邊緣仍會等原型實際量測。

在已安裝 Playwright 的專案執行 `node node_modules/@qijenchen/storybook-config/ui-flow-tools/check-tokens.mjs`，可離線檢查 Dev Mode 的樣式來源。文字可能繼承頁面或浮層的樣式。圖示的 currentColor 沿用目前文字色。只有能追溯到實際宣告的變數才標為使用中，同值僅列在診斷。

取景、畫布、手勢與交接檢查請使用本機的靜態 Storybook，網址直接指向含有 story ID 的 `iframe.html`。這些檢查只允許同來源的 GET 和 HEAD。請使用直接回應資源的網址，重新導向、讀取失敗、寫入及 WebSocket 都會使驗證失敗。

在 DS 與已同步的消費端專案使用 `ui-flow` 技能取得接入範例。流程連線與畫面由 `node_modules/@qijenchen/storybook-config/ui-flow-tools/` 提供的指令量測與比對。瀏覽器檢查使用產品專案的 Playwright。只在流程 story 引用這個入口，其他 story 不需載入畫布。
