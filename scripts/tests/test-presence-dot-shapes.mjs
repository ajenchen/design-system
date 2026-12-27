#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#Status 形狀(五態) 「五種狀態各有一個形狀、顏色不變」
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#Status 形狀(五態) 「畫法只有一份:`avatar-presence.tsx` 的 `PresenceDotShape`」
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#Status 形狀(五態) 「取 `CAT_SOLID_TOKENS[色相].text`,色相 = 該 status token 指到的類別色 step-6」
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#Status 形狀(五態) 「**離線的圈中間不填色**」
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#Status 形狀(五態) 「**請勿打擾不另開 token**:用的就是忙碌的顏色,兩者靠橫槓分辨」
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#Status dot 尺寸與比例 「`dotSize = clamp(8, round(avatarSize × 0.28), 28)`」
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#Status dot 尺寸與比例 「**`size="fill"` 照同一條**」
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#Status dot 尺寸與比例 「量到之前(伺服器渲染、第一次 layout 前)照 fill 模式的基準 32 算(= 9)」
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#PresenceDot(公開零件) 「圖示格 `ICON_SIZE[列尺寸]`(16 / 16 / 20)− 2,放在圖示格正中間」
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#PresenceDot(公開零件) 「**外框 = 圖示格**」
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#PresenceDot(公開零件) 「不傳 `size` = 跟所在的列(DropdownMenu / SelectMenu 等選單容器已給);不在選單容器裡 = md」
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#PresenceDot(公開零件) 「ProfileCard 狀態列固定傳 `md`」
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#PresenceDot(公開零件) 「點 `aria-hidden`」
 * @implements packages/design-system/src/components/ProfileCard/profile-card.spec.md#Status 區 「**狀態點與 Avatar 右下角的點是同一份畫法**」
 * @implements packages/design-system/src/components/ProfileCard/profile-card.spec.md#Status 區 「**狀態列用公開零件 `PresenceDot`(`size="md"`):16 的圖示格、點 14 放在格子正中間**」
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#Overlay:Status dot + Count badge(可並存,不同角) 「`avatar-presence.tsx` `PresenceDotShape`;非 Badge」
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#禁止事項 「不要自己拿 `--status-*` 畫在線狀態點」
 * @implements packages/design-system/src/components/Menu/menu-item.spec.md#startIcon vs avatar vs startContent(怎麼選) 「在線狀態點用 `PresenceDot`,外框自帶圖示格大小」
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#A11y 預設 「status dot(`PresenceDotShape` 的 SVG;公開零件 `PresenceDot` 的外框也是)`aria-hidden`」
 * @implements packages/design-system/src/components/ProfileCard/profile-card.spec.md#Status 區 「狀態點顏色走 `--status-*` presence token(2026-04-20):`online` / `busy` / `do-not-disturb` / `away` / `offline`——跟 Avatar status 同源、獨立於 success/warning/error(presence 不是 validation state)」
 * @implements packages/design-system/src/components/ProfileCard/profile-card.spec.md#文案(DS 預設 = 中文,全部可覆寫) 「線上 / 忙碌 / 請勿打擾 / 離開 / 離線」
 * @implements packages/design-system/src/components/ProfileCard/profile-card.spec.md#文案(DS 預設 = 中文,全部可覆寫) 「`profile-card.statusOnline` / `.statusBusy` / `.statusDoNotDisturb` / `.statusAway` / `.statusOffline`」
 * @implements packages/design-system/src/components/ProfileCard/profile-card.spec.md#禁止事項 「❌ Status section 的狀態點不要自訂色或自畫——走 `PresenceDot`(`--status-online/busy/away/offline` presence token,請勿打擾沿用 busy),與 Avatar status 同一份畫法,改色或另畫會跨元件漂移」
 * @implements packages/design-system/src/components/AccountMenu/account-menu.spec.md#A11y 預設 「狀態五組字沿用 ProfileCard 的 I18nProvider 鍵(`profile-card.statusOnline` / `.statusBusy` / `.statusDoNotDisturb` / `.statusAway` / `.statusOffline`,換語言時兩處一起換)」
 * @implements packages/design-system/src/components/AccountMenu/account-menu.spec.md#A11y 預設 「兩段之間的接字 = `account-menu.triggerWithStatus(label, status)`」
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#三種內容模式 「取完整的字,emoji、罕用字不切成半個」
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#三種內容模式 「國旗與組合 emoji 只取第一個部件」
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#A11y 預設 「沒給 `alt`、或給空字串時名字是「查看個人資訊」」
 * @gate-contract
 *   保證: 在線狀態點(畫法 `packages/design-system/src/components/Avatar/avatar-presence.tsx` PresenceDotShape,BL-425;
 *         公開零件 `avatar-presence-dot.tsx` PresenceDot,BL-426)
 *         (1) 五種狀態(PRESENCE_STATUSES)各畫成一個 `<svg data-presence-status aria-hidden viewBox="0 0 13 13">`;
 *         (2) 拿掉顏色只看形狀(元素種類、幾何、填色或描邊「有沒有」),五種兩兩不同 —— 狀態不只靠顏色分辨;
 *         (3) 離線沒有任何填色的元素(空心,露出後面的底);
 *         (4) 實心四種的底 = PRESENCE_SOLID_HUE 的 `--status-*`(請勿打擾 = 忙碌的顏色),上面的記號色 = CAT_SOLID_TOKENS[色相].text,
 *             色相 = tokens/color/semantic.css 裡那個 status token 指到的 `--color-<色相>-6`;離線的圈與叉 = `--status-offline`;
 *         (5) Avatar(24 / 32 / 40 / 48 / 64 / 96 / fill)與 ProfileCard 狀態列畫的是同一份(內容逐字等於 PresenceDotShape),
 *             點的直徑 = 規格兩條算法(Avatar clamp(8, round(size × 0.28), 28),fill 在靜態渲染下照基準 32 = 9;
 *             ProfileCard 狀態列 = 公開零件 md:16 的外框、點 14);
 *         (6) DS 原始碼(不含範例)裡讀 `var(--status-*)` 畫點的只有 avatar-presence.tsx(沒有第二份畫法)。
 *         (8) 公開零件 PresenceDot:外框 = 圖示格 ICON_SIZE[列尺寸](sm / md 16、lg 20)、aria-hidden,裡面的點 = 圖示格 − 2(14 / 18)
 *             且內容逐字等於 PresenceDotShape;不傳 size 跟 RowSizeProvider,沒有 provider = md。
 *         (7) 狀態文字:ProfileCard 狀態列的字 = 規格表那組(線上 / 忙碌 / 請勿打擾 / 離開 / 離線),AccountMenu 觸發鈕名稱 = 「帳號與設定，<那組字>」;
 *             I18nProvider 給 `profile-card.status*` 之後兩處一起換(AccountMenu 沿用 ProfileCard 的鍵,不另開)。
 *         (9) 頭像的首字是完整的一個字:emoji、罕用字開頭的名字不畫半個字(壞字);國旗與組合 emoji 取第一個部件;英文字首照樣大寫。
 *         (10) 滑過出名片的頭像一定有讀屏名稱:沒給 alt、給空字串都是「查看個人資訊」,有未讀數照樣接在後面。
 *   紅: 對照組 —— 改前的畫法(五種都是一個實心圓、只差顏色;Avatar 是 `<span class="rounded-full">` 不是 PresenceDot)必須被 (2)(3)(5) 指名;
 *       請勿打擾拿掉橫槓 / 離線填色 / 時鐘改白色 / semantic.css 把 online 改指 blue-6 / Avatar 點改大小 / 原始碼多一份畫法 /
 *       名片狀態列仍是 10 / 大選單的點仍是 14 / 公開零件沒跟 RowSizeProvider / fill 仍固定 10 /
 *       首字切成半個字 / 空字串的頭像沒有名稱 /
 *       請勿打擾沒接上 I18nProvider 鍵 / AccountMenu 觸發鈕名稱漏了狀態 → 各自被指名;
 *       現行原始碼任一條不成立 → 該題失敗、exit 1。
 *   綠: node --test 全過。純靜態(esbuild + react-dom/server 渲染),不開瀏覽器、不讀時間;重跑結果逐字相同。
 *   不涵蓋: 瀏覽器實際畫出來的像素(反鋸齒、深色模式的實際色值)、fill 模式量到直徑之後的點大小(要 layout)—— 交件的預覽讀回量;顏色值本身由 token 與 categorical-color-invariants I4 守。
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { foreignModulesInMeta } from '../lib/repo-scratch.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const SEMANTIC_CSS = join(ROOT, 'packages/design-system/src/tokens/color/semantic.css')
const DS_SRC = join(ROOT, 'packages/design-system/src')
const PRESENCE_FILE = 'packages/design-system/src/components/Avatar/avatar-presence.tsx'

/** Avatar 的尺寸(fill = 'fill')→ 點的直徑:avatar.spec.md「Status dot 尺寸與比例」(fill 照同一條;靜態渲染量不到直徑 → 基準 32) */
export const AVATAR_SIZES = [24, 32, 40, 48, 64, 96, 'fill']
const FILL_BASE_PX = 32
export const expectedAvatarDot = (size) => Math.max(8, Math.min(28, Math.round((size === 'fill' ? FILL_BASE_PX : size) * 0.28)))
/** 字前面那一格:avatar.spec.md「PresenceDot(公開零件)」—— 圖示格 = ICON_SIZE[列尺寸](tokens/uiSize/icon-size.ts),點 = 圖示格 − 2 */
export const ICON_CELL = { sm: 16, md: 16, lg: 20 }
export const inlineDot = (row) => ICON_CELL[row] - 2
/** ProfileCard 狀態列 = 公開零件 md(profile-card.spec.md「Status 區」,BL-426 10 → 14) */
export const PROFILE_CARD_CELL = ICON_CELL.md
export const PROFILE_CARD_DOT = inlineDot('md')
/** 量的公開零件情境 → 預期的列尺寸(none = 不傳、不在 provider 裡 → md;ctx-lg = 不傳、包在 RowSizeProvider lg 裡;ctx-lg-md = provider lg 但明寫 md) */
export const INLINE_CASES = { sm: 'sm', md: 'md', lg: 'lg', none: 'md', 'ctx-lg': 'lg', 'ctx-lg-md': 'md' }
/** 狀態文字(DS 預設)與 I18nProvider 鍵:avatar.spec.md「Status 形狀(五態)」表的「文字」欄;AccountMenu 觸發鈕名稱 = 「帳號與設定」+「，」+ 這組字(account-menu.spec.md「A11y 預設」) */
export const DEFAULT_LABELS = { online: '線上', busy: '忙碌', 'do-not-disturb': '請勿打擾', away: '離開', offline: '離線' }
export const LABEL_KEYS = { online: 'statusOnline', busy: 'statusBusy', 'do-not-disturb': 'statusDoNotDisturb', away: 'statusAway', offline: 'statusOffline' }
export const TRIGGER_LABEL = '帳號與設定'
/** (9) 名字 → 首字 */
export const INITIALS = { 'ada chen': 'A', '🐼 小圓': '🐼', '𠮷田 直樹': '𠮷', '  王小明': '王', '🇹🇼 台灣團隊': '🇹', '👩‍💻 值班': '👩' }
/** (10) 滑過出名片的頭像:alt(null = 不給)、未讀數 → 讀屏名稱 */
export const HOVER_NAMES = [[null, 0, '查看個人資訊'], ['', 0, '查看個人資訊'], ['', 3, '查看個人資訊，3 則未讀'], ['Ada Chen', 3, 'Ada Chen，3 則未讀']]

const PROBE = `
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { PresenceDotShape, PRESENCE_STATUSES, PRESENCE_SOLID_HUE } from '@/design-system/components/Avatar/avatar-presence'
import { PresenceDot } from '@/design-system/components/Avatar/avatar-presence-dot'
import { RowSizeProvider } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { Avatar } from '@/design-system/components/Avatar/avatar'
import { ProfileCard } from '@/design-system/components/ProfileCard/profile-card'
import { CAT_SOLID_TOKENS } from '@/design-system/tokens/categorical-color'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { AccountMenu } from '@/design-system/components/AccountMenu/account-menu'
import { I18nProvider } from '@/design-system/lib/i18n/i18n-context'
const I18N = ${JSON.stringify({ 'profile-card': Object.fromEntries(Object.entries(LABEL_KEYS).map(([status, key]) => [key, `P:${status}`])) })}
const SIZES = ${JSON.stringify(AVATAR_SIZES)}
const out = { statuses: [...PRESENCE_STATUSES], solid: PRESENCE_SOLID_HUE, catSolid: CAT_SOLID_TOKENS, dot: {}, inline: {}, avatar: {}, profileCard: {}, accountMenu: {}, profileCardI18n: {}, accountMenuI18n: {} }
for (const s of PRESENCE_STATUSES) {
  out.dot[s] = renderToStaticMarkup(<PresenceDotShape status={s} sizePx={13} />)
  out.inline[s] = {
    sm: renderToStaticMarkup(<PresenceDot status={s} size="sm" />),
    md: renderToStaticMarkup(<PresenceDot status={s} size="md" />),
    lg: renderToStaticMarkup(<PresenceDot status={s} size="lg" />),
    none: renderToStaticMarkup(<PresenceDot status={s} />),
    'ctx-lg': renderToStaticMarkup(<RowSizeProvider value="lg"><PresenceDot status={s} /></RowSizeProvider>),
    'ctx-lg-md': renderToStaticMarkup(<RowSizeProvider value="lg"><PresenceDot status={s} size="md" /></RowSizeProvider>),
  }
  out.avatar[s] = {}
  for (const size of SIZES) {
    const el = <Avatar size={size} alt="Ada Chen" status={s} />
    out.avatar[s][size] = renderToStaticMarkup(size === 'fill' ? <div style={{ width: 48, height: 48 }}>{el}</div> : el)
  }
  out.profileCard[s] = renderToStaticMarkup(<TooltipProvider><ProfileCard name="Ada Chen" status={s} /></TooltipProvider>)
  const menu = <TooltipProvider><AccountMenu user={{ name: 'Ada Chen', avatar: { status: s } }} /></TooltipProvider>
  out.accountMenu[s] = renderToStaticMarkup(menu)
  out.profileCardI18n[s] = renderToStaticMarkup(<I18nProvider labels={I18N}><TooltipProvider><ProfileCard name="Ada Chen" status={s} /></TooltipProvider></I18nProvider>)
  out.accountMenuI18n[s] = renderToStaticMarkup(<I18nProvider labels={I18N}>{menu}</I18nProvider>)
}
out.initials = Object.fromEntries(${JSON.stringify(Object.keys(INITIALS))}.map((name) => [name, renderToStaticMarkup(<Avatar alt={name} />)]))
out.hoverNames = ${JSON.stringify(HOVER_NAMES)}.map(([alt, badgeCount]) => renderToStaticMarkup(<Avatar alt={alt ?? undefined} badgeCount={badgeCount} hoverCard={<i />} />))
export { out }
`

/**
 * 打包並執行探針。打包成固定檔名、用字面 import() 在本行程裡跑(`scripts/.gate-bundles/README.md`):本檔在 harness 原始碼清單裡
 *(scripts/ 底下的 test-*.mjs 都是),不准另開子行程跑產生出來的檔、也不准起 node_modules/.bin 底下的執行檔(`infra/governance/lib/harness-source-inventory.mjs`);
 * 寫法同 `test-calendar-layout.mjs` 的 viewsDevBuild。NODE_ENV 在打包時定死(define)= development。
 * 前提檢查同 link-input-url-display-invariant:打包進去的 node_modules 都要是 repo 那一份。
 */
export async function measure() {
  mkdirSync(join(ROOT, 'scripts/.gate-bundles'), { recursive: true })
  let built
  try {
    built = await build({
      stdin: { contents: PROBE, resolveDir: ROOT, loader: 'tsx', sourcefile: 'presence-dot-probe.tsx' },
      bundle: true, format: 'esm', platform: 'node', jsx: 'automatic', logLevel: 'silent',
      tsconfig: join(ROOT, 'tsconfig.app.json'), loader: { '.css': 'empty' },
      define: { 'process.env.NODE_ENV': '"development"' },
      // 打包檔在 gitignore 的 scripts/.gate-bundles/:去掉空白與註解,不把原始碼註解帶進工作樹(同 test-calendar-layout.mjs)
      minifyWhitespace: true, legalComments: 'none', metafile: true,
      // react-dom/server 等 CommonJS 套件 require Node 內建模組:ESM 輸出補一個 require
      banner: { js: "import { createRequire as __presenceProbeRequire } from 'node:module'; const require = __presenceProbeRequire(import.meta.url);" },
      outfile: join(ROOT, 'scripts/.gate-bundles/presence-dot-probe.mjs'),
    })
  } catch (error) {
    throw new Error(`esbuild 打包失敗:\n${(error.errors ?? []).map((e) => e.text).join('\n') || error.message}`)
  }
  const foreign = foreignModulesInMeta(built.metafile, { cwd: ROOT })
  if (foreign.length) throw new Error(`前提不成立(儀器失效):探針打包進 repo 以外的 node_modules 檔 ${foreign.length} 個(例 ${foreign.slice(0, 3).join('、')})`)
  // import() 只准字面字串(scripts/.gate-bundles/README.md);每個行程只載入一次(ESM 快取)
  const mod = await import('../.gate-bundles/presence-dot-probe.mjs')
  if (!mod.out || typeof mod.out !== 'object') throw new Error('探針沒有輸出(儀器失效)')
  // 原本是子行程印 JSON 再解析:保留同一個形狀(只有可序列化的值)
  return JSON.parse(JSON.stringify(mod.out))
}

// ── 解析(純函式)────────────────────────────────────────────────────────────
const attrsOf = (text) => Object.fromEntries([...text.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, k, v]) => [k, v.replace(/&quot;/g, '"').replace(/&amp;/g, '&')]))
const styleOf = (style = '') => Object.fromEntries(style.split(';').map((d) => d.split(':').map((x) => x.trim())).filter(([k, v]) => k && v).map(([k, ...v]) => [k, v.join(':')]))
const GEOMETRY = ['cx', 'cy', 'r', 'x', 'y', 'width', 'height', 'rx', 'd', 'stroke-width', 'stroke-linecap', 'stroke-linejoin']

/** 一段 HTML 裡所有狀態點:{ status, attrs, inner, parts: [{ tag, geometry, fill, stroke }] }。 */
export function presenceDots(html) {
  const dots = []
  for (const m of html.matchAll(/<svg\b([^>]*)>([\s\S]*?)<\/svg>/g)) {
    const attrs = attrsOf(m[1])
    if (!('data-presence-status' in attrs)) continue
    const parts = [...m[2].matchAll(/<(circle|path|rect|line|polyline|ellipse)\b([^>]*?)\/?>/g)].map(([, tag, raw]) => {
      const a = attrsOf(raw)
      const st = styleOf(a.style)
      return {
        tag,
        geometry: GEOMETRY.filter((k) => k in a).map((k) => `${k}=${a[k]}`).join(' '),
        fill: st.fill ?? a.fill ?? null, // SVG 沒寫 fill = 黑色實心(預設);寫 none = 不填
        stroke: st.stroke ?? a.stroke ?? null,
      }
    })
    dots.push({ status: attrs['data-presence-status'], attrs, inner: m[2], parts })
  }
  return dots
}

/** ProfileCard 狀態列那個點後面緊接的字(點 → </svg> → 公開零件的 </span> → <span>字</span>);找不到 = null。 */
export function statusRowText(html) {
  const m = html.match(new RegExp(`<svg\\b[^>]*width="${PROFILE_CARD_DOT}"[^>]*data-presence-status[^>]*>[\\s\\S]*?</svg>\\s*(?:</span>\\s*)?<span[^>]*>([^<]*)</span>`)) ?? html.match(new RegExp(`<svg\\b[^>]*data-presence-status[^>]*width="${PROFILE_CARD_DOT}"[^>]*>[\\s\\S]*?</svg>\\s*(?:</span>\\s*)?<span[^>]*>([^<]*)</span>`))
  return m ? m[1] : null
}
/** 公開零件 PresenceDot 的外框:<span data-presence-dot ...>…</span> → { attrs, style, inner }(全部)。 */
export function presenceDotFrames(html) {
  return [...html.matchAll(/<span\b([^>]*\bdata-presence-dot="[^"]*"[^>]*)>([\s\S]*?<\/svg>)\s*<\/span>/g)].map(([, raw, inner]) => {
    const attrs = attrsOf(raw)
    return { attrs, style: styleOf(attrs.style), inner }
  })
}
/** AccountMenu 觸發鈕(button[aria-haspopup] 或第一個 button)的 aria-label;找不到 = null。 */
export function triggerName(html) {
  for (const m of html.matchAll(/<button\b([^>]*)>/g)) { const a = attrsOf(m[1]); if ('aria-label' in a) return a['aria-label'] }
  return null
}

/** 拿掉顏色的形狀:元素種類 + 幾何 + 「有沒有填色 / 描邊」(顏色值本身不算)。 */
export const shapeOf = (dot) => dot.parts.map((p) => `${p.tag}[${p.geometry}] fill:${p.fill === 'none' ? 'none' : 'paint'} stroke:${p.stroke && p.stroke !== 'none' ? 'paint' : 'none'}`).join(' + ')

/** semantic.css 的 `--status-<名>: var(--color-<色相>-6)` → { online: 'green', … }(讀不到的不列)。 */
export function statusHues(css) {
  const out = {}
  for (const m of css.matchAll(/--status-([a-z-]+):\s*var\(--color-([a-z-]+?)-6(?:-opaque)?\)/g)) if (!(m[1] in out)) out[m[1]] = m[2]
  return out
}

/**
 * 判定(純函式;呼叫端與對照組共用)。m = measure() 的輸出;css = semantic.css 全文;sources = { 相對路徑: 內容 }(DS 原始碼,不含範例)。
 * 回傳不符的每一條(空 = 綠)。
 */
export function judge(m, { css, sources }) {
  const fails = []
  const statuses = m.statuses ?? []
  if (statuses.length !== 5) fails.push(`PRESENCE_STATUSES 應有 5 種,實際 ${statuses.length}`)
  const dotOf = {}
  for (const s of statuses) {
    const dots = presenceDots(m.dot?.[s] ?? '')
    if (dots.length !== 1) { fails.push(`(1) ${s}:PresenceDot 應畫恰好一個 svg[data-presence-status],實際 ${dots.length}`); continue }
    const d = dots[0]
    if (d.status !== s) fails.push(`(1) ${s}:data-presence-status = ${d.status}`)
    if (d.attrs['aria-hidden'] !== 'true') fails.push(`(1) ${s}:點要 aria-hidden(狀態文字由消費端給)`)
    if (d.attrs.viewBox !== '0 0 13 13') fails.push(`(1) ${s}:viewBox 應為 0 0 13 13,實際 ${d.attrs.viewBox}`)
    if (d.parts.length === 0) fails.push(`(1) ${s}:svg 裡沒有任何形狀`)
    dotOf[s] = d
  }
  // (2) 不看顏色也分得出來
  const seen = new Map()
  for (const s of statuses) {
    if (!dotOf[s]) continue
    const key = shapeOf(dotOf[s])
    if (seen.has(key)) fails.push(`(2) ${seen.get(key)} 與 ${s} 拿掉顏色後形狀相同 —— 只靠顏色分辨(WCAG 1.4.1;avatar.spec.md「Status 形狀(五態)」)`)
    else seen.set(key, s)
  }
  // (3) 離線空心
  if (dotOf.offline) {
    const filled = dotOf.offline.parts.filter((p) => p.fill !== 'none')
    if (filled.length) fails.push(`(3) offline:有 ${filled.length} 個填色的元素(${filled.map((p) => p.tag).join('、')})—— 離線是空心圈,中間要露出後面的底`)
    for (const p of dotOf.offline.parts) if (p.stroke !== 'var(--status-offline)') fails.push(`(4) offline:${p.tag} 的描邊應為 var(--status-offline),實際 ${p.stroke}`)
  }
  // (4) 實心四種:底色 / 記號色 / 色相 = semantic.css
  const hues = statusHues(css)
  const solid = m.solid ?? {}
  if (solid['do-not-disturb']?.fill !== solid.busy?.fill) fails.push(`(4) 請勿打擾的底應與忙碌同色,實際 ${solid['do-not-disturb']?.fill} / ${solid.busy?.fill}`)
  for (const [s, token] of [['online', 'online'], ['busy', 'busy'], ['do-not-disturb', 'busy'], ['away', 'away']]) {
    const d = dotOf[s]
    const spec = solid[s]
    if (!d || !spec) { if (!spec) fails.push(`(4) PRESENCE_SOLID_HUE 少 ${s}`); continue }
    if (spec.fill !== `var(--status-${token})`) fails.push(`(4) ${s}:底應為 var(--status-${token}),PRESENCE_SOLID_HUE 寫 ${spec.fill}`)
    if (hues[token] !== spec.hue) fails.push(`(4) ${s}:PRESENCE_SOLID_HUE 色相 ${spec.hue} ≠ semantic.css --status-${token} 指到的 ${hues[token] ?? '(讀不到)'} —— 記號色會配錯底`)
    const [base, ...marks] = d.parts
    if (!base || base.tag !== 'circle' || !/\br=6\.5\b/.test(base.geometry) || base.fill !== spec.fill) fails.push(`(4) ${s}:第一個元素應是 r=6.5、填 ${spec.fill} 的實心圓,實際 ${base ? `${base.tag}[${base.geometry}] fill ${base.fill}` : '(無)'}`)
    const want = m.catSolid?.[spec.hue]?.text
    if (!want) fails.push(`(4) ${s}:CAT_SOLID_TOKENS 沒有 ${spec.hue}`)
    for (const p of marks) {
      const color = p.fill !== 'none' ? p.fill : p.stroke
      if (color !== want) fails.push(`(4) ${s}:記號 ${p.tag} 的顏色應為 CAT_SOLID_TOKENS.${spec.hue}.text(${want}),實際 ${color} —— 實心底字色原則`)
    }
  }
  // (5) Avatar / ProfileCard 畫的是同一份,大小照現行算法
  for (const s of statuses) {
    const inner = dotOf[s]?.inner
    for (const size of AVATAR_SIZES) {
      const dots = presenceDots(m.avatar?.[s]?.[size] ?? '')
      if (dots.length !== 1) { fails.push(`(5) Avatar size=${size} status=${s}:應有恰好一個 PresenceDot,實際 ${dots.length}`); continue }
      if (dots[0].inner !== inner) fails.push(`(5) Avatar size=${size} status=${s}:畫的內容不是 PresenceDot 那一份`)
      const want = expectedAvatarDot(size)
      if (dots[0].attrs.width !== String(want) || dots[0].attrs.height !== String(want)) fails.push(`(5) Avatar size=${size} status=${s}:點的直徑應為 ${want}(clamp(8, round(size × 0.28), 28);fill 量不到直徑時照基準 32),實際 ${dots[0].attrs.width}×${dots[0].attrs.height}`)
    }
    const cardDots = presenceDots(m.profileCard?.[s] ?? '')
    const row = cardDots.filter((d) => d.attrs.width === String(PROFILE_CARD_DOT))
    if (row.length !== 1) fails.push(`(5) ProfileCard status=${s}:狀態列應有恰好一個直徑 ${PROFILE_CARD_DOT} 的點(公開零件 PresenceDot md),實際 ${row.length}(全部 ${cardDots.length} 個:${cardDots.map((d) => d.attrs.width).join(' / ')})`)
    else if (row[0].inner !== inner || row[0].status !== s) fails.push(`(5) ProfileCard status=${s}:狀態列的點不是 PresenceDotShape 那一份`)
    const frames = presenceDotFrames(m.profileCard?.[s] ?? '')
    if (frames.length !== 1 || frames[0].style.width !== `${PROFILE_CARD_CELL}px` || frames[0].style.height !== `${PROFILE_CARD_CELL}px`) fails.push(`(5) ProfileCard status=${s}:狀態列的點應放在 ${PROFILE_CARD_CELL}×${PROFILE_CARD_CELL} 的圖示格(公開零件 PresenceDot md),實際 ${frames.length} 個外框${frames[0] ? `(${frames[0].style.width}×${frames[0].style.height})` : ''}`)
  }
  // (8) 公開零件 PresenceDot:外框 = 圖示格、點 = 圖示格 − 2、跟列尺寸
  for (const s of statuses) {
    const inner = dotOf[s]?.inner
    for (const [kase, row] of Object.entries(INLINE_CASES)) {
      const html = m.inline?.[s]?.[kase] ?? ''
      const frames = presenceDotFrames(html)
      const dots = presenceDots(html)
      if (frames.length !== 1 || dots.length !== 1) { fails.push(`(8) PresenceDot ${kase} status=${s}:應有恰好一個外框與一個點,實際外框 ${frames.length}、點 ${dots.length}`); continue }
      const cell = ICON_CELL[row]
      const dot = inlineDot(row)
      if (frames[0].attrs['aria-hidden'] !== 'true') fails.push(`(8) PresenceDot ${kase} status=${s}:外框要 aria-hidden(狀態寫成旁邊的字)`)
      if (frames[0].style.width !== `${cell}px` || frames[0].style.height !== `${cell}px`) fails.push(`(8) PresenceDot ${kase} status=${s}:外框應為圖示格 ${cell}×${cell}(列尺寸 ${row}),實際 ${frames[0].style.width}×${frames[0].style.height}`)
      if (dots[0].attrs.width !== String(dot) || dots[0].attrs.height !== String(dot)) fails.push(`(8) PresenceDot ${kase} status=${s}:點應為圖示格 − 2 = ${dot}(列尺寸 ${row}),實際 ${dots[0].attrs.width}×${dots[0].attrs.height}`)
      if (dots[0].inner !== inner || dots[0].status !== s) fails.push(`(8) PresenceDot ${kase} status=${s}:畫的內容不是 PresenceDotShape 那一份`)
    }
  }
  // (7) 狀態文字:ProfileCard 狀態列與 AccountMenu 觸發鈕名稱用同一組字、同一組 I18nProvider 鍵
  for (const s of statuses) {
    const want = DEFAULT_LABELS[s]
    if (!want) { fails.push(`(7) ${s}:規格表沒有這個狀態的文字`); continue }
    const row = statusRowText(m.profileCard?.[s] ?? '')
    if (row !== want) fails.push(`(7) ProfileCard status=${s}:狀態列的字應為「${want}」,實際 ${row === null ? '(找不到狀態列)' : `「${row}」`}`)
    const name = triggerName(m.accountMenu?.[s] ?? '')
    if (name !== `${TRIGGER_LABEL}，${want}`) fails.push(`(7) AccountMenu status=${s}:觸發鈕名稱應為「${TRIGGER_LABEL}，${want}」,實際 ${name === null ? '(找不到觸發鈕)' : `「${name}」`}`)
    const key = `P:${s}`
    const rowI18n = statusRowText(m.profileCardI18n?.[s] ?? '')
    if (rowI18n !== key) fails.push(`(7) ProfileCard status=${s}:I18nProvider 給 profile-card.${LABEL_KEYS[s]} 後狀態列應換成「${key}」,實際 ${rowI18n === null ? '(找不到)' : `「${rowI18n}」`} —— 沒接上鍵`)
    const nameI18n = triggerName(m.accountMenuI18n?.[s] ?? '')
    if (nameI18n !== `${TRIGGER_LABEL}，${key}`) fails.push(`(7) AccountMenu status=${s}:I18nProvider 給 profile-card.${LABEL_KEYS[s]} 後觸發鈕名稱應換成「${TRIGGER_LABEL}，${key}」,實際 ${nameI18n === null ? '(找不到)' : `「${nameI18n}」`} —— 沒沿用 ProfileCard 的鍵`)
  }
  // (6) 沒有第二份畫法
  for (const [file, text] of Object.entries(sources)) {
    if (file === PRESENCE_FILE) continue
    if (/var\(--status-(?:online|busy|away|offline)\)/.test(text)) fails.push(`(6) ${file} 自己讀 var(--status-*) —— 狀態點只准 ${PRESENCE_FILE} 畫(Avatar 用 PresenceDotShape,字前面那一格用公開零件 PresenceDot)`)
  }
  for (const [name, want] of Object.entries(INITIALS)) {
    const got = m.initials?.[name]?.match(/>([^<]+)<\/span>/)?.[1]
    if (got !== want) fails.push(`(9) Avatar「${name}」的首字 ${JSON.stringify(got)}(應「${want}」)`)
  }
  HOVER_NAMES.forEach(([alt, count, want], i) => {
    const got = m.hoverNames?.[i]?.match(/^<div[^>]* aria-label="([^"]*)"/)?.[1]
    if (got !== want) fails.push(`(10) 滑過出名片的頭像 alt=${JSON.stringify(alt)} 未讀 ${count}:讀屏名稱 ${JSON.stringify(got)}(應「${want}」)`)
  })
  return fails
}

/** DS 原始碼(.ts / .tsx,不含範例與 stories-helpers)。 */
export function dsSources(root = DS_SRC) {
  const out = {}
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name)
      if (statSync(p).isDirectory()) { if (name !== 'stories-helpers' && name !== 'node_modules') walk(p); continue }
      if (!/\.(tsx?|css)$/.test(name) || /\.stories\.tsx$/.test(name) || /\.css$/.test(name)) continue
      out[relative(ROOT, p)] = readFileSync(p, 'utf8')
    }
  }
  walk(root)
  return out
}

// ── 對照組用的「改前」畫法(0.1.0-beta.168 之前:四種都是一個實心圓、Avatar 用 span)──────────────────────────
const legacyDot = (s, color) => `<svg viewBox="0 0 13 13" width="13" height="13" aria-hidden="true" data-presence-status="${s}"><circle cx="6.5" cy="6.5" r="6.5" style="fill:${color}"></circle></svg>`
const swapDot = (m, s, html) => ({ ...m, dot: { ...m.dot, [s]: html } })

const measured = await measure()
const css = readFileSync(SEMANTIC_CSS, 'utf8')
const sources = dsSources()

test('現行原始碼:五種形狀、不只靠顏色、離線空心、顏色接 token、Avatar / ProfileCard 同一份', () => {
  const fails = judge(measured, { css, sources })
  assert.deepEqual(fails, [], fails.join('\n'))
})

test('儀器有眼睛:量到五種狀態、Avatar 每個尺寸與 ProfileCard 都量到點', () => {
  assert.deepEqual(measured.statuses, ['online', 'busy', 'do-not-disturb', 'away', 'offline'])
  for (const s of measured.statuses) {
    assert.equal(presenceDots(measured.dot[s]).length, 1)
    for (const size of AVATAR_SIZES) assert.equal(presenceDots(measured.avatar[s][size]).length, 1, `Avatar ${size} ${s}`)
    assert.ok(presenceDots(measured.profileCard[s]).length >= 2, `ProfileCard ${s}:頭像 + 狀態列兩個點`)
    assert.equal(presenceDotFrames(measured.profileCard[s]).length, 1, `ProfileCard ${s}:狀態列有公開零件的外框`)
    for (const kase of Object.keys(INLINE_CASES)) assert.equal(presenceDotFrames(measured.inline[s][kase]).length, 1, `PresenceDot ${kase} ${s}:量到外框`)
    assert.notEqual(statusRowText(measured.profileCard[s]), null, `ProfileCard ${s}:找得到狀態列的字`)
    assert.notEqual(triggerName(measured.accountMenu[s]), null, `AccountMenu ${s}:找得到觸發鈕名稱`)
  }
  assert.deepEqual(statusHues(css), { online: 'green', busy: 'deep-orange', away: 'yellow', offline: 'neutral' })
})

test('對照組:改前的畫法(只差顏色的實心圓;Avatar 用 span)必紅', () => {
  const colors = { online: 'var(--status-online)', busy: 'var(--status-busy)', 'do-not-disturb': 'var(--status-busy)', away: 'var(--status-away)', offline: 'var(--status-offline)' }
  let legacy = measured
  for (const s of measured.statuses) legacy = swapDot(legacy, s, legacyDot(s, colors[s]))
  const fails = judge(legacy, { css, sources })
  assert.ok(fails.some((f) => f.startsWith('(2) online 與 busy')), `應指名 online / busy 只靠顏色:\n${fails.join('\n')}`)
  assert.ok(fails.some((f) => f.startsWith('(3) offline')), '應指名離線不是空心')
  const spanAvatar = { ...measured, avatar: Object.fromEntries(measured.statuses.map((s) => [s, Object.fromEntries(AVATAR_SIZES.map((size) => [size, `<div class="relative inline-flex"><div></div><span class="absolute block rounded-full" style="width:9px;height:9px;background-color:${colors[s]}" aria-hidden="true"></span></div>`]))])) }
  assert.ok(judge(spanAvatar, { css, sources }).some((f) => f.startsWith('(5) Avatar')), 'Avatar 沒畫 PresenceDot 應紅')
})

test('對照組:各弄壞一處,只指名那一處', () => {
  const noBar = swapDot(measured, 'do-not-disturb', measured.dot.busy.replace('data-presence-status="busy"', 'data-presence-status="do-not-disturb"'))
  assert.ok(judge(noBar, { css, sources }).some((f) => f.includes('busy 與 do-not-disturb')), '請勿打擾拿掉橫槓應紅')
  const filledOffline = swapDot(measured, 'offline', measured.dot.offline.replace(/(<circle[^>]*?)fill="none"/, '$1fill="var(--status-offline)"'))
  assert.ok(judge(filledOffline, { css, sources }).some((f) => f.startsWith('(3) offline')), '離線填色應紅')
  const whiteClock = swapDot(measured, 'away', measured.dot.away.replace('stroke:var(--on-emphasis-dark)', 'stroke:var(--on-emphasis)'))
  assert.ok(judge(whiteClock, { css, sources }).some((f) => f.startsWith('(4) away:記號')), '時鐘改白色應紅')
  const blueOnline = css.replace(/--status-online:\s*var\(--color-green-6\)/, '--status-online: var(--color-blue-6)')
  assert.notEqual(blueOnline, css, '對照組前提:semantic.css 找得到 --status-online 那一行')
  assert.ok(judge(measured, { css: blueOnline, sources }).some((f) => f.startsWith('(4) online:PRESENCE_SOLID_HUE 色相')), 'status token 換色相應紅')
  const bigger = { ...measured, avatar: { ...measured.avatar, online: { ...measured.avatar.online, 32: measured.avatar.online[32].replace(/width="9" height="9"/, 'width="10" height="10"') } } }
  assert.notEqual(bigger.avatar.online[32], measured.avatar.online[32], '對照組前提:32px 頭像的點是 9×9')
  assert.ok(judge(bigger, { css, sources }).some((f) => f.startsWith('(5) Avatar size=32 status=online:點的直徑')), 'Avatar 點改大小應紅')
  const second = { ...sources, 'packages/design-system/src/components/ProfileCard/profile-card.tsx': `${sources['packages/design-system/src/components/ProfileCard/profile-card.tsx']}\nconst X = { online: 'var(--status-online)' }` }
  assert.ok(judge(measured, { css, sources: second }).some((f) => f.startsWith('(6) packages/design-system/src/components/ProfileCard/profile-card.tsx')), '原始碼多一份畫法應紅')
  const dndUnwired = { ...measured, profileCardI18n: { ...measured.profileCardI18n, 'do-not-disturb': measured.profileCard['do-not-disturb'] }, accountMenuI18n: { ...measured.accountMenuI18n, 'do-not-disturb': measured.accountMenu['do-not-disturb'] } }
  const unwired = judge(dndUnwired, { css, sources })
  assert.ok(unwired.some((f) => f.startsWith('(7) ProfileCard status=do-not-disturb:I18nProvider')) && unwired.some((f) => f.startsWith('(7) AccountMenu status=do-not-disturb:I18nProvider')), `請勿打擾沒接上 I18nProvider 鍵應紅:\n${unwired.join('\n')}`)
  const menuMissing = { ...measured, accountMenu: { ...measured.accountMenu, 'do-not-disturb': measured.accountMenu['do-not-disturb'].replace(`${TRIGGER_LABEL}，請勿打擾`, TRIGGER_LABEL) } }
  assert.notEqual(menuMissing.accountMenu['do-not-disturb'], measured.accountMenu['do-not-disturb'], '對照組前提:觸發鈕名稱含「帳號與設定，請勿打擾」')
  assert.ok(judge(menuMissing, { css, sources }).some((f) => f.startsWith('(7) AccountMenu status=do-not-disturb:觸發鈕名稱')), '觸發鈕名稱漏了狀態應紅')
  const half = { ...measured, initials: { ...measured.initials, '🐼 小圓': measured.initials['🐼 小圓'].replace('>🐼<', '>\ud83d<') } }
  assert.deepEqual(judge(half, { css, sources }).map((f) => f.slice(0, 3)), ['(9)'], '首字切成半個應紅,而且只紅這一條')
  const nameless = { ...measured, hoverNames: measured.hoverNames.map((html, i) => (HOVER_NAMES[i][0] === '' ? html.replace('查看個人資訊', '') : html)) }
  assert.deepEqual(judge(nameless, { css, sources }).map((f) => f.slice(0, 4)), ['(10)', '(10)'], '空字串的頭像沒有名稱應紅,而且只紅這一條')
  // BL-426:名片仍 10(改前)/ 大選單仍 14(沒照圖示格 − 2)/ 公開零件沒跟 RowSizeProvider / fill 仍固定 10
  const card10 = { ...measured, profileCard: { ...measured.profileCard, online: measured.profileCard.online.replace(/(<svg\b[^>]*?)width="14" height="14"/, '$1width="10" height="10"') } }
  assert.notEqual(card10.profileCard.online, measured.profileCard.online, '對照組前提:名片狀態列的點是 14×14')
  assert.ok(judge(card10, { css, sources }).some((f) => f.startsWith('(5) ProfileCard status=online:狀態列應有恰好一個直徑 14')), '名片狀態列仍是 10 應紅')
  const lg14 = { ...measured, inline: { ...measured.inline, busy: { ...measured.inline.busy, lg: measured.inline.busy.lg.replace(/(<svg\b[^>]*?)width="18" height="18"/, '$1width="14" height="14"') } } }
  assert.notEqual(lg14.inline.busy.lg, measured.inline.busy.lg, '對照組前提:大選單的點是 18×18')
  assert.ok(judge(lg14, { css, sources }).some((f) => f.startsWith('(8) PresenceDot lg status=busy:點應為圖示格 − 2 = 18')), '大選單的點仍是 14 應紅')
  const noCtx = { ...measured, inline: { ...measured.inline, away: { ...measured.inline.away, 'ctx-lg': measured.inline.away.none } } }
  assert.ok(judge(noCtx, { css, sources }).some((f) => f.startsWith('(8) PresenceDot ctx-lg status=away:外框應為圖示格 20')), '公開零件沒跟 RowSizeProvider 應紅')
  const fill10 = { ...measured, avatar: { ...measured.avatar, offline: { ...measured.avatar.offline, fill: measured.avatar.offline.fill.replace(/width="9" height="9"/, 'width="10" height="10"') } } }
  assert.notEqual(fill10.avatar.offline.fill, measured.avatar.offline.fill, '對照組前提:fill 頭像的點在靜態渲染下是 9×9')
  assert.ok(judge(fill10, { css, sources }).some((f) => f.startsWith('(5) Avatar size=fill status=offline:點的直徑')), 'fill 仍固定 10 應紅')
  for (const [label, m2, opts] of [['noBar', noBar, { css, sources }], ['filledOffline', filledOffline, { css, sources }]]) {
    const extra = judge(m2, opts).filter((f) => !f.startsWith('(2)') && !f.startsWith('(3)') && !f.startsWith('(5)') && !f.startsWith('(8)'))
    assert.deepEqual(extra, [], `${label} 只該指名形狀那一條:\n${extra.join('\n')}`)
  }
})
