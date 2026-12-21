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

用 `createUiFlow` 建立一則流程 story。首屏先顯示畫布、連線和截圖。把產品放在 `loadPrototype` 內動態匯入，操作檔也避免在頂層載入產品。既有 `prototype` 參數仍可使用，兩者擇一。

```tsx
import { composeStories, type Meta } from '@storybook/react-vite'
import { createUiFlow } from '@qijenchen/storybook-config/ui-flow'
import graph from './sections.json'
import { steps } from './steps'

export default {
  title: 'Apps/chat/流程',
  id: 'apps-chat-flow',
  globals: { theme: 'light', density: 'md' },
} satisfies Meta

const flow = createUiFlow({
  graph,
  steps,
  warmup: ['home', 'options', 'list', 'new', 'section'],
  loadPrototype: async () => {
    const { default: meta, ClientVersion } = await import('./Chat.stories')
    return composeStories({ default: meta, ClientVersion }).ClientVersion
  },
})
export const Manage = { ...flow, name: '管理聊天室區段', play: flow.play }
```

### 先看流程，停留後立即操作

`warmup` 預設關閉。從 JSON 或 JavaScript 傳入時要用節點 ID 字串陣列。格式不符時會提示並停用預備，仍可手動進入。只列出可在本機假資料上安全執行、無須焦點的節點，並包含起點。掛載或操作會送出請求、寫入資料、開分頁、執行分析追蹤或需自動聚焦時，請排除該步及後續步驟。掛載本身有副作用時，省略整個選項。背景執行和產品共享來源，無法隔離寫入。

畫布在 Storybook 內閒置時準備一份原型。滑鼠停留或鍵盤移入某張圖，會沿路徑準備到第一個未列入的動作之前。例圖可先開啟「填寫區段名稱」。若選「區段已建立」，等點進去才會填字和按 Create。跳到其他支線、背景準備失敗或尚未開始時，按所點的節點開啟。切換到 Dev Mode、分頁隱藏、開啟省流量或連線提示為 3G 以下時不預備。平移和縮放會中斷尚未完成的背景工作。

用 `check-handoff.mjs` 檢查鍵盤焦點和同一份文件的接手。另測直接點、停留後點、跨圖、重播與返回，以及準備途中開啟 Dev Mode 點一次查規格。驗收要能操作真正的按鈕，並確認點進去的那一下沒有觸發產品動作。分開記錄首圖、點擊到可操作、背景流量與縮放掉幀。

從 `@storybook/react-vite` 匯入 `composeStories`，明確傳入故事與預設設定，以保留原型的裝飾器。網址加上 `&args=node:節點ID` 可直達對應狀態。用全新分頁開啟正式建置，確認產品程式尚未載入時已能看圖、縮放、跳轉。Storybook 可能在首屏之後預取鄰近的故事。

流程嵌在 Storybook 時，從 Accessibility 面板執行檢查，避免每次進入原型或改選都重新掃描。獨立的 `iframe.html` 保留自動檢查。量開啟速度時分開記錄外框、首張可操作的圖片和進入原型的時間。部署時請為 JS、CSS、JSON 與 HTML 啟用壓縮，帶版本雜湊的資源可長期快取，固定檔名的畫面、規格與清單則需重新驗證。

| 目的 | 操作 |
| --- | --- |
| 看流程 | 從任務切換起點。點畫面外的線或動作標籤看結果。需要確認取消或返回時再打開返回線。 |
| 操作原型 | 點畫面或圓點先進入，再按原型裡的按鈕。Esc 留給原型。按「回到流程」或 Shift + Esc 返回原位置。 |
| 查規格 | 開啟 DS Dev Mode，點畫面中的元件，或點標題放大檢閱。檢閱不執行產品操作。暫時檢閱其他畫面後，關閉 Dev Mode 可接續原本的草稿。 |
| 移動 | 拖曳縮圖或空白處、按住空白鍵或中鍵拖曳、滑動觸控板、單指拖曳或滾動滾輪。Shift 加滾輪可左右移動。 |
| 縮放 | Ctrl 或 ⌘ 加滾輪，以游標為中心。雙指捏合時，畫面跟著兩指中點移動。畫布有焦點時，鍵盤加減跟隨游標。游標在畫布外或按工具列加減時，以可見畫布中央縮放。 |
| 重新定位 | 點百分比或按 0 檢視中央畫面的原尺寸。中央是留白時，優先選用可見的已選畫面，再找最近的畫面。點「適合視窗」或按 1 找回目前流程。 |

首次檢閱會先顯示取景時量到的外框、尺寸、間距、樣式與 token。原型就緒後即可查看圖層、模擬狀態和原始規則。一般瀏覽不讀取規格檔。開啟 Dev Mode 後，移入或選取畫面才按需載入，最多保留兩張。

更新共用套件後，用 `shots.mjs --write` 重新取景，將同一次產生的 PNG、`anchors.json` 和 `*.spec.bin` 一起放進 Storybook 靜態目錄，重建後執行 `--check` 與 `check-handoff.mjs`。只用可公開的測試資料。舊版畫面、檔案不符或無法判定的邊緣仍會等原型實際量測。

在已安裝 Playwright 的專案執行 `node node_modules/@qijenchen/storybook-config/ui-flow-tools/check-tokens.mjs`，可離線檢查 Dev Mode 的樣式來源。文字可能繼承頁面或浮層的樣式。圖示的 currentColor 沿用目前文字色。只有能追溯到實際宣告的變數才標為使用中，同值僅列在診斷。

取景、畫布、手勢與交接檢查請使用本機的靜態 Storybook，網址直接指向含有 story ID 的 `iframe.html`。這些檢查只允許同來源的 GET 和 HEAD。請使用直接回應資源的網址，重新導向、讀取失敗、寫入及 WebSocket 都會使驗證失敗。

在 DS 與已同步的消費端專案使用 `ui-flow` 技能取得接入範例。流程連線與畫面由 `node_modules/@qijenchen/storybook-config/ui-flow-tools/` 提供的指令量測與比對。瀏覽器檢查使用產品專案的 Playwright。只在流程 story 引用這個入口，其他 story 不需載入畫布。
