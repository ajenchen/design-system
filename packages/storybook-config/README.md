# @qijenchen/storybook-config

設計系統與產品共用的 Storybook 設定(外掛清單 `preset`、預覽參數與 decorator `preview`)。

## 第三方授權

本套件自己是 MIT(見 `LICENSE`)。用它建出來的 Storybook 靜態站會把 Storybook 本體、外掛與元件用到的第三方程式打包進去,部署出去就是把這些程式散布給每個訪客,所以要照各自的授權附上該附的東西:MIT / ISC / BSD 要版權聲明與授權聲明隨複本附上,Apache-2.0 要附授權全文與套件的 `NOTICE`,MPL-2.0(axe-core,`@storybook/addon-a11y` 帶進來)還要告訴收到的人原始碼在哪、不得刪掉原有的授權聲明(條文:<https://www.mozilla.org/en-US/MPL/2.0/> 第 3.2(a)、3.4 條)。

共用 preset 內建的 `third-party-notices` 外掛(`sharedAddons` 裡的 `@qijenchen/storybook-config/addons/third-party-notices/preset`;原始碼 `addons/third-party-notices/preset.ts` 與 `addons/third-party-notices/plugin.ts`)在建置時自動做這些事:

1. 在建置輸出根目錄寫 `THIRD_PARTY_NOTICES.txt`:預覽實際打包進去的每一個第三方套件(JS、CSS、字型圖片等資產;CSS 也沿 `@import` / `@plugin` 找,所以 Tailwind 編譯時內嵌的 `tailwindcss`、`tw-animate-css` 也算),加上管理介面的 Storybook 本體與各外掛,逐一列出名稱、版本、授權、版權行、在建置裡的檔、原始碼位置與授權全文。全文先用套件自帶的授權檔與 `NOTICE` 檔;套件沒附授權檔時用本套件 `addons/third-party-notices/licenses/` 裡上游同版 git tag 的授權檔,同版找不到才用 package.json 授權欄的 SPDX 標準全文加 author 版權行(套件沒寫 author 就寫「套件沒有提供版權行」並附 npm 頁面),並寫明全文來源。
2. 字型(例:Storybook 介面用的 Nunito Sans)讀字型自己的 name 表,列出版權行、授權與檔名,附 OFL-1.1 全文。
3. axe-core 的檔最前面加一行原始碼位置(GitHub 對應版本的 tag 與 npm 該版頁面),原檔頭一字不動。

清單、版本與授權檔都從建置當下實際打包進去的那一份套件讀,不寫死。遇到缺少授權全文、授權不在可自動核對的清單這類情況，建置照樣完成：畫面印出警告，`THIRD_PARTY_NOTICES.txt` 開頭與那個套件的一節標「Needs manual review (需要人工確認)」並寫原因，散布前請逐條確認。想改成直接中止，傳 `strict: true`（Storybook 寫在這個 preset 的 `options`，Vite 寫成 `thirdPartyNoticesPlugin({ strict: true })`）。後面的外掛換掉或截短這份聲明時，同樣印出警告；傳了 `strict: true` 才中止。`THIRD_PARTY_NOTICES.txt` 要跟著其他檔一起部署。用 `{ ...preset }` 或 `sharedAddons` 就會自動帶到;自己另列 `addons` 時要把這個 preset 一起列進去。外掛另外把建置的模組清單寫在 `node_modules/.cache/qijenchen-third-party-notices/`(不進建置產物),給檢查用。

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

用 `createUiFlow` 建立流程 story。開啟時先看全圖，按任務名稱聚焦該段，再按「全圖」回到完整流程。點畫面標題，那張畫面就放到最適合畫布的大小。按標題後方的外開按鈕，在新分頁操作原型。點畫面則直接開啟 Dev Mode，原地看元件規格。把產品放在 `loadPrototype` 內動態匯入，操作檔也避免在頂層載入產品。既有 `prototype` 參數仍可使用，兩者擇一。

```tsx
import { composeStories, type Meta } from '@storybook/react-vite'
import { createUiFlow } from '@qijenchen/storybook-config/ui-flow'
import { orders } from './order-flow'

export default {
  // 商店和訂單都是舉例，標題照專案自己的目錄寫
  title: 'Apps/shop/訂單',
  id: 'shop-orders',
  tags: ['ui-flow'],
} satisfies Meta

async function orderPage() {
  const { default: meta, OrderPage } = await import('./Orders.stories')
  return composeStories({ default: meta, OrderPage }).OrderPage
}

const flow = createUiFlow({
  ...orders,
  loadPrototype: orderPage,
  checkpoint: {
    roots: ['list', 'form'],
    load: async (root) => {
      if (root === 'list') return orderPage()
      const { default: meta, OrderForm } = await import('./OrderForm.stories')
      return composeStories({ default: meta, OrderForm }).OrderForm
    },
    locate: async (doc, root) => (await import('./enter')).locate(doc, root),
    enter: async (doc, target, root) => (await import('./enter')).enter(doc, target, root),
  },
})
export const Manage = { ...flow, name: '管理訂單', play: flow.play }
```

### 放在哪裡、怎麼分

一個功能一個資料夾：Storybook 目錄裡，標題相同的流程和文件會排在一起。小功能只放流程就夠；有畫面上看不出來的規則，再加一份文件，排在最前面。

- **放哪裡**　專案已有目錄規則就照它。沒有規則時，放進讀者找這個功能時會先打開的那一組。工具靠 `ui-flow` 標記找到流程，不看資料夾名稱，不必為流程另開一層。
- **怎麼命名**　標題用讀者平常對這個功能的叫法。`name` 寫讀者要完成的事，和流程的 `title` 相同。
- **怎麼分**　同一條流程的各個狀態是同一張畫布上的節點，不各開一則 story。已經有 story 就更新它。一則可以放好幾條任務，看主題清不清楚、讀者好不好找、好不好懂。主題不同就分開。
- **要不要文件**　先問「拿掉它，接手的人會做錯什麼？」答得出來才寫。流程和 DS Dev Mode 看得到的步驟、元件、尺寸與設計代碼，連過去就好，不抄一份。只跟一個元素有關的，寫成那個元素的備註。
- **怎麼寫**　流程說明、備註和文件都一樣。用讀者平常說的話，寫具體的人、動作和結果，不用縮寫和行話。同一件事只寫一次，刪掉也不影響判斷的句子就刪。寫得出規則就不逐一列情況，讓讀者自己推得出沒寫到的：「出貨前都能取消，出貨後只能退貨」一句，就不用替每種訂單狀態各寫一段。
- **跟著產品改**　照「讓流程跟著產品更新」接好之後，流程圖由建置重播產生，走不通建置就失敗，不用另外改圖。文件沒有抄畫面，所以只有規則變了才要改，而且和程式在同一次修改裡改。檢查結果會過期，寫怎麼查，不抄結果。只改文件不會改到產品。
- **好幾處都用到的規則**　好幾個功能都用到的，寫在這個產品「總覽」的文件（還沒有就照下面「沒有畫面的功能」建一份），其他功能連過去。網頁和 app 都有的功能也只寫一份，`.md` 放在兩邊共同的上一層，兩邊都讀它；只有一邊才有的規則，註明是哪一邊。

文件的內容寫在 Markdown，和流程 story 放在同一個程式資料夾（網頁和 app 共用的除外）。Storybook 用一個很短的 `訂單.mdx` 把它顯示出來：

```mdx
import { Markdown, Meta } from '@storybook/addon-docs/blocks'
import * as Flows from './OrderFlows.stories'
import doc from './訂單.md?raw'

<Meta of={Flows} name="說明" />

<Markdown>{doc}</Markdown>
```

- **點資料夾先看到文件**　點資料夾會打開排第一的那一個。在 `.storybook/main.ts` 的 `stories` 把 `.mdx` 列在 story 前面，例如 `['../apps/**/*.mdx', '../apps/**/*.stories.tsx']`，順序反了會先打開流程。專案自己寫了 `storySort` 函式的，同標題回傳 0 就會照這個順序。
- **沒有畫面的功能**　例如每晚自動結算，把 `of={Flows}` 換成 `title="Apps/shop/每日結算"`，資料夾裡就只有文件。
- **連到流程**　寫 `[退款流程](?path=/story/shop-orders--refund)`。
- **圖**　Storybook 只會顯示 Mermaid 的原始碼。原始碼存成 `結算.mmd`，以後改它再重轉；轉成 `結算.svg` 放在旁邊，在 `.mdx` 加 `import chart from './結算.svg'`，再用 `<img src={chart} alt="每日結算的順序" />` 放進去。

### 讓流程跟著產品更新

沿用產品的狀態、操作與測試資料。在流程 story 的預設匯出加上 `tags: ['ui-flow']`，再把產品已定義的轉移交給 `defineUiFlow`。每個狀態的 `from` 指向前一個狀態，`run(doc)` 操作真實原型，回傳證明結果已出現的元素。所有操作只用本機測試資料。建置會真的執行這些步驟。

```tsx
import { defineUiFlow } from '@qijenchen/storybook-config/ui-flow'

// openList、openForm 和 saveEmpty 操作真實原型，沿用產品的測試步驟。
export const orders = defineUiFlow({
  title: '管理訂單',
  start: 'list',
  nodes: {
    list: { title: '訂單清單', detail: '列出處理中的訂單。', run: openList },
    form: {
      from: 'list',
      action: '新增訂單',
      trigger: { role: 'button', name: '新增訂單' },
      title: '填寫訂單',
      detail: '收件地址必填。',
      run: openForm,
      links: [{ action: '取消', trigger: { role: 'button', name: '取消' }, to: 'list' }],
    },
    invalid: {
      from: 'form',
      action: '儲存',
      trigger: { role: 'button', name: '儲存' },
      title: '地址沒填',
      detail: '指出缺少的收件地址，訂單還沒儲存。',
      run: saveEmpty,
    },
  },
})
```

在 story 傳入 `createUiFlow({ ...orders, loadPrototype })`。未另行命名的終點會自動成為任務。需要主線和分支時，在對應狀態指定 `journey` 的 `id`、`title`、`goal` 和可選的 `displayFrom`、`branchOf`。路徑由來源關係推導。移除狀態時也要處理指向它的回跳。新增 JSX 按鈕本身無法說明使用者的目的，請從產品的轉移表產生節點，或在產品增加任務時補上對應的操作。

在已安裝 Playwright 與相符 Chromium 的產品加入以下 npm scripts。最後一行的 `src` 換成專案實際的原始碼目錄，可以列好幾個。保留既有建置參數。

```json
{
  "build-storybook": "storybook build -o storybook-static && node node_modules/@qijenchen/storybook-config/ui-flow-tools/sync.mjs storybook-static --write",
  "flow:check": "node node_modules/@qijenchen/storybook-config/ui-flow-tools/sync.mjs storybook-static --check",
  "flow:watch": "node node_modules/@qijenchen/storybook-config/ui-flow-tools/watch.mjs build-storybook src .storybook"
}
```

- **交付**　讓 CI 只發布建置成功的整站。工具從當次 Storybook 索引找出已標記的故事，重播每個狀態，核對操作集合、畫面與連線起點，再一起產生 `ui-flow/<story id>/` 下的流程圖、Mermaid、圖片、連線與檢閱規格。取景失敗會讓建置失敗。不要把舊取景或手寫檔案複製進該輸出目錄。
- **取景時間**　`--write` 同時取多格，預設依核心數最多 8 格，機器較慢時用 `UI_FLOW_WORKERS` 調整。畫面用到的檔案、流程、瀏覽器和工具都沒有變就沿用上次結果，只重取改到的。結果放在 `node_modules/.cache/ui-flow`，也可用 `UI_FLOW_CACHE` 指定。讓部署服務在建置之間保留這個目錄才有效。加 `--fresh` 可全部重取。`--check` 一律全部重取，不沿用。
- **瀏覽器和中文字型**　取景的電腦要有瀏覽器和中文字型；沒有瀏覽器建置會失敗，沒有字型圖片裡的中文會變成方框。Netlify 這類建置機兩樣都沒有，取景前先裝：`netlify.toml` 裡每一處 `npm run build-storybook` 前面加 `npx --no-install playwright install chromium &&`（產品範本有兩處），字型也要在這之前裝好。
- **驗收**　`npm run flow:check` 唯讀比對當次靜態站。驗證剛修改的原始碼前要先重新編譯。逐條走過返回、取消、驗證失敗及快速入口，確認操作真的抵達預期畫面。只量到觸發位置不足以證明結果。
- **預覽**　取景同時產生原圖和 `*.thumb.webp`，共用一份連線座標與規格。畫布先讀縮圖，畫面畫得比縮圖寬時換成原圖，剛打開時也一樣；縮圖夠大就不換。舊版取景和缺少縮圖的站點會用原圖。部署時讓伺服器以 `image/webp` 回傳縮圖，並保留圖片網址的版本參數。連線缺漏時仍可用畫面標題開啟原型，重新同步後再按「重新載入」。
- **開發**　`npm run flow:watch` 第一次與來源變更後都會重建。等建置成功再重新整理 Storybook。使用開發伺服器時，只在 dev 環境把 `../storybook-static/ui-flow` 掛到 `/ui-flow`。勿監看輸出目錄。
- **舊專案**　可繼續傳入 `graph` 和 `steps`。啟用自動同步前，先移除建置時會複製到 `/ui-flow` 的舊 staticDirs。完全沒有啟用標記的乾淨站點會報錯，請檢查標記或在移除最後一則流程時移除建置步驟。

### 備註

備註說明畫面上看不出來的規則，例如不同錯誤各顯示什麼。寫在節點的 `notes`，用和觸發點相同的方式指名元素，不填座標。

```ts
notes: [
  { target: saveOrder, text: '送出後不能再改收件地址。' },
  {
    target: { visibleText: '無法儲存，請再試一次。', scope: orderDialog },
    text: `依使用者能做什麼，顯示不同內容。
- 離線：連線後再試。
- 訂單已被別人修改：請重新載入。
完整說明見[錯誤處理](?path=/docs/guides-errors--docs)`,
  },
]
```

- **編號**　整條流程連續編號，不用自己寫。縮小時元素旁顯示編號，滑過或點選就能看內容。放大到放得下時，編號移到文字前面，細線接到元素。Dev Mode 面板用同一個編號。
- **格式**　換行分段。`- ` 開頭是項目清單，`1. ` 開頭是編號清單。`[文字](網址)` 是連結，只收 `https://` 和同一個 Storybook 的 `?path=/story/`、`?path=/docs/`，在新分頁開啟。
- **字級**　14px、行高 21px，畫布和 Dev Mode 面板一樣。依據 2026-12-25 repo 擁有者：「用來閱讀且可能很長的字至少要14吧」。這條只管流程備註，因為內容多長由寫的人決定。面板其他文字、標籤和線上的動作名稱不在此限。
- **位置**　取景時量測。元素找不到、重複、看不見、被遮住或沒有規格時，取景中止。備註不會默默指到別的元素。文字的意思是否仍正確，要由改畫面的人確認。
- **放哪裡**　備註只出現在寫的那一格。整張畫面的說明寫在 `detail`。每次都成立的規則寫在元件規格，備註用連結指過去。
- **寫多少**　要不要寫、怎麼寫，照「放在哪裡、怎麼分」。錯誤用同一句訊息就夠時，不寫備註。一張畫面不超過三則，每則不超過約六行，超過就拆成兩張畫面。畫面兩側放不下時，文字往畫面下方接著排，下一列畫面跟著往下讓。

### 焦點提示

首次載入與重播保留控制項的實際焦點，不顯示鍵盤導覽框。按 Tab 開始鍵盤導覽時顯示焦點，點滑鼠或觸控後收起。

若某張畫面專門示範鍵盤操作，請在該節點設定 `keyboardDemo: true`，並在重播與快速進入的步驟中重現相同焦點。一般選單請用指標開啟。改動後一併重取畫面與規格，舊的 PNG 已包含當時的焦點框。 返回線使用實際可點的按鈕或選項。一般畫布和 Mermaid 隱藏鍵盤回跳，只有來源節點指定 `keyboardDemo: true` 才畫出。

### 直接進入任一畫面

開啟 story 先看到流程，狀態由 [Storybook args](https://storybook.js.org/docs/10.6/writing-stories/args#setting-args-through-the-url) 指定。標題後方的外開按鈕是原生連結，可從瀏覽器選單複製網址，部署於子目錄也會保留對應位置。工具列換過主題或密度時，新分頁照著開，和 Storybook 自己的「Open in isolation mode」相同。

- `?path=/story/shop-orders--manage` 開啟畫布。目錄不會多出各節點的 story。
- `?path=/story/shop-orders--manage&args=node:invalid&singleStory=true&uf=play` 在 Storybook 開啟地址沒填的狀態。`singleStory` 是 Storybook 內建的單一範例模式，新分頁只有工具列和這個畫面，沒有其他範例的目錄，電腦寬度時也沒有「Show addon panel」的按鈕，其餘和開啟一般 story 相同。Storybook 切換範例的快速鍵（如 Alt+→）在這裡停用，免得換到別的範例又沒有目錄可以回來。帶 `uf` 的舊連結會自動改用這個模式。重新整理回到指定狀態。避免讓不同分頁共用示範草稿。
- `iframe.html?id=shop-orders--manage&viewMode=story&args=node:invalid&uf=play` 只開預覽，沒有 Storybook 工具列。取景和正式重播仍使用沒有快速入口的網址。

將要重用的原型傳給 `composeStories` 時，帶入預設設定和對應 story，保留原型裝飾器。每次開啟都會執行產品程式及操作，只能使用隔離的本機測試資料。畫布不再掛載背景原型，舊的 `warmup` 選項已停用。Storybook 仍可能預取鄰近故事的程式碼。

需要加快進入深層畫面時，可選用 `checkpoint`。在 `roots` 用節點 ID 字串陣列列出起點和常用分岔點。每個 ID 都必須完整對應一個現有節點。新分頁依照 `from` 找到距離目的地最近的入口，用 `load` 載入真實畫面，`locate` 等資料完整後回傳代表元素。目標不在入口時，再由 `enter` 操作產品，回傳能證明結果的元素。找不到目標時拋出錯誤，頁面會用 `uf=replay` 從乾淨的原型重播一次。載入與抵達目標各限時 18 秒。完整重播仍失敗時，分頁停在走到的那一步，和一般 story 的 `play` 失敗相同，原因寫在瀏覽器的 console，重新整理會再走一次。舊版依賴隱藏框架的快速入口須一併更新。未提供快速入口時直接走正式重播。

### 等待時的回饋

滑過、點選、拖曳和縮放要立刻有反應，不等資料。需要等的地方先給可用的內容，等超過約半秒才顯示提示，平常不閃。

| 等待 | 讀者看到什麼 | 太久或失敗 |
| --- | --- | --- |
| 打開畫布 | 先出現流程格與標題，標題和外開按鈕立即可用。提示正在載入連線或畫面。 | 10 秒後說明載入較久，可按「重新載入」。 |
| 點選畫面 | 立刻框出該畫面，面板說明正在讀取規格。超過 1 秒時畫布也顯示提示，可取消。 | 規格讀不到時改開原型並說明。最後仍失敗則說明原因，可重試。 |
| 元件名稱 | 尺寸與規格先出現。面板在名稱會出現的位置說明正在載入。名稱到了，下面的內容不會移動；先展開的階層清單維持原來的高度，放不下的列在清單裡捲動。只有選到的不是元件時例外：名稱到了才知道沒有「元件」可寫，那一列收起來，下面往上移一列。之後再選就一次到位。 | 10 秒後說明載入較久，可重新整理頁面。讀取失敗時，重新開啟 Dev Mode 可重試。 |
| 檢查原型 | 保留目前的規格，按鈕停用並顯示正在開啟。 | 保留規格，說明原因，可再試。 |
| 在新分頁開原型 | 和開啟一般 story 相同，只有 Storybook 自己的等待圈。畫面出來後，看得到操作一步步走到指定狀態。 | 重新整理會從頭再走一次。 |

### 操作和驗收

`check-gestures.mjs` 檢查觸控、拖曳、標題聚焦、回到畫布的視野，以及畫布底下那一層接不接得住滾輪。`check-handoff.mjs` 驗證鍵盤焦點、分頁隔離、首次點選、原位量距、取消選取與關閉 Dev Mode。對有完整規格的畫面，分別在一般檢閱和手動開啟原型後連續縮放和平移各 60 幀，核對游標錨點、選取框、距離線和原型位置。分開量測載入畫布、新分頁首次可操作及縮放幀間隔。首次載入和快取命中都要實測。

從 Accessibility 面板檢查畫布。獨立原型連結帶 `uf=play` 或 `uf=replay` 時使用手動無障礙檢查。無此參數的獨立預覽保留自動檢查。部署時為 JS、CSS、JSON 與 HTML 啟用壓縮，帶版本雜湊的資源可長期快取，固定檔名的畫面、規格與清單則需重新驗證。

| 目的 | 操作 |
| --- | --- |
| 看流程 | 圓點標示操作起點，箭頭指向結果。按任務名稱聚焦後，點線上的動作標籤移到對應畫面。需要查看回跳時開啟「返回線」。同一步可以由兩個操作完成時，兩條線都直接顯示；開出分支的那一步除外，第二條開啟「返回線」才顯示。視窗或面板改變大小時，流程圖的排法不變，只調整位置和縮放。每條任務一列，起點和任務標題齊左。 |
| 開關面板 | Storybook 的面板（Controls、Accessibility、DS Devmode 等）一開始收著，換範例也不會自己打開。打開時都在右側：按工具列的「Show addon panel」、按 Alt+A、開啟 Dev Mode、檢閱時點畫面裡的元素，或直接點流程畫布上的畫面。打開後換範例仍開著。可以用面板右上角的按鈕移到下方，下次照你放的位置。 |
| 看清一張畫面 | 點畫面標題，那張畫面連同標題放到最適合畫布的大小，但不超過原尺寸。改變視窗大小會跟著調整。標題後方的圖示固定在右邊，對齊畫面右緣。標題放不下時截短，滑過看得到全文。整張畫面外面的 2px 藍框表示鍵盤停在這張畫面上。點動作標籤跳到的那一張，標題和原本的 1px 細邊一起變藍，按 Esc 或點空白處一起恢復。兩種線縮放多少都一樣粗。檢閱畫面裡的元素時，紫框只畫在選取的元素上。按任務名稱或「全圖」回到較大範圍。 |
| 操作原型 | 按標題後方的外開按鈕，在新分頁開啟同一則 story 的指定狀態。分頁先自動走完前面的步驟，走到之前點畫面或按鍵都沒有作用，游標顯示為讀取中，走到了就能操作。開啟 Dev Mode 仍可使用。切回畫布保留原視野。看全圖時按鈕跟著標題縮小，能按的高度仍補到 24 px，除非上方緊接著任務名稱或另一張畫面。手機或寬度不到 880 px 的視窗，會照取景的 1440×900 排版，再縮小到看得見整張，要看細節就用手指放大網頁。 |
| 看備註 | 有備註的元素旁邊有編號，任何大小都能滑過、聚焦或點選。放大後，文字在畫面外展開，細線接到元素。整塊文字都看得到時，編號移到文字前面，元素旁只留小點；有一部分在視窗外時，元素旁仍是編號，會壓到流程的起點或別的編號時移到元素的另一邊。指著編號放大到文字展開時，元素旁的小點或編號會移到游標下，接著縮放都對準同一則備註。點編號或文字會選取該元素，Dev Mode 面板列出這張畫面的全部備註，可在面板切換。工具列的「備註」可全部隱藏。只要流程裡有一則備註，每張畫面的標題旁都會出現 ⓘ，說明整張畫面；沒有備註的流程不顯示。 |
| 查規格 | 點畫面直接檢閱該位置的元素，觸發點和線條不會攔截點擊。點畫布留白或按 Esc 取消選取。面板只顯示最後選取的那一個：點畫面就放掉畫布外的，在畫布外點別的就取消畫面裡的。開啟原型分頁後也可切換 Dev Mode。 |
| 認元件 | 面板的「元件」列、圖層清單和畫布標籤直接顯示設計系統的公開元件名稱，如 `Button`。點到元件內部時顯示「Button 內」，產品傳進按鈕的圖示也這樣說明位置。不是設計系統元件畫的，例如產品自己寫的原生標籤，就沒有「元件」這一列。產品自己包裝的元件不列自己的名稱，標的是裡面用到的設計系統元件。元件收到會產生內容的函式時，例如表格的自訂格，分不清裡面是誰畫的，就只標元件最外層，裡面不標。表格自己的列、表頭格和儲存格仍標得出來，寫「DataTable 內」。行事曆的格線、星期列和日期格也一樣，寫「Calendar 內」，格子裡的事件不標。標題和圖層清單寫出圖示在 `lucide-react` 的現行名稱，如「圖示 · Funnel」。選到圖示時，「圖示來源」列出套件和舊名，程式裡用哪一個名稱都查得到。圖示當成一個整體，裡面的線條只在 DOM 模式列出。圖表、插圖這類大張或長條的 svg 叫「圖形」，不寫「圖示來源」。設計系統和產品自己畫的圖示不在這個套件裡，「圖示來源」會照實說明；標題「·」後面如果有字，是圖示的無障礙名稱。名稱讀取失敗時面板會說明。名稱來自套件的公開匯出，正式建置壓縮後仍一致。舊取景沒有這項資料，重取後才會顯示。 |
| 放大鏡 | 在 Dev Mode 將游標移到縮小的畫面上，或用一指按住。右下角固定顯示游標或手指下的原尺寸細節。工具列的放大鏡按鈕可開關。 |
| 量距 | 點選後看四周的間距。再移到同一畫面的另一個元件，紫框保留選取，青框標出比較對象，紅線顯示水平或垂直距離。重疊時面板顯示 0 px。移開就回到原選取。 |
| 移動 | 拖曳縮圖或空白處、按住空白鍵或中鍵拖曳、滑動觸控板、單指拖曳或滾動滾輪。Shift 加滾輪可左右移動，往回滾同樣幾格會回到原處。畫布有焦點時，方向鍵每次移動一小段，Page Up 和 Page Down 移動將近一個畫布高。 |
| 縮放 | Ctrl 或 ⌘ 加滾輪，以游標為中心，一格放大約四分之一，網頁放大幾倍、滾輪一格分幾次送都一樣，以下情況除外。畫布嵌在別的網站，或瀏覽器跑在別台電腦、只傳畫面回來時，讀不到網頁放大幾倍，超過 150% 一格會變小；後者在 Linux 上，網頁一放大就不準。在這兩種環境裡，一格分幾次送的滾輪在 150% 以內也不準。焦點在網址列時按住 Ctrl 轉這種滾輪，一格會大到兩倍以上，滑鼠先動一下就恢復。一格分 15 次送的滾輪，網頁放大到 300% 以上會差兩到四成。Linux 上按住 Ctrl 兩指滑，開頭連著兩次以上剛好是一格的幾分之幾時，會少放大 6% 到 22%，往回滑也回不到原處；兩指捏合不受影響。電腦忙時，一格分 12 或 15 次送的滾輪第一次若剛好送到三分之二或五分之四格，那一次會當成一整格。往前滾幾格、再往回滾同樣幾格，會回到原本的大小與位置；反向的那一刻畫面就停住，不再往前。雙指捏合時，畫面跟著兩指中點移動。畫布有焦點時，鍵盤加減跟隨游標。游標在畫布上時，Ctrl 或 ⌘ 加「＋」「－」也放大縮小畫布，不放大網頁。游標在畫布外或按工具列加減時，以可見畫布中央縮放。 |
| 放大整個網頁 | 游標移到側欄、面板或流程工具列，按住 Ctrl 轉滾輪，或按 Ctrl／⌘ 加「＋」「－」，照瀏覽器原本的方式放大。瀏覽器跑在別台電腦、只傳畫面回來時，放大網頁的是讀者自己電腦上的瀏覽器，這一頁攔不到，所以畫布底下墊了一層看不見、上下左右都捲得動的區域，讓滾輪有東西可以捲。畫面載入時浮在畫布上的提示也在這一層上。畫布不會跟著動，停手 0.4 秒那一層就回到中間。這種瀏覽器有兩種情形照樣會放大整個網頁：它不看頁面捲不捲得動；或畫布還沒出現，畫面上只有 Storybook 自己的載入圈，那時還沒有這一層。一般瀏覽器在畫布出現以前，在畫布的位置轉滾輪也不放大網頁，只有網頁剛出現的最初約 0.1 秒例外，瀏覽器那時還不讓網頁攔。Ctrl 或 ⌘ 加 0 在哪裡都能還原網頁。觸控板捏合只縮放畫布，在畫布外沒有作用。 |
| 重新定位 | 點百分比或按 0 檢視中央畫面的原尺寸。中央是留白時，優先選用可見的已選畫面，再找最近的畫面。點「適合視窗」或按 1 看完整流程，長流程會自動縮到 6% 以下。 |

放大鏡只輔助辨識縮圖。拖曳、縮放、游標或量距標記靠近右下角時，它會原地隱藏。移開後仍在同一角落。檢閱中的即時原型和已放到原尺寸的畫面不顯示放大鏡。

紅線與面板使用原型的 CSS px。縮放只改變顯示比例。預設量到同一排或同一欄最近的元件，沒有相鄰元件的方向則量到容器外框。過長的預設線或放不下的數字請看面板。盒模型另列到父層內容區的距離。兩者相差的部分可能包含邊框及內距。

點選畫面即可查看當時的圖層、尺寸、間距、樣式和 token。滑鼠移入靜止的畫面或直接點選時才載入規格檔，最多保留兩張。一般檢閱有資料就不啟動原型。看完一個元件可以在面板切換父層、子層或同層，也可以直接點另一個元件。

要模擬狀態或查看原始規則，請在面板按「檢查原型」。只有原型中的元件和所選位置、尺寸相符才會切換。不同裝置的字型或排版可能不同，對不上時面板會保留畫面上的規格。需要查看目前的產品狀態，也可以按標題後方的外開按鈕，在新分頁檢閱。若有指定 `trigger.hoverText`，原型會用樣式重現該文字所在列的滑入狀態。需要 JavaScript 才能顯示的互動請在重播步驟明確還原。

仍要手動取景的舊專案更新共用套件後，用 `shots.mjs --write` 重新取景，將同一次產生的 PNG、`anchors.json` 和 `*.spec.bin` 一起放進 Storybook 靜態目錄，重建後執行 `--check` 與 `check-handoff.mjs`。只用可公開的測試資料。重新同步以取得完整的圖層關係與量距。缺少可用規格或無法判定命中位置時才會自動載入原型量測。

在已安裝 Playwright 的專案執行 `node node_modules/@qijenchen/storybook-config/ui-flow-tools/check-tokens.mjs`，可離線檢查 Dev Mode 的樣式來源。文字可能繼承頁面或浮層的樣式。圖示的 currentColor 沿用目前文字色。只有能追溯到實際宣告的變數才標為使用中，同值僅列在診斷。

取景、畫布、手勢與交接檢查請使用本機的靜態 Storybook，網址直接指向含有 story ID 的 `iframe.html`。這些檢查只允許同來源的 GET 和 HEAD。請使用直接回應資源的網址，重新導向、讀取失敗、寫入及 WebSocket 都會使驗證失敗。

在 DS 與已同步的消費端專案使用 `ui-flow` 技能取得接入範例。流程連線與畫面由 `node_modules/@qijenchen/storybook-config/ui-flow-tools/` 提供的指令量測與比對。瀏覽器檢查使用產品專案的 Playwright。只在流程 story 引用這個入口，其他 story 不需載入畫布。
