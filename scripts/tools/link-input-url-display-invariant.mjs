#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/LinkInput/link-input.spec.md#readonly / disabled 「**值不是網址時(readonly / view,含 DataTable 連結格)畫成一般文字、不給連結**」 sha:76b4ef261c15
 * @implements packages/design-system/src/components/LinkInput/link-input.spec.md#readonly / disabled 「**顯示的字與 readonly 同一份**(合法網址顯示主機名、其他值顯示原字串;停用只換顏色,有值不能畫成「-」—— M24)」 sha:76b4ef261c15
 * @implements packages/design-system/src/components/LinkInput/link-input.spec.md#驗證 「URL 格式要求：`http://` 或 `https://` 開頭的網址;**沒寫協定、但看起來就是網址的字自動補 `https://`**」 sha:7914dc61ae8d
 * @implements packages/design-system/src/components/LinkInput/link-input.spec.md#值的前綴圖示 「圖示畫在 `<a>` 裡,顏色跟字一樣(`text-primary`,滑過一起變 `text-primary-hover`)」 sha:0a170e5df0a4
 * @implements packages/design-system/src/components/LinkInput/link-input.spec.md#值的前綴圖示 「**打字狀態**(按 Pencil 後、空值、網址不合法):不畫」 sha:0a170e5df0a4
 * @implements packages/design-system/src/components/LinkInput/link-input.spec.md#值的前綴圖示 「圖示 `aria-hidden`,連結的名字仍是顯示的字(`label` 或主機名)加下方「新分頁預告」,不因加圖示改變」 sha:0a170e5df0a4
 * @implements-reviewed 2026-12-21: 「底線只畫在字上、不含圖示【AI 推導:user 原話沒提底線;有圖示時連結是 flex,瀏覽器只在字下畫底線、不畫在 svg 上;DS 前例 `../AgentPanel/agent-panel.stories.tsx#UrlRegistryScene` 代理回覆裡那個帶外部連結圖示的客服單連結,同樣是圖示在連結裡、底線不含圖示】」只將範例行號換成 UrlRegistryScene。核對客服單連結的 ExternalLink 仍在 a 裡，值圖示的顏色、打字時隱藏及讀屏名稱判定不變。
 * @implements packages/design-system/src/components/LinkInput/link-input.spec.md#新分頁預告 「連結的名字 = 顯示的字 + 空格 +「(在新分頁開啟)」(`aria-label`;名字以看得到的字開頭,WCAG 2.5.3 label in name)」 sha:96530351e9de
 * @implements packages/design-system/src/components/LinkInput/link-input.spec.md#禁止事項 「❌ 不放行別的協定(`javascript:` / `data:` / `mailto:` …)——只有網頁網址(含補上 `https://` 的網址樣字)才是合法值」 sha:ee55d2594c8d
 * @gate-contract
 *   保證: LinkInput 的 view / readonly / disabled / edit 與 DataTable 連結格,只有網頁網址(http(s) 開頭,或看起來像網址而補上 https://)與檢視時的站內路徑畫成連結,其他值是一般文字,所有 href 只能是 http(s) 或同一個網站
 *   紅: 判定表對「不合法的值畫成連結」「javascript: href」「合法網址沒畫成連結」「//host 畫成連結」「站內路徑沒畫成連結」「停用時字與唯讀不同」「網址樣字沒補 https://」各一個合成輸出必紅;
 *       52abc933 的原始碼紅 18 格(網址樣字三種 × 停用以外六種模式:F2 乙前畫成一般文字);
 *       1d98db88 的原始碼紅 15 格(檔名 report.pdf / invoice-2026.xlsx / node.js × 檢視 / 外框檢視 / 唯讀 / 表格可編 / 表格不可編:補上 https:// 畫成連結,2026-11-04 fields 審查 12);
 *       7777b61c 的原始碼跑紅 140 格;a6390356 的原始碼紅停用 7 格(javascript: 三種寫法 / data: / mailto: / tel: 被畫成「-」,ftp: 只剩主機名,2026-10-21 r1b fields F2)
 *       2026-11-27 起(值的前綴圖示 `icon` / 表格 `meta.linkIcon`,link-input.spec.md「值的前綴圖示」):判定表 judgeIcon 對「圖示在連結外面」「停用沒畫圖示」
 *       「空值畫了圖示」「打字狀態畫了圖示」「圖示沒有 aria-hidden」「加圖示後連結的名字變了」各一個合成輸出必紅;eb985952(加 icon 前)的原始碼紅 43 格(要畫圖示的格全紅,原本的判定表那幾格照綠)
 *       2026-11-27 起(新分頁預告,link-input.spec.md「新分頁預告」;user 152 決策頁第 11 題選甲「只給讀屏預告」):判定表 judgeNewTab 對「連結沒有讀屏名字」
 *       「名字沒接預告」「名字不是以看得到的字開頭」「包了 I18nProvider 換語言卻沒生效」「換語言那格沒連結」各一個合成輸出必紅;3de7d4f6(加預告前)的原始碼每個連結格全紅
 *       0.1.0-beta.160 起(BL-201;user「為何編輯時還會有前置圖示？？？？？」,規則正本 link-input.spec.md「值的前綴圖示」打字狀態那一句):
 *       **打字狀態不畫值的前綴 / 前置節點 —— 全家族一支閘**(judgeTypingPrefix,TYPING_PREFIX_CASES 一張表):LinkInput `icon`(編輯模式打字狀態)、
 *       Input `startContent`(編輯)、Textarea 內部 `startContent`(編輯)、DataTable 標題格(編輯 × 有沒有可開目標 × 換不換行)、
 *       DataTable 網址格(編輯)、Select 可搜尋打開打字時(選項的 `icon` / `startContent` / `selectedItemRenderer`(PeoplePicker 的頭像走這條))
 *       → 畫面上 0 個(量尺 `invisible` 不算);同一批成員的顯示狀態(檢視 / 唯讀 / 停用 / 連結狀態 / 關著)→ 恰好 1 個(儀器有眼睛)。
 *       另驗可開啟的標題格:前置節點在開詳情的連結 / 按鈕裡面(滑過一起是連結,hit-area-canonical.md 一-4;user「如果圖示本身是有填上實色的才變？」= D11 乙)。
 *       紅:判定表對「打字狀態畫了」「顯示狀態沒畫」「前置節點在連結外面」各一個合成輸出必紅;745c4afa1 的原始碼(Input 編輯照畫 startContent、
 *       標題格編輯照畫、前置節點在連結外面、Textarea 沒有前置槽)跑本表必紅(實跑結果見 commit)
 *   綠: 修好的原始碼每一種模式 × 每一種值全綠(MODES × VALID / SAME_SITE / INVALID,數量以本檔為準);真的渲染時合法網址與站內路徑必須讀到連結(儀器有眼睛),否則 selftest 紅;
 *       每個連結的 aria-label = 顯示的字 + 空格 +「(在新分頁開啟)」,包 I18nProvider(`link-input.opensInNewTab`)的格接換過的字;真的渲染時讀得到這兩種名字(儀器有眼睛);
 *       帶圖示的每一種模式 × ICON_VALUES 全綠,真的渲染時唯讀 / 表格格的合法網址必須讀到連結裡的圖示(儀器有眼睛)
 * ─────
 * 網址值的顯示:只有合法的 http(s) 網址畫成連結,其他一律一般文字(2026-10-13,待辦總帳 Q3e)。
 *
 * 規則:`components/LinkInput/link-input.spec.md`「readonly / disabled」與「驗證」(http(s) 開頭,或看起來像網址就補 https://;2026-10-21 F2 乙)——
 * 判準與編輯模式同一支 `toWebUrl`(`link-input.tsx` `renderLinkValue`);DataTable 連結格用 LinkInput 檢視模式,
 * 同一處生效。修前:唯讀 / 檢視模式與表格連結格把任何字串都畫成可點連結,包括 `javascript:` 開頭(表格存得進去,`href` 就是 `javascript:…`)。
 *
 * 量法:esbuild 把 TSX 探針打包成 node 可跑的 CJS,react-dom/server 靜態渲染每一種模式 × 每一種值,讀輸出的 `<a href>`:
 *   - 合法 http(s) → 必須恰好一個 `<a href=該值>`(儀器對照:這幾格一定要有連結,否則量測沒在看)
 *   - 站內路徑(`/projects/8821/tasks/4821`)→ 檢視 / 唯讀 / 表格格畫成連結(修前就是;AgentPanel 網址登記示範靠它),編輯模式不收
 *   - 網址樣字(`www.example.com/pricing`、`acme.com`、`docs.acme.io/guide?x=1#y`)→ 停用以外都是恰好一個 `<a href="https://…">`(補上的就是 https://)
 *   - 其他(`javascript:` 大小寫與前置空白 / `data:` / `mailto:` / `ftp:` / 信箱 / 單字 / 中間有空白 / 會被正規化成別的網站的 `//host`、`/\host`、夾 tab)
 *     → 零個 `<a>`,而且顯示文字還在
 *   - 全部輸出裡任何 `href` 只准 http(s) 或解析後仍在同一個網站
 * 模式:LinkInput view(裸)/ view(Field 外框,表格格用)/ readonly / disabled / edit;DataTable UrlCell 檢視(可編 / 不可編)。
 * `--selftest`:判定表(純函式 judge)對「把不合法的值畫成連結」「合法值沒畫成連結」「javascript: href」各一個造出來的輸出必紅,正確形狀必綠;
 *   再真的渲染一次,合法值必須讀到連結(儀器有眼睛)。
 *   node scripts/tools/link-input-url-display-invariant.mjs [--selftest]
 */
import { spawnSync } from 'node:child_process'
import { writeFileSync, existsSync, rmSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDirectRun } from '../lib/direct-run.mjs'
import { foreignModulesInMetafile, repoScratchDir } from '../lib/repo-scratch.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const ESBUILD = path.join(ROOT, 'node_modules', '.bin', 'esbuild')

export const VALID = ['https://github.com/acme/web', 'http://intranet.example.com/wiki']
/** 站內路徑:檢視 / 唯讀 / 表格格畫成連結(修前就是,AgentPanel 網址登記示範靠它);編輯模式不收(驗證只收 http(s)) */
export const SAME_SITE = ['/projects/8821/tasks/4821']
/** 看起來像網址、沒寫協定 → 補 https:// 當連結(F2 乙);href 必須恰好是 `https://` + 值 */
export const LOOKS_LIKE = ['www.example.com/pricing', 'acme.com', 'docs.acme.io/guide?x=1#y']
export const INVALID = ['ops@example.com', 'acme', 'javascript:alert(1)', 'JAVASCRIPT:alert(1)', ' javascript:alert(1)', 'data:text/html,<b>x</b>', 'mailto:ops@example.com', 'tel:+886223456789', 'ftp://files.example.com/a', 'shop example',
  // 以 / 開頭、卻會被瀏覽器正規化成別的網站的寫法 —— 不是站內路徑
  '//evil.example/x', '/\\evil.example', '/\t/evil.example',
  // 檔名:形狀像「標籤.標籤」,但結尾的副檔名不是頂級網域(link-input.spec.md「驗證」:頂級網域要是真的)—— 不是網址,不補 https://
  'report.pdf', 'invoice-2026.xlsx', 'node.js']
const ALL = [...VALID, ...LOOKS_LIKE, ...SAME_SITE, ...INVALID]
export const MODES = ['view', 'viewChrome', 'readonly', 'disabled', 'edit', 'cellEditable', 'cellReadonly']
/** 帶值的前綴圖示渲染的值:網頁網址 / 網址樣字 / 站內路徑 / 不是網址 / 空值(link-input.spec.md「值的前綴圖示」「哪些地方畫」) */
export const ICON_VALUES = [VALID[0], LOOKS_LIKE[1], SAME_SITE[0], 'ops@example.com', '']

/**
 * 純函式:值的前綴圖示每格 { icons, iconsInAnchor, iconsHidden, anchors, anchorText, anchorTextPlain } → 不符的格。
 * 該畫的地方 = 值畫成連結的每一處(圖示在連結裡)+ 停用 + 值不是網址的一般文字;不畫 = 空值、編輯模式的打字狀態(link-input.spec.md「值的前綴圖示」)。
 */
export function judgeIcon(results) {
  const failures = []
  for (const mode of MODES) {
    for (const value of ICON_VALUES) {
      const key = `icon|${mode}|${value}`
      const r = results[key]
      if (!r) { failures.push(`${key}: 沒量到`); continue }
      // 編輯模式只有網頁網址會是連結狀態(站內路徑、不是網址 = 打字狀態);其他模式網頁網址 / 網址樣字 / 站內路徑都是連結
      const linkable = value !== '' && (VALID.includes(value) || LOOKS_LIKE.includes(value) || (SAME_SITE.includes(value) && mode !== 'edit'))
      const shouldDraw = value !== '' && (mode === 'edit' ? linkable : true)
      if (!shouldDraw && r.icons !== 0) failures.push(`${key}: ${value === '' ? '空值' : '打字狀態'}不畫值的圖示,實際 ${r.icons} 個`)
      if (shouldDraw && r.icons !== 1) failures.push(`${key}: 應畫 1 個值的圖示,實際 ${r.icons} 個`)
      if (shouldDraw && linkable && mode !== 'disabled' && r.iconsInAnchor !== 1) failures.push(`${key}: 值的圖示要在連結裡(實際連結裡 ${r.iconsInAnchor} 個)`)
      if (r.icons !== r.iconsHidden) failures.push(`${key}: 值的圖示要 aria-hidden(${r.icons} 個裡 ${r.iconsHidden} 個有)`)
      if (r.anchorText !== r.anchorTextPlain) failures.push(`${key}: 加圖示後連結的名字變了(「${r.anchorTextPlain}」→「${r.anchorText}」)`)
    }
  }
  return failures
}

/**
 * 打字狀態不畫值的前綴 / 前置節點(link-input.spec.md「值的前綴圖示」打字狀態那一句;0.1.0-beta.160 BL-201 起全家族同一條)。
 * 一列 = [鍵, 打字狀態?]:打字狀態 → 畫面上 0 個;顯示狀態 → 恰好 1 個(量到 0 = 儀器沒在看,也紅)。
 * 鍵的成員:link = LinkInput `icon`;input = Input `startContent`;textarea = Textarea 內部 `startContent`;title = DataTable 標題格
 * (open = 有可開的目標、plain = 沒有;-wrap = 欄標 `meta.wrap`);url = DataTable 網址格(`meta.linkIcon`);
 * select = Select 可搜尋(icon = 選項的 `icon`、node = 選項的 `startContent`、renderer = `selectedItemRenderer`,PeoplePicker 走這條)。
 */
export const TYPING_PREFIX_CASES = [
  ['link|edit-typing', true], ['link|edit-empty', true], ['link|edit-link', false], ['link|readonly', false],
  ['input|edit', true], ['input|view', false], ['input|readonly', false], ['input|disabled', false],
  ['textarea|edit', true], ['textarea|view', false],
  ['title|edit|open', true], ['title|edit|plain', true], ['title|edit-wrap|open', true], ['title|edit-wrap|plain', true],
  ['title|view|open', false], ['title|view|plain', false], ['title|view-wrap|open', false], ['title|view-wrap|plain', false],
  ['url|edit', true], ['url|view', false],
  ['select-icon|open', true], ['select-icon|closed', false], ['select-node|open', true], ['select-node|closed', false],
  ['select-renderer|open', true], ['select-renderer|closed', false],
]
/** 可開啟的標題格:前置節點要在開詳情的連結 / 按鈕裡(D11 乙;一起是連結的滑過範圍、單色圖示跟字一起變色) */
export const OPEN_VALUE_INSIDE_CASES = ['title|view|open', 'title|view-wrap|open']

/** 純函式:每格 { visible, inOpenValue } → 不符的格(呼叫端與 selftest 共用) */
export function judgeTypingPrefix(results) {
  const failures = []
  for (const [key, typing] of TYPING_PREFIX_CASES) {
    const r = results[`typing|${key}`]
    if (!r) { failures.push(`typing|${key}: 沒量到`); continue }
    if (typing && r.visible !== 0) failures.push(`typing|${key}: 打字狀態不畫值的前綴 / 前置節點,實際畫了 ${r.visible} 個`)
    if (!typing && r.visible !== 1) failures.push(`typing|${key}: 顯示狀態要畫 1 個值的前綴 / 前置節點,實際 ${r.visible} 個`)
  }
  for (const key of OPEN_VALUE_INSIDE_CASES) {
    const r = results[`typing|${key}`]
    if (r && r.inOpenValue !== 1) failures.push(`typing|${key}: 前置節點要在開詳情的連結 / 按鈕裡(實際裡面 ${r.inOpenValue} 個)`)
  }
  return failures
}

/** 新分頁預告的 DS 預設字與換語言後的字(link-input.spec.md「新分頁預告」;探針換語言那一格用 NEW_TAB_TRANSLATED) */
export const NEW_TAB_DEFAULT = '(在新分頁開啟)'
export const NEW_TAB_TRANSLATED = '(opens in new tab)'
/** 換語言那幾格:同一個值在這幾種模式包 I18nProvider 渲染,名字要接換過的字 */
export const NEW_TAB_I18N_MODES = ['view', 'readonly', 'edit', 'cellReadonly']

/**
 * 純函式:新分頁預告(2026-11-27 起,link-input.spec.md「新分頁預告」)。
 * 每格 r.links = [{ label, text }](label = <a> 的 aria-label,text = 連結裡看得到的字);每個連結的名字都要 = 顯示的字 + 空格 + 預告。
 * 換語言的格(`i18n|<mode>`)名字要接 NEW_TAB_TRANSLATED;每一格至少要有一個連結(沒量到連結 = 儀器沒在看)。
 */
export function judgeNewTab(results) {
  const failures = []
  const check = (key, links, notice) => {
    for (const l of links) {
      if (!l.label) { failures.push(`${key}: 連結沒有讀屏名字(少了新分頁預告)`); continue }
      if (l.label !== `${l.text} ${notice}`) failures.push(`${key}: 連結名字應為「${l.text} ${notice}」,實際「${l.label}」`)
    }
  }
  for (const mode of MODES) {
    for (const value of ALL) {
      const key = `${mode}|${value}`
      const r = results[key]
      if (!r) { failures.push(`${key}: 沒量到`); continue }
      check(key, r.links ?? [], NEW_TAB_DEFAULT)
    }
  }
  for (const mode of NEW_TAB_I18N_MODES) {
    const key = `i18n|${mode}`
    const r = results[key]
    if (!r || !(r.links?.length >= 1)) { failures.push(`${key}: 換語言那一格沒量到連結`); continue }
    check(key, r.links, NEW_TAB_TRANSLATED)
  }
  return failures
}

/** 純函式:每格 { anchors: [{href}], text } → 不符的格(呼叫端與 selftest 共用,M37:判斷式只有一份) */
export function judge(results) {
  const failures = []
  // href 只准 http(s) 網址或解析後仍在同一個網站的站內路徑
  const PROBE = 'https://same-site.invalid'
  const allowedProtocol = (href) => {
    try { if (['http:', 'https:'].includes(new URL(href).protocol)) return true } catch { /* 不是絕對網址 → 看是不是站內路徑 */ }
    try { return href.startsWith('/') && new URL(href, PROBE).origin === PROBE } catch { return false }
  }
  const norm = (x) => x.replace(/\s+/g, ' ').trim()
  for (const mode of MODES) {
    for (const value of ALL) {
      const key = `${mode}|${value}`
      const r = results[key]
      if (!r) { failures.push(`${key}: 沒量到`); continue }
      for (const a of r.anchors) if (!allowedProtocol(a.href)) failures.push(`${key}: href「${a.href}」不是 http(s)`)
      // disabled 一律純文字(不可點,規則見 spec「readonly / disabled」),不論合不合法;顯示的字與 readonly 同一份(停用只換顏色,
      // 有值不能顯示成空值 —— M24;2026-10-21 r1b fields F2:修前 mailto: / tel: / javascript: / data: 在停用時畫成「-」)
      if (mode === 'disabled') {
        if (r.anchors.length) failures.push(`${key}: disabled 不該有連結`)
        const ro = results[`readonly|${value}`]
        if (ro && norm(r.text) !== norm(ro.text)) failures.push(`${key}: disabled 顯示「${norm(r.text).slice(0, 40)}」,readonly 顯示「${norm(ro.text).slice(0, 40)}」—— 停用只換顏色,字應相同`)
        continue
      }
      const linkable = VALID.includes(value) || LOOKS_LIKE.includes(value) || (SAME_SITE.includes(value) && mode !== 'edit')
      if (linkable && r.anchors.length !== 1) failures.push(`${key}: 應畫成 1 個連結,實際 ${r.anchors.length}`)
      if (LOOKS_LIKE.includes(value) && r.anchors.length === 1 && r.anchors[0].href !== `https://${value}`) failures.push(`${key}: 網址樣字的 href 應補成「https://${value}」,實際「${r.anchors[0].href}」`)
      if (!linkable && mode !== 'edit' && r.anchors.length !== 0) failures.push(`${key}: 不合法的值應是一般文字,實際 ${r.anchors.length} 個連結`)
      if (!linkable && mode !== 'edit' && !norm(r.text).includes(norm(value).slice(0, 12))) failures.push(`${key}: 一般文字裡看不到這個值(${JSON.stringify(r.text.slice(0, 60))})`)
    }
  }
  return failures
}

const PROBE = `
import { renderToStaticMarkup } from 'react-dom/server'
import { LinkInput } from '@/design-system/components/LinkInput/link-input'
import { resolveCellComponent } from '@/design-system/components/DataTable/cell-registry'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { I18nProvider } from '@/design-system/lib/i18n/i18n-context'
import { Paperclip } from 'lucide-react'
import { Input } from '@/design-system/components/Input/input'
import { Textarea } from '@/design-system/components/Textarea/textarea'
import { Select } from '@/design-system/components/Select/select'
const UrlCell = resolveCellComponent('url')
const TitleCell = resolveCellComponent('title')
// icon:值的前綴圖示(LinkInput icon / 表格 meta.linkIcon);不給 = 原本的量法
const el = (mode: string, value: string, icon?: typeof Paperclip) => {
  switch (mode) {
    case 'view': return <LinkInput mode="view" value={value} icon={icon} />
    case 'viewChrome': return <LinkInput mode="view" value={value} showDisplayEndIcon icon={icon} />
    case 'readonly': return <LinkInput mode="readonly" value={value} icon={icon} />
    case 'disabled': return <LinkInput mode="disabled" value={value} icon={icon} />
    case 'edit': return <LinkInput value={value} onChange={() => {}} icon={icon} />
    case 'cellEditable': return <UrlCell value={value} meta={{ linkIcon: icon }} mode="view" size="md" isEditable onRequestEdit={() => {}} />
    default: return <UrlCell value={value} meta={{ linkIcon: icon }} mode="view" size="md" isEditable={false} />
  }
}
const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;/g, "'")
const render = (node: unknown) => renderToStaticMarkup(<TooltipProvider>{node as never}</TooltipProvider>)
const anchorInners = (html: string) => [...html.matchAll(/<a\\b[^>]*\\bhref="[^"]*"[^>]*>([\\s\\S]*?)<\\/a>/g)].map((m) => m[1])
const textOf = (s: string) => decode(s.replace(/<[^>]+>/g, ' ')).replace(/\\s+/g, ' ').trim()
const ICON_MARK = /data-link-value-icon=""/g
// 新分頁預告:每個 <a href> 的 aria-label 與連結裡看得到的字
const linksOf = (html: string) => [...html.matchAll(/<a\\b([^>]*\\bhref="[^"]*"[^>]*)>([\\s\\S]*?)<\\/a>/g)].map((m) => {
  const label = /\\baria-label="([^"]*)"/.exec(m[1])
  return { label: label ? decode(label[1]) : '', text: textOf(m[2]) }
})
const out: Record<string, unknown> = {}
for (const mode of ${JSON.stringify(MODES)}) {
  for (const value of ${JSON.stringify(ALL)}) {
    const html = render(el(mode, value))
    const anchors = [...html.matchAll(/<a\\b[^>]*\\bhref="([^"]*)"/g)].map((m) => ({ href: decode(m[1]) }))
    const text = decode(html.replace(/<[^>]+>/g, ' ')).replace(/\\s+/g, ' ')
    out[mode + '|' + value] = { anchors, text, links: linksOf(html) }
  }
  if (${JSON.stringify(NEW_TAB_I18N_MODES)}.includes(mode)) {
    const html = render(<I18nProvider labels={{ 'link-input': { opensInNewTab: ${JSON.stringify(NEW_TAB_TRANSLATED)} } }}>{el(mode, ${JSON.stringify(VALID[0])}) as never}</I18nProvider>)
    out['i18n|' + mode] = { links: linksOf(html) }
  }
  // 值的前綴圖示:同一格帶 / 不帶圖示各渲染一次(連結的名字 = 連結裡的字,兩者要相同)
  for (const value of ${JSON.stringify(ICON_VALUES)}) {
    const html = render(el(mode, value, Paperclip))
    const plain = render(el(mode, value))
    const inners = anchorInners(html)
    out['icon|' + mode + '|' + value] = {
      icons: (html.match(ICON_MARK) ?? []).length,
      iconsInAnchor: inners.reduce((n, s) => n + (s.match(ICON_MARK) ?? []).length, 0),
      // 圖示那一格(ItemPrefix)裡第一個 svg 帶 aria-hidden="true"
      iconsHidden: [...html.matchAll(/data-link-value-icon=""[^>]*>\\s*<svg\\b[^>]*>/g)].filter((m) => /aria-hidden="true"/.test(m[0])).length,
      anchors: inners.length,
      anchorText: inners.map(textOf).join(' | '),
      anchorTextPlain: anchorInners(plain).map(textOf).join(' | '),
    }
  }
}
// ── 打字狀態不畫值的前綴 / 前置節點(judgeTypingPrefix)──
// 前置節點用探針自己的記號(data-probe-start),圖示用 lucide 的 class(lucide-paperclip):量的是「產品給的那個東西有沒有畫出來」,不是 DS 包它的那一層
const START = () => <span data-probe-start="" role="img" aria-label="缺陷">◆</span>
const MARK = /data-probe-start=""|lucide-paperclip/g
const VOIDS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'])
// 一個元素從開頭標籤到成對結束標籤的範圍(同名巢狀計數;SSR 輸出成對)
const elementEnd = (html: string, start: number, tag: string, openLen: number) => {
  const re = new RegExp('<(/?)' + tag + '\\\\b[^>]*>', 'g')
  re.lastIndex = start + openLen
  let depth = 1
  let m: RegExpExecArray | null
  while (depth > 0 && (m = re.exec(html))) { if (m[1] === '/') depth--; else if (!m[0].endsWith('/>')) depth++ }
  if (depth !== 0) throw new Error('<' + tag + '> 沒有成對的結束標籤')
  return re.lastIndex
}
// 拿掉畫面上看不到的量尺(class 含 invisible 的整棵;Select 打開時「關著那一段值」的量尺就是這種)
const stripInvisible = (html: string) => {
  let out = ''
  let i = 0
  const open = /<([a-zA-Z][a-zA-Z0-9-]*)\\b([^>]*)>/g
  for (;;) {
    open.lastIndex = i
    const m = open.exec(html)
    if (!m) { out += html.slice(i); break }
    const cls = /\\bclass="([^"]*)"/.exec(m[2])
    if (!cls || !cls[1].split(/\\s+/).includes('invisible') || VOIDS.has(m[1].toLowerCase()) || m[2].endsWith('/')) { out += html.slice(i, m.index + m[0].length); i = m.index + m[0].length; continue }
    out += html.slice(i, m.index)
    i = elementEnd(html, m.index, m[1], m[0].length)
  }
  return out
}
// 開詳情的連結 / 按鈕(帶 data-link-stretch 的 <a> / <button>)裡面的記號數
const inOpenValue = (html: string) => {
  let n = 0
  const re = /<(a|button)\\b([^>]*\\bdata-link-stretch=""[^>]*)>/g
  let m: RegExpExecArray | null
  while ((m = re.exec(html))) n += (html.slice(m.index, elementEnd(html, m.index, m[1], m[0].length)).match(MARK) ?? []).length
  return n
}
const noop = () => {}
const titleMeta = (open: boolean, wrap: boolean) => ({ type: 'title', getRowStartContent: START, ...(open ? { onRowOpen: noop } : {}), ...(wrap ? { wrap: true } : {}) })
const LONG = '結帳頁在 Safari 17 送出訂單後沒有導向付款完成頁'
const typingCases: Record<string, () => unknown> = {
  'link|edit-typing': () => <LinkInput value="ops@example.com" onChange={noop} icon={Paperclip} />,
  'link|edit-empty': () => <LinkInput value="" onChange={noop} icon={Paperclip} />,
  'link|edit-link': () => <LinkInput value="https://github.com/acme/web" onChange={noop} icon={Paperclip} />,
  'link|readonly': () => <LinkInput mode="readonly" value="https://github.com/acme/web" icon={Paperclip} />,
  'input|edit': () => <Input defaultValue={LONG} startContent={<START />} />,
  'input|view': () => <Input mode="view" value={LONG} startContent={<START />} />,
  'input|readonly': () => <Input mode="readonly" value={LONG} startContent={<START />} />,
  'input|disabled': () => <Input mode="disabled" value={LONG} startContent={<START />} />,
  'textarea|edit': () => <Textarea defaultValue={LONG} startContent={<START />} />,
  'textarea|view': () => <Textarea mode="view" value={LONG} startContent={<START />} />,
  'url|edit': () => <UrlCell value="https://github.com/acme/web" meta={{ linkIcon: Paperclip }} mode="edit" size="md" isEditable />,
  'url|view': () => <UrlCell value="https://github.com/acme/web" meta={{ linkIcon: Paperclip }} mode="view" size="md" isEditable onRequestEdit={noop} />,
  'select-icon|open': () => <Select options={[{ value: 'a', label: '附件', icon: Paperclip }]} value="a" onChange={noop} searchable defaultOpen />,
  'select-icon|closed': () => <Select options={[{ value: 'a', label: '附件', icon: Paperclip }]} value="a" onChange={noop} searchable />,
  'select-node|open': () => <Select options={[{ value: 'a', label: '附件', startContent: <START /> }]} value="a" onChange={noop} searchable defaultOpen />,
  'select-node|closed': () => <Select options={[{ value: 'a', label: '附件', startContent: <START /> }]} value="a" onChange={noop} searchable />,
  'select-renderer|open': () => <Select options={[{ value: 'a', label: '陳怡君' }]} value="a" onChange={noop} searchable defaultOpen selectedItemRenderer={(o: { label: string }) => <><START />{o.label}</>} />,
  'select-renderer|closed': () => <Select options={[{ value: 'a', label: '陳怡君' }]} value="a" onChange={noop} searchable selectedItemRenderer={(o: { label: string }) => <><START />{o.label}</>} />,
}
for (const mode of ['edit', 'view']) for (const wrap of [false, true]) for (const open of [true, false]) {
  typingCases['title|' + mode + (wrap ? '-wrap' : '') + '|' + (open ? 'open' : 'plain')] = () => <TitleCell value={LONG} meta={titleMeta(open, wrap)} mode={mode} size="md" row={{}} isEditable onRequestEdit={noop} />
}
for (const [key, make] of Object.entries(typingCases)) {
  const html = render(make())
  const shown = stripInvisible(html)
  out['typing|' + key] = { visible: (shown.match(MARK) ?? []).length, inOpenValue: inOpenValue(shown) }
}
process.stdout.write(JSON.stringify(out))
`

export function measure() {
  if (!existsSync(ESBUILD)) throw new Error(`找不到 esbuild:${ESBUILD}(先 npm install)`)
  // 探針放在 repo 的 tmp/ 底下:esbuild 從探針所在資料夾往上找裸模組,放 os.tmpdir() 會先讀到暫存目錄上層剛好有的 node_modules
  //(0.1.0-beta.167 實例:上層一份別的 react → 兩份 React、Invalid hook call;scripts/lib/repo-scratch.mjs)
  const dir = repoScratchDir('link-url-display-')
  try {
    const src = path.join(dir, 'probe.tsx')
    const bundle = path.join(dir, 'probe.cjs')
    const meta = path.join(dir, 'meta.json')
    writeFileSync(src, PROBE)
    const env = { ...process.env, NODE_PATH: path.join(ROOT, 'node_modules'), NODE_ENV: 'development' }
    const build = spawnSync(ESBUILD, [src, '--bundle', '--platform=node', '--format=cjs', '--jsx=automatic', `--tsconfig=${path.join(ROOT, 'tsconfig.app.json')}`, '--loader:.css=empty', '--log-level=warning', '--define:process.env.NODE_ENV="development"', `--metafile=${meta}`, `--outfile=${bundle}`], { cwd: ROOT, encoding: 'utf8', env })
    if (build.status !== 0) throw new Error(`esbuild 打包失敗:\n${build.stderr}`)
    // 前提檢查(共用的那一份;scripts/lib/repo-scratch.mjs):打包進去的 node_modules 檔都要是 repo 那一份,借到 repo 上層的 = 儀器失效
    const foreign = foreignModulesInMetafile(meta, { cwd: ROOT })
    if (foreign.length) throw new Error(`前提不成立(儀器失效):探針打包進 repo 以外的 node_modules 檔 ${foreign.length} 個(例 ${foreign.slice(0, 3).join('、')})—— 不是 repo 那一份依賴`)
    const run = spawnSync(process.execPath, [bundle], { cwd: ROOT, encoding: 'utf8', env, maxBuffer: 16 * 1024 * 1024 })
    if (run.status !== 0) throw new Error(`探針執行失敗:\n${run.stderr}`)
    const json = run.stdout.trim()
    if (!json) throw new Error('探針沒有輸出(儀器失效)')
    return JSON.parse(json)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

function selftest() {
  let ok = true
  const good = {}
  for (const mode of MODES) for (const value of ALL) {
    const linkable = mode !== 'disabled' && (VALID.includes(value) || LOOKS_LIKE.includes(value) || (SAME_SITE.includes(value) && mode !== 'edit'))
    good[`${mode}|${value}`] = { anchors: linkable ? [{ href: LOOKS_LIKE.includes(value) ? `https://${value}` : value }] : [], text: ` ${value} ` }
  }
  if (judge(good).length !== 0) { console.error('✗ selftest:正確形狀應綠,實際:', judge(good)); ok = false }
  const bad1 = { ...good, 'readonly|ops@example.com': { anchors: [{ href: 'https://ops@example.com' }], text: 'ops@example.com' } }
  if (!judge(bad1).some((f) => f.startsWith('readonly|ops@example.com'))) { console.error('✗ selftest:不合法的值(信箱)畫成連結應紅'); ok = false }
  const bad7 = { ...good, 'cellReadonly|acme.com': { anchors: [], text: 'acme.com' } }
  if (!judge(bad7).some((f) => /應畫成 1 個連結/.test(f))) { console.error('✗ selftest:網址樣字沒畫成連結應紅'); ok = false }
  const bad8 = { ...good, 'view|www.example.com/pricing': { anchors: [{ href: 'www.example.com/pricing' }], text: 'example.com' } }
  if (!judge(bad8).some((f) => /應補成/.test(f))) { console.error('✗ selftest:網址樣字的 href 沒補 https:// 應紅'); ok = false }
  const bad2 = { ...good, 'cellEditable|javascript:alert(1)': { anchors: [{ href: 'javascript:alert(1)' }], text: '' } }
  if (!judge(bad2).some((f) => /不是 http\(s\)/.test(f))) { console.error('✗ selftest:javascript: href 應紅'); ok = false }
  const bad3 = { ...good, 'view|https://github.com/acme/web': { anchors: [], text: 'github.com' } }
  if (!judge(bad3).some((f) => /應畫成 1 個連結/.test(f))) { console.error('✗ selftest:合法網址沒畫成連結應紅'); ok = false }
  const bad4 = { ...good, 'cellReadonly|//evil.example/x': { anchors: [{ href: '//evil.example/x' }], text: 'x' } }
  if (!judge(bad4).some((f) => /不是 http\(s\)|不合法的值應是一般文字/.test(f))) { console.error('✗ selftest:會被正規化成別的網站的 //host 畫成連結應紅'); ok = false }
  const bad5 = { ...good, 'readonly|/projects/8821/tasks/4821': { anchors: [], text: '/projects/8821/tasks/4821' } }
  if (!judge(bad5).some((f) => /應畫成 1 個連結/.test(f))) { console.error('✗ selftest:站內路徑沒畫成連結應紅'); ok = false }
  const bad6 = { ...good, 'disabled|mailto:ops@example.com': { anchors: [], text: ' - ' } }
  if (!judge(bad6).some((f) => /停用只換顏色/.test(f))) { console.error('✗ selftest:停用時把有值的格畫成「-」應紅'); ok = false }
  if (judge({}).length < MODES.length) { console.error('✗ selftest:空結果應每格都紅'); ok = false }
  // 值的前綴圖示(judgeIcon):正確形狀綠,六種壞法各紅
  const goodIcon = {}
  for (const mode of MODES) for (const value of ICON_VALUES) {
    const linkable = value !== '' && (VALID.includes(value) || LOOKS_LIKE.includes(value) || (SAME_SITE.includes(value) && mode !== 'edit'))
    const draw = value !== '' && (mode === 'edit' ? linkable : true)
    const inAnchor = draw && linkable && mode !== 'disabled'
    goodIcon[`icon|${mode}|${value}`] = { icons: draw ? 1 : 0, iconsInAnchor: inAnchor ? 1 : 0, iconsHidden: draw ? 1 : 0, anchors: inAnchor ? 1 : 0, anchorText: inAnchor ? 'github.com' : '', anchorTextPlain: inAnchor ? 'github.com' : '' }
  }
  if (judgeIcon(goodIcon).length !== 0) { console.error('✗ selftest:值的圖示正確形狀應綠,實際:', judgeIcon(goodIcon)); ok = false }
  const iconBad = [
    ['圖示在連結外面', 'icon|readonly|https://github.com/acme/web', { iconsInAnchor: 0 }, /要在連結裡/],
    ['停用沒畫圖示', 'icon|disabled|https://github.com/acme/web', { icons: 0, iconsHidden: 0 }, /應畫 1 個/],
    ['空值畫了圖示', 'icon|readonly|', { icons: 1, iconsHidden: 1 }, /空值不畫/],
    ['打字狀態畫了圖示', 'icon|edit|ops@example.com', { icons: 1, iconsHidden: 1 }, /打字狀態不畫/],
    ['圖示沒有 aria-hidden', 'icon|cellReadonly|https://github.com/acme/web', { iconsHidden: 0 }, /aria-hidden/],
    ['加圖示後連結的名字變了', 'icon|view|acme.com', { anchorText: '圖示 github.com' }, /名字變了/],
  ]
  for (const [name, key, patch, re] of iconBad) {
    const bad = { ...goodIcon, [key]: { ...goodIcon[key], ...patch } }
    if (!judgeIcon(bad).some((f) => f.startsWith(key) && re.test(f))) { console.error(`✗ selftest:值的圖示「${name}」應紅`); ok = false }
  }
  if (judgeIcon({}).length < MODES.length) { console.error('✗ selftest:值的圖示空結果應每格都紅'); ok = false }
  // 新分頁預告(judgeNewTab):正確形狀綠;少了名字 / 名字沒接預告 / 名字不是以看得到的字開頭 / 換語言沒生效 / 換語言那格沒連結 各紅
  const goodNewTab = {}
  for (const mode of MODES) for (const value of ALL) {
    const linkable = mode !== 'disabled' && (VALID.includes(value) || LOOKS_LIKE.includes(value) || (SAME_SITE.includes(value) && mode !== 'edit'))
    goodNewTab[`${mode}|${value}`] = { links: linkable ? [{ label: `github.com ${NEW_TAB_DEFAULT}`, text: 'github.com' }] : [] }
  }
  for (const mode of NEW_TAB_I18N_MODES) goodNewTab[`i18n|${mode}`] = { links: [{ label: `github.com ${NEW_TAB_TRANSLATED}`, text: 'github.com' }] }
  if (judgeNewTab(goodNewTab).length !== 0) { console.error('✗ selftest:新分頁預告正確形狀應綠,實際:', judgeNewTab(goodNewTab)); ok = false }
  const newTabBad = [
    ['少了讀屏名字', 'readonly|https://github.com/acme/web', { links: [{ label: '', text: 'github.com' }] }, /沒有讀屏名字/],
    ['名字沒接預告', 'cellEditable|acme.com', { links: [{ label: 'github.com', text: 'github.com' }] }, /連結名字應為/],
    ['名字不是以看得到的字開頭', 'view|https://github.com/acme/web', { links: [{ label: `${NEW_TAB_DEFAULT} github.com`, text: 'github.com' }] }, /連結名字應為/],
    ['換語言沒生效', 'i18n|cellReadonly', { links: [{ label: `github.com ${NEW_TAB_DEFAULT}`, text: 'github.com' }] }, /連結名字應為/],
    ['換語言那格沒連結', 'i18n|view', { links: [] }, /沒量到連結/],
  ]
  for (const [name, key, patch, re] of newTabBad) {
    const bad = { ...goodNewTab, [key]: { ...goodNewTab[key], ...patch } }
    if (!judgeNewTab(bad).some((f) => f.startsWith(key) && re.test(f))) { console.error(`✗ selftest:新分頁預告「${name}」應紅`); ok = false }
  }
  // 儀器有眼睛:真的渲染一次,合法網址在 view / readonly / 表格格都讀得到連結
  const out = measure()
  for (const k of ['view|https://github.com/acme/web', 'readonly|https://github.com/acme/web', 'cellEditable|https://github.com/acme/web', 'view|/projects/8821/tasks/4821', 'view|www.example.com/pricing']) {
    if (!(out[k]?.anchors?.length === 1)) { console.error(`✗ selftest:對照組 ${k} 應讀到 1 個連結,實際`, out[k]); ok = false }
  }
  // 儀器有眼睛:帶圖示渲染時,唯讀與表格格的合法網址讀得到連結裡的圖示
  for (const k of ['icon|readonly|https://github.com/acme/web', 'icon|cellReadonly|https://github.com/acme/web', 'icon|edit|https://github.com/acme/web']) {
    if (!(out[k]?.iconsInAnchor === 1)) { console.error(`✗ selftest:對照組 ${k} 應讀到連結裡 1 個值的圖示,實際`, out[k]); ok = false }
  }
  // 打字狀態不畫值的前綴 / 前置節點(judgeTypingPrefix):正確形狀綠,三種壞法各紅;真的渲染一次,顯示狀態每一格都讀得到(儀器有眼睛)
  const goodTyping = {}
  for (const [key, typing] of TYPING_PREFIX_CASES) goodTyping[`typing|${key}`] = { visible: typing ? 0 : 1, inOpenValue: OPEN_VALUE_INSIDE_CASES.includes(key) ? 1 : 0 }
  if (judgeTypingPrefix(goodTyping).length !== 0) { console.error('✗ selftest:打字狀態正確形狀應綠,實際:', judgeTypingPrefix(goodTyping)); ok = false }
  const typingBad = [
    ['打字狀態畫了前置節點', 'typing|title|edit|open', { visible: 1 }, /打字狀態不畫/],
    ['顯示狀態沒畫(儀器沒在看)', 'typing|input|view', { visible: 0 }, /顯示狀態要畫 1 個/],
    ['前置節點在連結外面', 'typing|title|view|open', { inOpenValue: 0 }, /要在開詳情的連結/],
  ]
  for (const [name, key, patch, re] of typingBad) {
    const bad = { ...goodTyping, [key]: { ...goodTyping[key], ...patch } }
    if (!judgeTypingPrefix(bad).some((f) => f.startsWith(key) && re.test(f))) { console.error(`✗ selftest:打字狀態「${name}」應紅`); ok = false }
  }
  if (judgeTypingPrefix({}).length < TYPING_PREFIX_CASES.length) { console.error('✗ selftest:打字狀態空結果應每格都紅'); ok = false }
  for (const [key, typing] of TYPING_PREFIX_CASES) {
    if (!typing && out[`typing|${key}`]?.visible !== 1) { console.error(`✗ selftest:對照組 typing|${key}(顯示狀態)應讀到 1 個值的前綴 / 前置節點,實際`, out[`typing|${key}`]); ok = false }
  }
  // 儀器有眼睛:真的渲染時讀得到連結的 aria-label(預設字與換語言後的字各一格)
  if (!(out['view|https://github.com/acme/web']?.links?.[0]?.label?.endsWith(NEW_TAB_DEFAULT))) { console.error('✗ selftest:對照組 view 應讀到接預告的連結名字,實際', out['view|https://github.com/acme/web']?.links); ok = false }
  if (!(out['i18n|cellReadonly']?.links?.[0]?.label?.endsWith(NEW_TAB_TRANSLATED))) { console.error('✗ selftest:對照組 i18n|cellReadonly 應讀到換過語言的預告,實際', out['i18n|cellReadonly']?.links); ok = false }
  console.log(ok ? '✅ link-input-url-display selftest PASS' : '❌ link-input-url-display selftest FAIL')
  return ok
}

const isMain = isDirectRun(import.meta.url)
if (isMain) {
  if (process.argv.includes('--selftest')) process.exit(selftest() ? 0 : 1)
  const measured = measure()
  const failures = [...judge(measured), ...judgeIcon(measured), ...judgeNewTab(measured), ...judgeTypingPrefix(measured)]
  if (failures.length) {
    console.error(`✗ link-input-url-display:${failures.length} 格不符\n  ${failures.slice(0, 30).join('\n  ')}`)
    process.exit(1)
  }
  console.log(`✓ link-input-url-display:${MODES.length} 種模式 × ${ALL.length} 種值 —— 只有網頁網址(含補上 https:// 的網址樣字)與站內路徑畫成連結,其他是一般文字,沒有別的 href;` +
    `帶值的前綴圖示 ${MODES.length} × ${ICON_VALUES.length} 格 —— 連結裡的圖示、停用與一般文字照畫、空值與打字狀態不畫、讀屏略過、連結名字不變;` +
    `每個連結的讀屏名字 = 顯示的字 +「${NEW_TAB_DEFAULT}」,換語言 ${NEW_TAB_I18N_MODES.length} 格照用換過的字;` +
    `打字狀態不畫值的前綴 / 前置節點 ${TYPING_PREFIX_CASES.length} 格(LinkInput / Input / Textarea / 標題格 / 網址格 / Select,顯示狀態照畫;可開啟的標題格前置節點在連結裡)`)
}
