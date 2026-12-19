#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#Status 形狀(五態) 「五種狀態各有一個形狀、顏色不變」 sha:67b2e2918dc5
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#Status 形狀(五態) 「畫法只有一份:`avatar-presence.tsx` 的 `PresenceDot`(`@internal`,Avatar 右下角與 ProfileCard 狀態列共用」 sha:67b2e2918dc5
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#Status 形狀(五態) 「取 `CAT_SOLID_TOKENS[色相].text`,色相 = 該 status token 指到的類別色 step-6」 sha:67b2e2918dc5
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#Status 形狀(五態) 「**離線的圈中間不填色**」 sha:67b2e2918dc5
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#Status 形狀(五態) 「**請勿打擾不另開 token**:用的就是忙碌的顏色,兩者靠橫槓分辨」 sha:67b2e2918dc5
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#Status dot 尺寸與比例 「`dotSize = clamp(8, round(avatarSize × 0.28), 16)`」 sha:7f28ea3b1e40
 * @implements packages/design-system/src/components/ProfileCard/profile-card.spec.md#Status 區 「**狀態點與 Avatar 右下角的點是同一份畫法**」 sha:642898d0cbf0
 * @implements packages/design-system/src/components/ProfileCard/profile-card.spec.md#Status 區 「直徑 10px(大小不隨形狀改)」 sha:642898d0cbf0
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#Overlay:Status dot + Count badge(可並存,不同角) 「`avatar-presence.tsx` `PresenceDot`,`@internal`;非 Badge」 sha:e6a66bf87eeb
 * @implements packages/design-system/src/components/Avatar/avatar.spec.md#A11y 預設 「status dot(`PresenceDot` 的 SVG)`aria-hidden`」 sha:4ba3b3b02761
 * @implements packages/design-system/src/components/ProfileCard/profile-card.spec.md#Status 區 「狀態點顏色走 `--status-*` presence token(2026-04-20):`online` / `busy` / `do-not-disturb` / `away` / `offline`——跟 Avatar status 同源、獨立於 success/warning/error(presence 不是 validation state)」 sha:642898d0cbf0
 * @implements packages/design-system/src/components/ProfileCard/profile-card.spec.md#文案(DS 預設 = 中文,全部可覆寫) 「線上 / 忙碌 / 請勿打擾 / 離開 / 離線」 sha:33074ea00616
 * @implements packages/design-system/src/components/ProfileCard/profile-card.spec.md#文案(DS 預設 = 中文,全部可覆寫) 「`profile-card.statusOnline` / `.statusBusy` / `.statusDoNotDisturb` / `.statusAway` / `.statusOffline`」 sha:33074ea00616
 * @implements packages/design-system/src/components/ProfileCard/profile-card.spec.md#禁止事項 「❌ Status section 的狀態點不要自訂色或自畫——走 `PresenceDot`(`--status-online/busy/away/offline` presence token,請勿打擾沿用 busy),與 Avatar status 同一份畫法,改色或另畫會跨元件漂移」 sha:cee921218f7b
 * @implements packages/design-system/src/components/AccountMenu/account-menu.spec.md#A11y 預設 「狀態五組字沿用 ProfileCard 的 I18nProvider 鍵(`profile-card.statusOnline` / `.statusBusy` / `.statusDoNotDisturb` / `.statusAway` / `.statusOffline`,換語言時兩處一起換)」 sha:cdca8903e3e3
 * @implements packages/design-system/src/components/AccountMenu/account-menu.spec.md#A11y 預設 「兩段之間的接字 = `account-menu.triggerWithStatus(label, status)`」 sha:cdca8903e3e3
 * @gate-contract
 *   保證: 在線狀態點(`packages/design-system/src/components/Avatar/avatar-presence.tsx` PresenceDot,BL-425)
 *         (1) 五種狀態(PRESENCE_STATUSES)各畫成一個 `<svg data-presence-status aria-hidden viewBox="0 0 13 13">`;
 *         (2) 拿掉顏色只看形狀(元素種類、幾何、填色或描邊「有沒有」),五種兩兩不同 —— 狀態不只靠顏色分辨;
 *         (3) 離線沒有任何填色的元素(空心,露出後面的底);
 *         (4) 實心四種的底 = PRESENCE_SOLID_HUE 的 `--status-*`(請勿打擾 = 忙碌的顏色),上面的記號色 = CAT_SOLID_TOKENS[色相].text,
 *             色相 = tokens/color/semantic.css 裡那個 status token 指到的 `--color-<色相>-6`;離線的圈與叉 = `--status-offline`;
 *         (5) Avatar(24 / 32 / 40 / 48 / 64 / 96 / fill)與 ProfileCard 狀態列畫的是同一份(內容逐字等於 PresenceDot),
 *             點的直徑 = 現行算法(Avatar clamp(8, round(size × 0.28), 16)、fill 10;ProfileCard 狀態列 10);
 *         (6) DS 原始碼(不含範例)裡讀 `var(--status-*)` 畫點的只有 avatar-presence.tsx(沒有第二份畫法)。
 *         (7) 狀態文字:ProfileCard 狀態列的字 = 規格表那組(線上 / 忙碌 / 請勿打擾 / 離開 / 離線),AccountMenu 觸發鈕名稱 = 「帳號與設定,<那組字>」;
 *             I18nProvider 給 `profile-card.status*` 之後兩處一起換(AccountMenu 沿用 ProfileCard 的鍵,不另開)。
 *   紅: 對照組 —— 改前的畫法(五種都是一個實心圓、只差顏色;Avatar 是 `<span class="rounded-full">` 不是 PresenceDot)必須被 (2)(3)(5) 指名;
 *       請勿打擾拿掉橫槓 / 離線填色 / 時鐘改白色 / semantic.css 把 online 改指 blue-6 / Avatar 點改大小 / 原始碼多一份畫法 /
 *       請勿打擾沒接上 I18nProvider 鍵 / AccountMenu 觸發鈕名稱漏了狀態 → 各自被指名;
 *       現行原始碼任一條不成立 → 該題失敗、exit 1。
 *   綠: node --test 全過。純靜態(esbuild + react-dom/server 渲染),不開瀏覽器、不讀時間;重跑結果逐字相同。
 *   不涵蓋: 瀏覽器實際畫出來的像素(反鋸齒、深色模式的實際色值)—— 交件的預覽讀回量;顏色值本身由 token 與 categorical-color-invariants I4 守。
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { foreignModulesInMetafile, repoScratchDir } from '../lib/repo-scratch.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const ESBUILD = join(ROOT, 'node_modules', '.bin', 'esbuild')
const SEMANTIC_CSS = join(ROOT, 'packages/design-system/src/tokens/color/semantic.css')
const DS_SRC = join(ROOT, 'packages/design-system/src')
const PRESENCE_FILE = 'packages/design-system/src/components/Avatar/avatar-presence.tsx'

/** Avatar 的尺寸(fill = 'fill')→ 點的直徑:avatar.spec.md「Status dot 尺寸與比例」(fill 模式 10,avatar.tsx dotSize) */
export const AVATAR_SIZES = [24, 32, 40, 48, 64, 96, 'fill']
export const expectedAvatarDot = (size) => (size === 'fill' ? 10 : Math.max(8, Math.min(16, Math.round(size * 0.28))))
export const PROFILE_CARD_DOT = 10
/** 狀態文字(DS 預設)與 I18nProvider 鍵:avatar.spec.md「Status 形狀(五態)」表的「文字」欄;AccountMenu 觸發鈕名稱 = 「帳號與設定」+「,」+ 這組字(account-menu.spec.md「A11y 預設」) */
export const DEFAULT_LABELS = { online: '線上', busy: '忙碌', 'do-not-disturb': '請勿打擾', away: '離開', offline: '離線' }
export const LABEL_KEYS = { online: 'statusOnline', busy: 'statusBusy', 'do-not-disturb': 'statusDoNotDisturb', away: 'statusAway', offline: 'statusOffline' }
export const TRIGGER_LABEL = '帳號與設定'

const PROBE = `
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { PresenceDot, PRESENCE_STATUSES, PRESENCE_SOLID_HUE } from '@/design-system/components/Avatar/avatar-presence'
import { Avatar } from '@/design-system/components/Avatar/avatar'
import { ProfileCard } from '@/design-system/components/ProfileCard/profile-card'
import { CAT_SOLID_TOKENS } from '@/design-system/tokens/categorical-color'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { AccountMenu } from '@/design-system/components/AccountMenu/account-menu'
import { I18nProvider } from '@/design-system/lib/i18n/i18n-context'
const I18N = ${JSON.stringify({ 'profile-card': Object.fromEntries(Object.entries(LABEL_KEYS).map(([status, key]) => [key, `P:${status}`])) })}
const SIZES = ${JSON.stringify(AVATAR_SIZES)}
const out = { statuses: [...PRESENCE_STATUSES], solid: PRESENCE_SOLID_HUE, catSolid: CAT_SOLID_TOKENS, dot: {}, avatar: {}, profileCard: {}, accountMenu: {}, profileCardI18n: {}, accountMenuI18n: {} }
for (const s of PRESENCE_STATUSES) {
  out.dot[s] = renderToStaticMarkup(<PresenceDot status={s} size={13} />)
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
process.stdout.write(JSON.stringify(out))
`

/** 打包並執行探針(放 repo 的 tmp/,前提檢查同 link-input-url-display-invariant:打包進去的 node_modules 都要是 repo 那一份)。 */
export function measure() {
  if (!existsSync(ESBUILD)) throw new Error(`找不到 esbuild:${ESBUILD}(先 npm install)`)
  const dir = repoScratchDir('presence-dot-')
  try {
    const src = join(dir, 'probe.tsx')
    const bundle = join(dir, 'probe.cjs')
    const meta = join(dir, 'meta.json')
    writeFileSync(src, PROBE)
    const env = { ...process.env, NODE_PATH: join(ROOT, 'node_modules'), NODE_ENV: 'development' }
    const built = spawnSync(ESBUILD, [src, '--bundle', '--platform=node', '--format=cjs', '--jsx=automatic', `--tsconfig=${join(ROOT, 'tsconfig.app.json')}`, '--loader:.css=empty', '--log-level=error', '--define:process.env.NODE_ENV="development"', `--metafile=${meta}`, `--outfile=${bundle}`], { cwd: ROOT, encoding: 'utf8', env })
    if (built.status !== 0) throw new Error(`esbuild 打包失敗:\n${built.stderr}`)
    const foreign = foreignModulesInMetafile(meta, { cwd: ROOT })
    if (foreign.length) throw new Error(`前提不成立(儀器失效):探針打包進 repo 以外的 node_modules 檔 ${foreign.length} 個(例 ${foreign.slice(0, 3).join('、')})`)
    const run = spawnSync(process.execPath, [bundle], { cwd: ROOT, encoding: 'utf8', env, maxBuffer: 32 * 1024 * 1024 })
    if (run.status !== 0) throw new Error(`探針執行失敗:\n${run.stderr}`)
    const json = run.stdout.trim()
    if (!json) throw new Error('探針沒有輸出(儀器失效)')
    return JSON.parse(json)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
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

/** ProfileCard 狀態列那個點後面緊接的字(點 → </svg> → <span>字</span>);找不到 = null。 */
export function statusRowText(html) {
  const m = html.match(new RegExp(`<svg\\b[^>]*width="${PROFILE_CARD_DOT}"[^>]*data-presence-status[^>]*>[\\s\\S]*?</svg>\\s*<span[^>]*>([^<]*)</span>`)) ?? html.match(new RegExp(`<svg\\b[^>]*data-presence-status[^>]*width="${PROFILE_CARD_DOT}"[^>]*>[\\s\\S]*?</svg>\\s*<span[^>]*>([^<]*)</span>`))
  return m ? m[1] : null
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
      if (dots[0].attrs.width !== String(want) || dots[0].attrs.height !== String(want)) fails.push(`(5) Avatar size=${size} status=${s}:點的直徑應為 ${want}(clamp(8, round(size × 0.28), 16);fill 10),實際 ${dots[0].attrs.width}×${dots[0].attrs.height}`)
    }
    const cardDots = presenceDots(m.profileCard?.[s] ?? '')
    const row = cardDots.filter((d) => d.attrs.width === String(PROFILE_CARD_DOT))
    if (row.length !== 1) fails.push(`(5) ProfileCard status=${s}:狀態列應有恰好一個直徑 ${PROFILE_CARD_DOT} 的 PresenceDot,實際 ${row.length}(全部 ${cardDots.length} 個)`)
    else if (row[0].inner !== inner || row[0].status !== s) fails.push(`(5) ProfileCard status=${s}:狀態列的點不是 PresenceDot 那一份`)
  }
  // (7) 狀態文字:ProfileCard 狀態列與 AccountMenu 觸發鈕名稱用同一組字、同一組 I18nProvider 鍵
  for (const s of statuses) {
    const want = DEFAULT_LABELS[s]
    if (!want) { fails.push(`(7) ${s}:規格表沒有這個狀態的文字`); continue }
    const row = statusRowText(m.profileCard?.[s] ?? '')
    if (row !== want) fails.push(`(7) ProfileCard status=${s}:狀態列的字應為「${want}」,實際 ${row === null ? '(找不到狀態列)' : `「${row}」`}`)
    const name = triggerName(m.accountMenu?.[s] ?? '')
    if (name !== `${TRIGGER_LABEL},${want}`) fails.push(`(7) AccountMenu status=${s}:觸發鈕名稱應為「${TRIGGER_LABEL},${want}」,實際 ${name === null ? '(找不到觸發鈕)' : `「${name}」`}`)
    const key = `P:${s}`
    const rowI18n = statusRowText(m.profileCardI18n?.[s] ?? '')
    if (rowI18n !== key) fails.push(`(7) ProfileCard status=${s}:I18nProvider 給 profile-card.${LABEL_KEYS[s]} 後狀態列應換成「${key}」,實際 ${rowI18n === null ? '(找不到)' : `「${rowI18n}」`} —— 沒接上鍵`)
    const nameI18n = triggerName(m.accountMenuI18n?.[s] ?? '')
    if (nameI18n !== `${TRIGGER_LABEL},${key}`) fails.push(`(7) AccountMenu status=${s}:I18nProvider 給 profile-card.${LABEL_KEYS[s]} 後觸發鈕名稱應換成「${TRIGGER_LABEL},${key}」,實際 ${nameI18n === null ? '(找不到)' : `「${nameI18n}」`} —— 沒沿用 ProfileCard 的鍵`)
  }
  // (6) 沒有第二份畫法
  for (const [file, text] of Object.entries(sources)) {
    if (file === PRESENCE_FILE) continue
    if (/var\(--status-(?:online|busy|away|offline)\)/.test(text)) fails.push(`(6) ${file} 自己讀 var(--status-*) —— 狀態點只准 ${PRESENCE_FILE} 畫(ProfileCard / Avatar 消費 PresenceDot)`)
  }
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

const measured = measure()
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
  const menuMissing = { ...measured, accountMenu: { ...measured.accountMenu, 'do-not-disturb': measured.accountMenu['do-not-disturb'].replace(`${TRIGGER_LABEL},請勿打擾`, TRIGGER_LABEL) } }
  assert.notEqual(menuMissing.accountMenu['do-not-disturb'], measured.accountMenu['do-not-disturb'], '對照組前提:觸發鈕名稱含「帳號與設定,請勿打擾」')
  assert.ok(judge(menuMissing, { css, sources }).some((f) => f.startsWith('(7) AccountMenu status=do-not-disturb:觸發鈕名稱')), '觸發鈕名稱漏了狀態應紅')
  for (const [label, m2, opts] of [['noBar', noBar, { css, sources }], ['filledOffline', filledOffline, { css, sources }]]) {
    const extra = judge(m2, opts).filter((f) => !f.startsWith('(2)') && !f.startsWith('(3)') && !f.startsWith('(5)'))
    assert.deepEqual(extra, [], `${label} 只該指名形狀那一條:\n${extra.join('\n')}`)
  }
})
