# dialog.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/Dialog/dialog.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## Body 底部內距寫死的經過

規則留在 `dialog.spec.md`「Layout」。

2026-11-17 前這一行寫死 `pb-[var(--layout-space-bottom)]`,「大檔位:對話框裡放表格」的表格底下因此是 48、照規則應 16 / 24【AI 推導 2026-11-17:照規則 4 既有的表落地,不是新規則】

## Viewport Inset 的公式與浮層寬度經過

規則留在 `dialog.spec.md`「Viewport Inset」。

—— AI agent 浮層的左側(2026-09-16 起;2026-10-14 前是「蓋板寬 = 容器 − inset」撐滿,現在寬度照紀錄、inset 是下限)與 Menu 浮層的右側

## 舊名 autoHeight 的停用與遷移

規則留在 `dialog.spec.md`「高度」。

舊名 `autoHeight?: boolean`(等同 `height="hug"`)2026-09 停用、2026-11-15 移除,不留舊名(user 2026-11-15 原話「我認為還是 beta 的狀況下都不要再顧及所有向後相容的部分」;0.x 相容政策 = `ds-canonical/references/props-naming.md`「相容政策」)。升版對照:`autoHeight` → `height="hug"`、`autoHeight={cond}` → `height={cond ? 'hug' : 'fill'}`。DS 內部 2026-10-20 已遷完 30 處用法(27 處在 DS 原始碼、3 處在閘的夾具);閘 `scripts/gates/browser/overlay-story-contract-invariant.mjs` S3 擋文件與範例把它寫回來(型別已不收)。

## 高度閘 H5 的由來

規則留在 `dialog.spec.md`「高度」。

**閘**:`scripts/gates/browser/dialog-height-invariant.mjs` —— H1 兩種模式回報同一個上限、H2 上限 = 視窗 − inset×2 且小於視窗且不溢出、
H5(2026-09-12 新增)在所在區塊高 240px 下掃**每一支** dialog / sheet story(【AI 推導 2026-11-29】所在區塊照「Viewport Inset」與「最大高度」的公式 `min(100svh, 所在區塊高) − inset*2`:一般 dialog 是視窗;放在 `portalContainer` 舞台裡的,把視窗調到舞台高 = 240 再量,不拿視窗 240 代替舞台高),驗「沒有後代畫到容器外」+「捲到底後
最後一個互動元素完整可見」。H5 有**自己的**對照組 `--selftest-h5`(既有 `--selftest` 會拿掉高度上限、
把 dialog 變成 99904px 高,那樣誰都不會溢出,H5 的條件永遠觸發不了);`--selftest-h5` 還原
容器 overflow 與 Tabs 的 flex,實測精準抓到 `展示--with-tabs-in-header`。
H1-H4 當時全綠卻沒攔下這個 bug,因為它們只測 dialog **自己**的高度,沒測「dialog 與 body 之間夾了別的 wrapper」。
H3 `hug` 真的隨內容長高而 `fill` 不隨內容變、H4 `maxHeight` 只能更矮。
對照組把上限拿掉必須紅(實測 fill 變 99904px、溢出視窗)。

## 寬度不提供 fill 的理由更正

規則留在 `dialog.spec.md`「寬度檔位」。

來源更正:2026-11-15 版的理由寫「撐滿與上面 user 那句『螢幕太大時仍想要確保其寬度不會大到內容變得難以閱讀』相反」—— 同一句原話的後半是「我是覺得不要限制上限但可能有一個建議的上限吧?」,user 要的是建議上限(`xl`)而不是限寬,那個理由引不出原文,已撤(M36)。

## 舊名 maxWidth 的由來

規則留在 `dialog.spec.md`「寬度檔位」。

**舊名 `maxWidth`(已移除)**:2026-11-15 前寬度參數叫 `maxWidth`(預設 512px,沒有寫過理由),但它的行為就是「寬」(外框 `w-full` + 這個上限),名字與行為不符(props-naming.md「尺寸參數」第 3 條)。改名後不留舊名(同條第 5 條,0.x 相容政策)。升版對照:`maxWidth={N}`(number)→ `width={N}`,或照下方選檔規則換成檔名;`maxWidth="…"`(CSS 字串)沒有對應,改成數字或檔名。閘 `sizing-props-invariant.mjs` R1 / R2 擋舊名寫回 DS。**預設 512 → 480**:吃預設的對話框(DS 內含 `CommandDialog`)窄 32px;明寫寬度的產品畫面不變。

## 四檔數字的巧合

規則留在 `dialog.spec.md`「寬度檔位」。

各家最小檔集中在 380–416、有封頂的最大檔集中在 960–980;本 DS 四檔都是 80 的倍數,md : lg : xl = 3 : 4 : 6,xl 扣掉兩側內距正好是兩個 md 的內容寬加一組內距(兩欄各自是一個 md)【AI 推導 2026-11-15】—— 數字對得上而已,不拿來當理由。

## 父層契約補上與中間層的踩雷經過

規則留在 `dialog.spec.md`「父層契約」。

**父層契約(2026-09-12 補,原本漏了)**:DialogContent 必須是 `flex flex-col` + `max-h` + **`overflow-hidden min-h-0`**。
這不是新規定 —— `patterns/overlay-surface/overlay-surface.tsx` `SurfaceBody` 的註解逐字寫著「parent(PopoverContent /
HoverCardContent / Dialog / Sheet)是 flex flex-col + max-h + overflow-hidden」,Popover 與 HoverCard 一直有,
**Dialog 與 Sheet 漏了**(user 2026-09-12 截圖:視窗變矮時 dialog body 內容直接畫到圓角容器外面)。

**中間 wrapper 也要能收縮**:上面那條只保證「不畫到外面」;要讓「內容溢出走 body 捲動」成立,
DialogContent 到 DialogBody 之間的**每一層**都必須是可收縮的 flex column。實際踩到的是 `<Tabs>` ——
Radix Tabs Root 是裸 `display: block` + `min-height: auto`,夾在中間時整包內容原樣頂出容器
(實測 204px 的 dialog 裡 Tabs Root 撐到 271px)。修法是讓 **Tabs Root 自己**成為
`flex min-h-0 data-[orientation=horizontal]:flex-col`(`tabs.tsx`),consumer 不需要背咒語;
已逐 story 比對 23 支含 Tabs 的畫面幾何 Δ=0。**中間 wrapper 也要能撐滿**(2026-12-01,BL-151):`fill` 高度下,包著 DialogBody 的那一層(標頭內含分頁的 `<Tabs>`)若只有內容高,DialogBody 的 `flex-1` 吃不到剩下的高 —— 修前「標頭內含分頁」範例主體只有內容高、頁尾浮在中間、下面一截空白,某一頁只放一個 Empty 也置中不了。DialogContent 讓「直接包著 DialogBody 的子元素」撐滿(`[&>*:has(>[data-dialog-body])]:flex-1`,`dialog.tsx`),SheetContent 同一條(`data-sheet-body`);consumer 不用寫 class【AI 推導:`fill`「填滿可用高度」與 DialogBody 撐滿主體的既有規則在中間夾一層時的落地】。

(2026-11-15 前本節與寬度同在「maxWidth」節之下;寬度的邊界 —— 受 inset 夾住、無下限 —— 搬到「寬度檔位」。)

## 進場不用 slide 的推導

規則留在 `dialog.spec.md`「動畫」。

**為何不用 slide(置中位移)**:置中靠 `left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2`。shadcn v3 時代 DialogContent 另掛 `slide-in-from-left-1/2 slide-in-from-top-[48%]`,那是因為 Tailwind v3 的 `-translate-x-1/2` 走 `transform`,會被 keyframe 的 `transform` 整個蓋掉,所以要在 keyframe 裡把置中位移再寫一次(v3 dialog 原始碼:<https://ui.shadcn.com/r/styles/new-york/dialog.json>)。Tailwind v4 的 `-translate-x-1/2` 改寫進獨立的 `translate` 屬性(<https://tailwindcss.com/docs/translate>,`translate: calc(1/2 * -100%) var(--tw-translate-y)`),不再被 keyframe 蓋掉;而 tw-animate-css 的 `@keyframes enter` 仍是 `transform: translate3d(var(--tw-enter-translate-x), var(--tw-enter-translate-y), 0) scale3d(…)`(`node_modules/tw-animate-css/dist/tw-animate.css`)。兩個位移相加 → 第一幀中心落在視窗中心**左 w/2、上 0.48h**(480×189 的確認框實測 −240px / −90.72px),看起來就是從左上角飛進來。shadcn v4 版本已把這兩組 class 拿掉(<https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/ui/dialog.tsx>:`translate-x-[-50%] translate-y-[-50%] … data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95`,無 slide)。

## 並存遮罩改用 mask-image 的實機讀回

規則留在 `dialog.spec.md`「並存(`persistentElements`)」。

為什麼:下游 owner 的 Chrome 156 在並存定位框(`z-40` + `translateZ(0)`)裡把每一種 clip-path 挖洞都畫錯 —— DS 探針九格裡一筆畫、去掉零長度線段、兩段、兩段無零長度線段、polygon 一筆畫五種 clip-path 全暗,mask-image 放射漸層挖洞那一格亮(user 原話逐字「a,b,c,d,e,x都是暗的」,X 是「沒有洞」的對照格);DS 的無頭 Chromium 把 clip-path 也畫對、量不到,驗收以 owner 實機讀回為準。2026-12-03 ~ 12-08 的「洞的形狀一律一筆畫的 clip-path」被這次讀回取代。

## 代理遮罩原本在並存 modal 之下的經過

規則留在 `dialog.spec.md`「並存(`persistentElements`)」。

2026-12-03 前代理遮罩也在 `z-30`、並存 modal 在它之上亮著露在浮層左側卻不能用 —— 那是依層級表推出來的一格(2026-09-16「z-30 才不會壓過並存 modal z-40」,v14 來源總帳),被 2026-12-03 的決定取代。

## 並存守衛的三次修正

規則留在 `dialog.spec.md`「並存(`persistentElements`)」。

- **框外事件的守衛**(2026-09-09 / 2026-09-10 定;`lib/overlay-coexistence.ts` `createPersistentGuard`,Dialog 與 FileViewer 共用同一份):非模態分支把「指標按在框外 / 焦點跑到框外」當關閉訊號,並存時三種目標**不算框外**:(1) 保留節點子樹;(2) 保留區**自己開出來的浮層**(入口鈕右鍵選單、面板裡的 Select / Popover;portal 到 body,用觸發器的 `aria-controls` / `aria-owns` 認回來)—— **含它關閉中的階段**(Radix 只在開著時寫 `aria-controls`,滑鼠點選單項後選單關閉中仍會收到一次焦點;認過的浮層 id 要記住,否則對話框會在選項執行的同時被關掉,2026-09-10 user 抓到);(3) 疊在上面的另一個 dialog —— 裝著它的外層 dialog 不算(`portalContainer` 指進另一個 dialog 裡的容器時,外層是宿主、不是疊在上面的確認框;2026-11-03 前「自己以外的任何一個 dialog」連宿主也算,點宿主空白不關)。**三條都以「按下當時」的目標判斷**(2026-11-28 下游回報):Radix 對觸控(`pointerType` = touch)延到 click 才判框外(`@radix-ui/react-dismissable-layer` `usePointerDownOutside` 的 touch 分支),那時點下去的東西可能已被卸載 —— AI agent 入口鈕被換成面板、代理遮罩隨面板收起;事後 `contains` 判不出脫離的節點,對話框就被關掉。守衛用 pointerdown 捕獲階段記下的傳遞路徑(`composedPath()`)判斷;焦點事件沒有按下,照此刻的祖先鏈判。**路徑經過遮罩宿主那段時接上舞台那段的祖先鏈**(2026-12-03 BL-218;同 React 事件穿過 portal 照元件樹冒泡):保留區裡的遮罩分兩段時(AI agent 浮層的遮罩,宿主那段蓋 App Bar),宿主那段也算保留區、也不被並存 modal 設成 inert —— 修前點 App Bar 上的代理遮罩,滑鼠關掉的是對話框、觸控兩個都關(閘 `scripts/gates/browser/dialog-coexistence-invariant.mjs` AS9)。閘:`scripts/gates/browser/agent-url-registry-demo-invariant.mjs` S11(右鍵選單留著)、S12(滑鼠點選單項:選項執行、對話框不關、遮罩仍在;鍵盤路徑為對照)、S16(觸控點入口鈕、觸控點代理遮罩:對話框不關;修前 build 兩格皆紅);外層 dialog 不算疊在上面 → `scripts/gates/browser/overlay-nested-dismiss-invariant.mjs` C 列。
- **Esc 與外部互動**:焦點在常駐區域內時的 Esc / pointer / focus 不算「框外」(`onPointerDownOutside` / `onFocusOutside` / `onInteractOutside` 對常駐節點 preventDefault),否則把焦點移進代理面板就會把對話框關掉。

## 並存捲動鎖的依據與機制原文

規則留在 `dialog.spec.md`「並存(`persistentElements`)」。

- **捲動**(2026-09-29 定,待辦總帳 OE13;user 原話「第二題照你建議」—— 建議由 AI 提出、user 採納):並存時**舞台鎖捲動**(它對宿主其餘部分仍然是 modal),**常駐區自己的捲動照常**。機制 = Radix 同款 `RemoveScroll shards`:Content 是鎖的根(`as={Slot}`,不多一層 DOM)、常駐節點是 shards(鎖外但准捲,只擋它捲到底之後的溢出),其餘一切的 wheel / touchmove 被擋;疊上一般 modal 時由它的鎖(lockStack 最上層)接手。`react-remove-scroll` 因此列為 DS 直接相依(exact `2.7.2`,與 Radix 相依同版)。為什麼先前可捲:Radix 只在 modal 分支掛它 —— `radix-ui/primitives` `packages/react/dialog/src/dialog.tsx` `DialogOverlayImpl` 逐字 `<RemoveScroll as={Slot} allowPinchZoom shards={…contentRef…}>`,而 `DialogOverlay` 在 `context.modal` 為 false 時回 `null`(https://github.com/radix-ui/primitives/blob/main/packages/react/dialog/src/dialog.tsx);並存走 `modal={false}`,非模態分支沒有任何捲動處理。一手預設(四家都鎖):Radix Dialog.Root `modal` — Type `boolean`、Default `true`(https://www.radix-ui.com/primitives/docs/components/dialog);MUI Modal `disableScrollLock` — Type `bool`、Default `false`、「Disable the scroll lock behavior.」(https://mui.com/material-ui/api/modal/);Ant Design Modal `scrollLock` — 「Whether to lock body scroll when modal opens」、`boolean`、Default `true`、6.5.0(https://ant.design/components/modal);Chakra UI v2 Modal `blockScrollOnMount` — 「If `true`, scrolling will be disabled on the `body` when the modal opens.」、`boolean`、Default `true`(https://v2.chakra-ui.com/docs/components/modal/props)。`removeScrollBar` 保留預設 true,與一般 modal 同款(body 有捲軸才拿掉並補寬防跳版;並排佈局 body 沒捲軸 → 開關對話框常駐側欄 0px 位移,閘量)。**限制**:常駐區自己 portal 到 body 的非模態浮層不在 shards 裡,滾輪會被擋 —— 與已裝版本 Radix 在一般 modal 裡開 Popover 同款限制。閘:`scripts/gates/browser/dialog-coexist-scroll-lock-invariant.mjs`(舞台空白處合成滾輪 scrollTop 不變、常駐區清單會動、一般 modal 照舊鎖、開關無跳版;`--selftest` 在頁面上把鎖拆掉必紅)。

## 並存遮罩分兩段的由來

規則留在 `dialog.spec.md`「並存(`persistentElements`)」。

- **`portalContainer`**:Content 預設傳送到 body;帶 transform 的容器(舞台)讓 `fixed` 定位以它為準,modal 與遮罩不會跑出舞台。**在 AppShell 裡的舞台 = `useAppShell().coexistence.portalContainer`**(AppShell 看得到的範圍扣掉並排中的 AI agent;常駐節點 = 同一個 `coexistence.persistentElements`;`packages/design-system/src/components/AppShell/app-shell.spec.md`「Dialog / Sheet / Popover 互動」,2026-11-28);story 的「模擬瀏覽器畫布」或產品的嵌入式畫布則傳自己的容器。**`maskContainer`**(2026-11-28;2026-11-29 改成兩段):並存遮罩預設與本體同一個容器、蓋住舞台;遮罩要蓋的宿主比本體置中的範圍大時(AppShell 外還有平台 App Bar —— 宿主 = 整頁,見上方「遮罩」與本段開頭「對宿主其餘部分仍然是 modal」)另傳宿主的容器,本體照舊在 `portalContainer` 置中;AppShell 裡傳 `coexistence.maskContainer`。只在傳 `persistentElements` 時有作用(一般 modal 的遮罩與本體同一個容器)。傳了之後遮罩**分兩段**:一段照舊跟本體在同一個容器、在本體之下蓋舞台;舞台以外的宿主由傳到 `maskContainer` 的另一段蓋(讓出舞台那一塊,接縫對齊裝置像素;讓出用**盒子幾何** —— 舞台盒子以外最多四條矩形、各自畫遮罩,整條被常駐節點蓋住的那條不畫;2026-12-03 前用「外框 + 舞台盒子」兩段直線的 clip-path 讓出,下游 owner 的 Chrome 156 整張畫上來,BL-215),兩段都只替常駐節點挖洞(`packages/design-system/src/lib/overlay-coexistence.ts` `CoexistenceMask` 的 `maskContainer`,Dialog 與 FileViewer 共用)。為什麼不是一張:一個節點只活在一個疊放脈絡裡,傳到宿主的整張遮罩比的是「裝著本體的那一層最外面的疊放脈絡」—— 舞台外只要有一層帶 transform 的容器(AppShell 的 Menu 浮層容器,平台 App Bar 在左側時就是),整張遮罩(`z-30`)就疊到本體上(下游 workspace 2026-11-29 實測;0.1.0-beta.154 是一張)。兩段的做法【AI 推導:由疊放規則推出,閘 `scripts/gates/browser/dialog-coexistence-invariant.mjs` AS 段「左側 App Bar」以像素量本體在遮罩之上】;只傳 `maskContainer`、沒傳 `portalContainer` 時舞台 = 視窗,遮罩蓋整個視窗(0.1.0-beta.154 只蓋宿主;DS 裡沒有這種用法)。寬高上限也以這個容器計算(四邊各 48,見「Viewport Inset」;2026-11-15 前以整個視窗算):舞台寬小於「檔位 + 96」時縮到「舞台寬 − 96」—— 例:AppShell 裡 AI agent 並排、定位框只剩 Main 最小寬 600(`packages/design-system/src/components/AppShell/app-shell.spec.md` 範例值)時,`md` 照原寬,`lg` / `xl` 都是 504【AI 推導,閘 W3 實量】。

## 遮罩的洞判準修正經過

規則留在 `dialog.spec.md`「並存(`persistentElements`)」。

- **遮罩的洞只挖給「點得到或畫得出來」的盒子**(2026-09-09 根因修正):常駐節點底下 `display:contents` 的殼與 `pointer-events:none` 的定位圖層都沒有資格自己當洞,往下找子節點;`<svg>` / `<img>` / `<canvas>` / `<video>` 即使 pointer-events:none 也算。錨:user 2026-09-09 問為何關閉 agent 之後,原本 dialog 該有的遮罩就消失了—— 代理關閉後常駐殼裡換成入口鈕 Dock,它外層是與舞台等大的 `pointer-events-none absolute inset-0` 裁切圖層,舊判準「有盒子就是洞」把整層當成洞,evenodd 之下洞 = 外框、遮罩整張被挖空。

## 效能量測數字(2000 列)

規則留在 `dialog.spec.md`「效能(2026-12-13,BL-481)」。

- **開啟時不在掛載當下讀版面。** 開啟那一下,Radix 自己會讓整頁失效兩批(捲動鎖寫在 body 上會繼承的 CSS 變數、外層的 `pointer-events`;前者 2026-12-16 起只在捲軸佔寬時發生、後者同日起不再發生,見下);子元件若在這兩批之間同步讀 `scrollWidth` / `scrollHeight`,整頁樣式重算就從 1 次拆成 2 次(每次約 48ms)。所以 `DialogTitle` 的截斷量測(`packages/design-system/src/hooks/use-truncated.ts` 預設時機)與 `DialogBody` 的溢位量測(`packages/design-system/src/components/ScrollArea/scroll-area.tsx` `useViewportOverflows`)都把首次量測交給 ResizeObserver 的首次回呼。修前 → 修後:點擊處理中位數 114.8 → 70.5ms(裸 Radix 63.0ms,N=5);程式強制的整頁重算 3 → 2 次(裸 Radix 1 次);CPU 降速 4 倍時修後 287ms 對裸 Radix 255ms(N=3)。之後新放進對話框內容的元件也照這條:要量版面就等 ResizeObserver 或下一幀,不在掛載時同步讀。Sheet、FileViewer 走同一條路(同一支截斷量測與 ScrollArea),一起受惠。
- **關閉時多的那一次是刻意的。** 剩下比裸 Radix 多的那一次強制重算,是按下 Esc 那一刻就把焦點還給開啟者(`packages/design-system/src/lib/overlay-focus-return.ts`;規則住 `packages/design-system/ds-canonical/references/keyboard-model-canonical.md`「關了之後焦點去哪」):裸 Radix 等收起動畫播完才還,那次重算只是挪到之後的影格,關閉的樣式總量兩邊相同(97.7 對 98.3ms)。不為了這一次改回「動畫播完才還焦點」。
- **open state 放在離對話框最近的那一層。** 放在頁面層,開和關都會讓整頁背景跟著重渲:2000 列時開 +29ms、關 +47ms。
- **進出場動畫在合成器跑。** 只動不透明度與位移,規則與量測住 `packages/design-system/src/tokens/motion/motion.spec.md`「進出場只動不透明度與位移,不動 filter」。
- **量過、不要做的事:** 背景改用 `inert` 鎖住,比現在的 `aria-hidden` 慢(微量測 43ms 對 0ms)。
- **Windows 傳統捲軸(17px 寬)量過、不改。** 2026-12-16 在量測頁拿掉 headless 的 `--hide-scrollbars`、造出 17px 捲軸,N=7 交錯中位數:關閉時在按下 Esc 之後那一幀多一次整頁 Layout(DS 59.8ms、裸 Radix 57.0ms;捲軸藏起來時 0.7 / 0.3ms),Esc 的處理時間與開啟都不變。單獨套 / 撤各家捲動鎖的微量測,撤鎖那一下 React Aria(根元素 overflow 加暫時的 `scrollbar-gutter: stable`,[usePreventScroll.ts#L66-L78](https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/overlays/usePreventScroll.ts#L66-L78))59.1ms、Fluent 2([useDisableBodyScroll.styles.ts#L6-L13](https://github.com/microsoft/fluentui/blob/7f3f5ea258edc85bc2181dd27f47c24def198c8a/packages/react-components/react-dialog/library/src/utils/useDisableBodyScroll.styles.ts#L6-L13))65.0ms、MUI(容器(預設 body)補 padding-right 並設 overflow hidden,只有根元素設了 `overflow-y: scroll` 時才改對根元素,[ModalManager.ts#L140-L201](https://github.com/mui/material-ui/blob/v9.6.0/packages/mui-material/src/Modal/ModalManager.ts#L140-L201))59.2ms(照根元素那一支建模,body 那一支沒量),Radix 那套拿掉繼承變數後 57.7ms —— 是捲軸回來讓整頁重排,四家同一級,不是 DS 多出來的。
- **對話框內捲動的 wheel 監聽量過、不改。** react-remove-scroll 在 document 掛非 passive 的 wheel / touchmove(Radix 對話框遮罩內建,[dialog.tsx#L257-L259](https://github.com/radix-ui/primitives/blob/a45c1dfac45c50e0ccfb0a1f6c3b7dae16e82ef1/packages/react/dialog/src/dialog.tsx#L257-L259);DS 與裸 Radix 相同),每次 wheel 在主執行緒的處理中位數 0.13–0.18ms、最長 1.6ms,在 10ms 以下。「主執行緒忙時捲動要等它」這一半 headless 量不出來:不經 Radix、沒掛監聽的對照組在同樣忙碌下一樣慢(延遲中位數 81 對 59ms),儀器分不開,留給看得見的瀏覽器(BL-481)。
- **捲動鎖寫在 body 上會繼承的變數:平常值宣告在根元素(2026-12-16)。** react-remove-scroll-bar 鎖捲動時寫 `body[data-scroll-locked] { --removed-body-scroll-bar-size: <捲軸寬>px }`;這個變數原本沒宣告,鎖上、解鎖各讓整頁每個元素重算一次樣式。`packages/design-system/src/styles/base.css` 在根元素先宣告 `0px`:捲軸不佔寬(macOS / 手機預設)時鎖上寫的也是 0px,會繼承的值沒變,只重算 body。同一份量測頁(背景 2000 列)改前 → 改後,N=7 交錯中位數:Dialog 關閉時樣式重算觸及的元素 52168 → 26150(少一次整頁)、樣式總量 137.6 → 71.0ms、主執行緒忙碌 226 → 169ms;Sheet 52168 → 26154、149.9 → 82.1ms、250 → 184ms;開啟那一下本來就跟 `pointer-events` 併成同一次,觸及元素不變。看得見的不變:Dialog / Sheet × 捲軸藏起來 / 17px × 還沒開(頁面捲到中段、捲回觸發鈕兩處)、開著、退場動畫中、關掉後,20 個狀態的視窗截圖逐像素 0 差、全部元素版面矩形 0 差、取樣元素 computed style 0 差(同一量具對「背景右移 1px」報 30144 像素差)。捲軸佔寬(Windows 傳統捲軸)時鎖上寫 17px,跟改前一樣多一次整頁重算。要連這次也省,得像 React Aria / Fluent 2 / MUI 那樣自己鎖、不寫這個變數:那要換掉 Radix 遮罩內建的鎖,連帶自己重做它做的兩件事(@radix-ui/react-dialog 1.3.4 `DialogOverlayImpl`:巢狀 Popover / 選單 / 提示登記進可捲區 `context.branchNodes`、遮罩登記成點了就關的表面 `useDismissableLayerSurface`),而且使用端讀這個變數補捲軸寬的固定定位元素(react-remove-scroll-bar 匯出 `removedBarSizeVariable` 給使用端讀)開對話框時會跳 17px —— 改壞使用端的東西,不做;把它登記成不繼承同理不做。閘:`scripts/gates/browser/dialog-coexist-scroll-lock-invariant.mjs`(一般 modal 鎖上時 body 與根元素的值相同)。
- **INP 的主執行緒那一段量過(2026-12-16)。**

## Esc 那次互動的切開量測

規則留在 `dialog.spec.md`「效能(2026-12-13,BL-481)」。

看得見的瀏覽器兩條路都起不來(沙箱開不了有視窗的 Chromium、內建瀏覽器分頁沒顯示在任何視窗),改讀 CDP Tracing 裡 Chrome 自己的 EventTiming 記錄:輸入時間戳到下一次 commit 完成(`commitFinishTime`,主執行緒把這一幀交給合成器的時刻,不經 GPU 呈現,headless 下仍是真值)。量具先過對照組:在 pointerdown / keydown 忙等 50ms,開多量到 53ms、關多 51ms。背景 2000 列、N=7 中位數(CPU 1 倍):Dialog 開 111.1ms(裸 Radix 99.4)、按 Esc 關 73.2ms(裸 Radix 74.7);Sheet 開 96.4、關 73.7ms。CPU 4 倍(N=5):Dialog 開 379.6(裸 Radix 424.8)、關 323.4ms(裸 Radix 266.1)。關閉多出的那段(兩輪量到 34–57ms)把同一次互動切開看:兩邊做的是**同一份**整頁樣式重算(約 2.6 萬個元素),起因是 Radix modal 一關就還原 body 的 `pointer-events`(會繼承;`@radix-ui/react-dialog` 的 `disableOutsidePointerEvents: context.open` 交給 DismissableLayer 還原 `body.style.pointerEvents`;單獨切一次 = 整頁 26021 個元素,切不繼承的 `outline-color` 對照只 2 個);DS 按下 Esc 那一刻就還焦點,`focus()` 要最新樣式,把這份重算拉進 Esc 的事件處理(318ms),裸 Radix 留到下一幀(308ms)。多出來的是強制那次稍慢、DS 自己的腳本、繪製各約 10ms,**不是多做一次整頁重算**。這份整頁重算(開、關各一次)**2026-12-16 已拿掉**:Radix 在展開 props 之後才寫 `disableOutsidePointerEvents: context.open`,DS 關不掉,改由遮罩擋外部指標、body 保持可點(A11y 預設「畫在遮罩上面的照常可操作」;這一步原本誤列成待 user 決定的題目;user 2026-12-16 問「我們ds有漂移還是我有誤會你的意思？？？？」,查證是漂移(依 `packages/design-system/src/components/Toast/toast.spec.md`「層級」),照修錯做)。省下的量:捲軸藏起來時開 / 關的整頁樣式重算 Dialog 26134 / 26150 個元素 → 129 / 133、Sheet 26146 / 26154 → 125 / 129、FileViewer 26203 / 26153 → 188 / 130(17px 捲軸時關閉 52174 → 26153,剩捲動鎖那一份;同一量測頁、背景 2000 列、N=5;本條前面的 INP 數字是拿掉之前量的,拿掉後沒重量);逐狀態對照 → BL-481。還焦點的時機是明文規則(`packages/design-system/ds-canonical/references/keyboard-model-canonical.md`「關了之後焦點去哪」的「什麼時候還:關閉的那一刻,不等收起動畫」,理由是 Esc 後馬上按 Tab 不被吃掉),照那一條不改。**沒有量到的:** 每幀時間與 GPU 呈現那一段,沙箱裡的瀏覽器量不到,要在看得見的瀏覽器上量。

## 疊 Dialog 禁令 2026-08-09 收窄的理由

規則留在 `dialog.spec.md`「禁止事項」。

**⚠️ 本條 2026-08-09 收窄**（原文是「不在 Dialog 內 nested Dialog」，理由寫「使用者無法預測 Esc 關哪一層」）。兩個問題：
  （a）**該理由在本專案的技術棧不成立**——`@radix-ui/react-focus-scope` 的 `createFocusScopesStack()` 在新 scope 進入時 `pause()` 前一層、移除時 `resume()`；`@radix-ui/react-dismissable-layer` 以 layers 陣列索引判定，Esc 與 outside-click 只作用於最上層。堆疊順序是確定的，不是不可預測。
  （b）**原文與dialog.spec.md「何時用」段自相矛盾**——該段明列「破壞性動作確認：刪除、**離開不儲存**」是 Dialog 用途，而「離開不儲存」的確認必然出現在正在編輯的 Dialog 之上。原文的全稱禁令讓這個既有用途無法表達。

## 說明綁定指向不存在的元素

規則留在 `dialog.spec.md`「A11y 預設」。

Radix 不論有沒有說明都寫一個指向說明 id 的 `aria-describedby`,沒寫說明時就指向不存在的元素(壞掉的 IDREF),開發模式還印「Missing `Description`」警告 —— 2026-10-20 前 Dialog / Sheet / FileViewer 都是(獨立驗證 OV-15)。

## 開啟落點兩次改正(鏡像輸入框、roving 群組)

規則留在 `dialog.spec.md`「A11y 預設」。

2026-12-04 前鏡像輸入框排在觸發欄位前面就被選中,讀屏念不到名字、Enter 打不開清單、Tab 跳過那一格;2026-12-04 那一版逐項看 tabindex,把 roving 群組整組跳過 —— 只有分段按鈕的「報表週期」對話框落到頁尾「取消」,2026-12-05 改正

## 焦點歸還的修前實測

規則留在 `dialog.spec.md`「A11y 預設」。

FileViewer 不經 `DialogContent`(直接用 Radix Dialog),2026-10-20 起同樣消費 `useTriggerlessFocusReturn`(此前自己記開啟者、少了 `persistentOpenerOf` → 從選單項開的檢視器關閉後焦點掉到 body;閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-menu-fileviewer)。2026-10-01 前這種開法焦點掉到 body(實測 Dialog 並存夾具、AgentPanel 刪除確認框)。

## 從確認框關掉整個對話框的修前狀況

規則留在 `dialog.spec.md`「A11y 預設」。

修前外層收起那一刻焦點還停在正在收起、已 `inert` 的確認框裡,被當成「已被別的東西接走」而不還,隨後掉到 body(`packages/design-system/src/lib/overlay-focus-return.ts` `returnFocusToOpener` 的 (a″);Sheet 同一支、同病同修;範例「並排編輯面板:任務類型設定」原本自己補還焦點的繞法一併拿掉;閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-confirm-close-parent,Dialog / Sheet × 鍵盤 / 滑鼠)

## 欄內標頭 ×、返回鈕的依據與世界級引文

規則留在 `dialog.spec.md`「欄內標頭(DialogPaneHeader)」。

- **長相 = DialogHeader 的同一條標頭(× 有無見下兩條)**:`DialogPaneHeader` 就是 `DialogHeader` 用的那個 `SurfaceHeader`(`packages/design-system/src/patterns/overlay-surface/overlay-surface.tsx`)—— 高度、左右 / 上下內距、底線、右側操作位(`actions`)、標題列下的分頁(`tabsSlot`)同一份,不另寫值;標題用 `DialogPaneTitle`(字樣與 `DialogTitle` 共用同一個常數,單行截斷、截斷時滑過出全文)。跨家族規則(header 內控件一律 `sm`、tabsSlot 連動)→ `packages/design-system/src/patterns/header-canonical/header-canonical.spec.md`。
- **不能單獨關的欄沒有 ×**:× 關的是它所在的那個容器 —— 每個能被單獨關掉的容器各有一顆,放在那個容器自己的標頭(對話框 / Sheet / Popover 最上面那條;可獨立收起的 pane,如 FileViewer InfoPanel);欄內標頭放在內容區裡,它所在的右欄不能單獨關掉,所以沒有 ×【理由:user 2026-11-27 問句,逐字「主要是因為這個 header 不是像 overlay 那種放在最上面可以關閉容器的header，而是放在內容區塊裡面才不放 close 吧？應該要先確認理由，你才能在未來的判斷正確吧？」;AI 對照dialog.spec.md「關閉按鈕」、`packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md`「不屬本 primitive 的職責」的「Close 按鈕綁哪個 Radix Close」、`packages/design-system/src/patterns/header-canonical/header-canonical.spec.md`「何時不用」確認成立】。關閉只在跨全寬的那條 `DialogHeader`(dialog.spec.md「關閉按鈕」),整個對話框一顆。要沒有 × 的標頭就用本元件,`DialogHeader` 的 × 不做成可省略(`ds-canonical/rules/meta-patterns.md` M23(f):可省略 callback ≠ 可省略 chrome)【AI 推導:做法由 AI 選;user 對右欄標頭的原話只有上一條「何時用」引的 H24a,沒有談到做法】。只有操作、沒有 × → 不畫分隔線(分隔線只隔在操作與 × 之間,`packages/design-system/src/patterns/action-bar/action-bar.spec.md`「五、分隔線規則」第 3 條)。
- **能單獨關掉的並排面板 → `closable`**(2026-11-30,待辦 BL-065):對話框標頭以下、佔一個欄位(不是浮層)、可以單獨收起的編輯面板(例:任務類型設定裡編輯某個狀態的面板),在面板自己的欄內標頭放 ×,只關這一欄;對話框標頭的 × 照留(兩顆並存是上一條「每個能被單獨關掉的容器各有一顆」的直接結果)。寫法 `<DialogPaneHeader closable onClose={…} closeAriaLabel="關閉狀態設定" actions={…}>`:`closable` 宣告這一欄能單獨關,此時 `onClose` 型別上必填(面板自己關不了,開關狀態在產品端;`ds-canonical/rules/meta-patterns.md` M23(f):× 不以 callback 有無當渲染閘);`closeAriaLabel` 說出關的是哪一欄(不給 = `I18nProvider` 的 `dialog.closePane` → DS 預設「關閉面板」;對話框裡另有一顆「關閉」,同名讀屏分不出來)。右側操作與 × 之間的分隔線由 DS 畫(上一條同一規則)。情境依據:user 2026-11-29 逐字「…下游那個產品是以在對話框標頭以下的右側開啟右側側邊欄面板，其實沒有下一頁的設計啊？那個編輯器長得就很像sheet，只是它會佔據一個位置不是浮層…」【判讀:AI —— 「像 sheet」→ 標頭長相沿用 SheetHeader 那一條(標題、操作、分隔線、×)】。世界級(佔版面的側欄在自己的標頭右端有自己的 ×):Fluent UI v9 InlineDrawer `<DrawerHeaderTitle action={<Button appearance="subtle" aria-label="Close" icon={<Dismiss24Regular />} … />}>`(<https://github.com/microsoft/fluentui/blob/2040560d6b6805333e5d4d512e916ed49b208f72/packages/react-components/react-drawer/stories/src/Drawer/InlineDrawer.stories.tsx#L68-L82>);Material 3 standard side sheet anatomy「1. Divider (optional) 2. Headline 3. Container 4. Close affordance」(<https://github.com/material-components/material-components-android/blob/ca5b9e4ca22b23adc8f50e178f267793ac741ca4/docs/components/SideSheet.md#L30-L37>);Carbon for IBM Products SidePanel 標題之後是 close `IconButton`(<https://github.com/carbon-design-system/ibm-products/blob/e5915cc933cc7b00b6a66cf2f616ea2772f294c1/packages/ibm-products/src/components/SidePanel/SidePanel.tsx#L921-L944>)。放法照 `packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md`「兩欄 dialog 組合 canonical」第 1–3 條:面板 = `<aside>` 自持 `border-l border-divider`、自己的 `<ScrollArea>`、欄底按鈕列放在面板裡;寬度照內容定(同構先例 FileViewer InfoPanel 320)。
- **子頁的返回鈕 → `onBack`**(2026-11-30,待辦 BL-038):欄裡換成下一層(子頁)時,返回鈕放在標題**同一列、最前面**,接著是標題;`onBack` 給了才畫 —— 返回鈕不是這條標頭的固定零件,有上一層可回才有(上一層本身不給)。鈕 = `Button variant="text" size="sm" iconOnly`、左箭頭 `ArrowLeft`(`ds-canonical/references/props-naming.md`「常用 icon canonical」)、讀屏名 `backAriaLabel`(不給 = `dialog.back` → 「返回」);位子與佔位住 `packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md`「SurfaceHeader」標題前的返回鈕位(標頭不變高、對齊標題第一行、與標題相距 8)。這一欄有子頁時,上一層也用欄內標頭(換分類時標題位置不動;進出子頁時標頭高度、字樣與垂直位置不變,只有子頁標題被返回鈕往右推「鈕寬 + 8」—— 同下方「同一列、標題前」那一派的世界級做法,不是完全不動)【AI 推導】。`onBack` 是預設寫法,不是唯一:產品可以改用 Breadcrumb 當子標頭(`packages/design-system/src/components/Breadcrumb/breadcrumb.spec.md`「何時不用」是預設建議),改用時仍要有標題(可以只給讀屏)當進子頁的焦點落點(下一條)。依據:user 2026-11-29 逐字「若其他地方真的有下一頁情境應該就是照我們有共識的方向做」;方向內容(同列最前、無框圖示鈕、不改標頭高度)是 AI 前一則訊息的紀錄,user 以「我們有共識的方向」指稱【AI 紀錄】。世界級兩派:同一列、標題前 —— Polaris Page「`slot1: breadcrumbMarkup, slot2: pageTitleMarkup`」(<https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Page/components/Header/Header.tsx#L402-L406>)、Material 3 small top app bar「@param navigationIcon the navigation icon displayed at the start of the top app bar.」(<https://github.com/androidx/androidx/blob/c23a4e3fe32b3373176680e92fd0434acd171e55/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/AppBar.kt#L148-L149>)、Apple HIG Toolbars「Elements that let people return to the previous document and show or hide a sidebar appear at the far leading edge, followed by the view title.」(<https://developer.apple.com/design/human-interface-guidelines/toolbars>);標題上方另一列 —— Fluent UI v9 Drawer `DrawerHeaderNavigation`(<https://github.com/microsoft/fluentui/blob/2040560d6b6805333e5d4d512e916ed49b208f72/packages/react-components/react-drawer/stories/src/Drawer/DrawerWithNavigation.stories.tsx#L49-L67>)、Carbon for IBM Products SidePanel(<https://github.com/carbon-design-system/ibm-products/blob/e5915cc933cc7b00b6a66cf2f616ea2772f294c1/packages/ibm-products/src/components/SidePanel/SidePanel.tsx#L902-L915>)。照 user 已同意的方向取前者;與本 DS 頁首「標題前側欄收合鈕」(`packages/design-system/src/components/AppShell/app-shell.spec.md`)同一個位置。

## 欄內標頭叫 pane 的出處原文

規則留在 `dialog.spec.md`「欄內標頭(DialogPaneHeader)」。

- **命名**:「pane」沿用本 DS 既有說法(header-canonical「何時不用」的「side pane」);Apple HIG Split views:「A split view manages the presentation of multiple adjacent panes of content, each of which can contain a variety of components, including tables, collections, images, and custom views.」(<https://developer.apple.com/design/human-interface-guidelines/split-views>);GitHub Primer `PageLayout.Pane`:「Which side of the page the pane should be on.」(<https://github.com/primer/react/blob/main/packages/react/src/PageLayout/PageLayout.docs.json>)。不叫「panel」:本 DS 的 Panel 已是浮層 / 面板(`AgentPanel`、`DataTableFilterPanel`)。
