#!/usr/bin/env node
/**
 * @implements packages/design-system/src/tokens/token-system.spec.md#三條規則 「**同一個值只有一個住處。**」
 * @implements packages/design-system/src/tokens/token-system.spec.md#三條規則 「程式需要數字版本時可以多一份對照常數;同一個檔裡結構上拆不掉的兩份 CSS 宣告也算一種」
 * @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#規則 5:橫排 Input Gap(固定不隨 density) 「裡面直接放輸入元件或 `Field` 都可以」
 * @gate-contract
 *   保證: 有 JS 雙生的 CSS token,兩邊的值逐對相等 —— `--stack-gap` ↔ `STACK_GAP_PX`(tokens/uiSize/stack-gap.ts)、
 *         `--avatar-stack-overlap` ↔ `AVATAR_STACK_OVERLAP_PX`(components/Avatar/avatar.tsx)、
 *         `--tree-indent-{sm,md,lg}` ↔ `INDENT_STEP`(components/TreeView/tree-view.tsx)、
 *         `--tag-height-{sm,md,lg}` ↔ `TAG_HEIGHT_PX`(components/Tag/tag.tsx)—— 後兩組 2026-11-11 加(token 分類落地計畫檢查 8)、
 *         `--chrome-header-avatar-size` ↔ `CHROME_HEADER_AVATAR_PX`(patterns/header-canonical/chrome-header-avatar.ts,2026-11-15);
 *         另有同檔 CSS 對 CSS 一組(`--color-white` / `--color-black` 在 tokens/color/primitives.css 的兩份,2026-11-15);
 *         與選擇器宣告對程式常數一組(styles/base.css `.lucide[stroke-width='2'] { stroke-width }` ↔ tokens/uiSize/icon-size.ts
 *         `MAIN_ICON_STROKE_WIDTH`:主圖示線粗,下拉箭頭線粗照它算;2026-12-06 BL-270 規格核對 M1);
 *         與「由 token 推出來的程式表」一組(2026-12-10 清單列一包):大頭像六格表 `AVATAR_SIZE.block` / `.blockReading`
 *        (patterns/element-anatomy/item-anatomy.tsx)= 從字級、行高、名字↔說明間距與標準密度欄位高 token 重算的結果
 *        (item-anatomy.spec.md「Avatar 尺寸選擇」:① 不超過兩行字行高總和 ② 上下兩列頭像距離 > 12,兩條都符合的最大 4 的倍數)。
 *         與「從規格句子讀出來的名單」一組(2026-12-22):出貨檢查認得的 DS 輸入元件(utility-registry.json 的
 *         field_control_elements 裡大寫開頭、`Field` 以外的名字)= field-controls.spec.md 開頭「Family 4」那一句列的元件,一個不多一個不少。
 *   紅: 任一對值不相等 → 印出那一對、兩邊的值與檔案,exit 1;CSS 端**每一個**宣告(預設值與密度段的重設)都要等於程式常數,
 *       任一處不等就紅;任一邊讀不到(檔案不在、宣告被改名、分類表查不到住處)也是紅(儀器失效不當通過)。
 *   綠: 每一對兩邊都讀得到且相等。純靜態讀檔,結果不隨時間 / 機器變。
 *
 * 為什麼要有這支:遮罩幾何與 outline 內距在 JS 裡要用數字算,CSS 變數進不去那些運算,所以同一個值有 CSS / JS 兩份。
 * 兩份 = 會漂;這支閘是讓「只改一邊」當場紅的唯一機制(M17 SSOT 必可傳播;M37「兩份平行實作」)。
 * `--selftest`:對注入不相等 / 缺宣告 / 密度段不等 / 查不到住處的輸入跑同一套判定,必須紅;對現行檔必須綠。
 *
 * CSS 住處從分類表讀(2026-11-11 審查補):原本四組全寫死 `tokens/uiSize/uiSize.css`,而分類表裡標籤高與頭像重疊量的
 * `target` 已指向別的檔 —— 第 2、3 批搬家時這支必以 INSTRUMENT-FAIL 紅、要另改一處。現在住處 = 分類表
 * `tokens/token-registry.json` 該名字最長吻合那一列的 `home`(查法用 lib/token-registry-lookup 的 lookup —— token-creation-invariant 同一份,
 * 與 `ds-canonical/hooks/lib/_tab_lg_chrome_header_equal.sh` 同一個來源),搬家只改分類表一列。
 * (2026-11-11 第 2、3 批 —— 標籤高 → components/Tag/tag.css、頭像重疊量 → components/Avatar/avatar.css —— 搬完,
 * 只改了分類表兩列,這支一行沒動。)
 * 只比第一個宣告(`:root`)也是同一次補的:當時 `--tree-indent-*` 在 `:root` 與「鎖回標準密度」段各宣告一次,
 * 程式常數不分密度,所以每一個宣告都必須等於它(2026-11-15 鎖回段那份同值重寫已刪,稽核 P18;「每一個都比」的規則照留)。
 *
 * 2026-11-15 加兩種(稽核 P03 / P21):
 *   - `--chrome-header-avatar-size` ↔ `CHROME_HEADER_AVATAR_PX`(patterns/header-canonical/chrome-header-avatar.ts):
 *     標頭裡 24px 頭像的 JS 尺寸(AccountMenu、範例)與收合標頭公式讀的 CSS 值,原本只靠註解維持相等。
 *   - CSS 對 CSS(`cssTwins`):同一個值在同一個檔寫兩份、程式結構上又拆不掉的(`--color-white` / `--color-black`:
 *     `:root` 一份給 var() 讀者,`@theme inline` 一份給 Tailwind 的 bg-white / text-black —— inline 會把值直接寫進 class,
 *     改成 var() 或不加 inline 都會改變 class 的解析方式),兩份字串必須一字不差。
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { lookup, DS_ROOT, REGISTRY_PATH } from '../lib/token-registry-lookup.mjs'
import { isDirectRun } from '../lib/direct-run.mjs'
import { maskComments } from '../lib/source-comments.mjs'

// 用 fileURLToPath,不用 URL.pathname:repo 路徑含中文,pathname 是百分號編碼,直接拿去 resolve 會指到不存在的目錄
//(第一版就這樣寫,閘以「讀不到 = 儀器失效」紅掉,沒有被讀成通過 —— M37 第八個形狀的反面證據)。
const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)))

/**
 * 雙生對照表(SSOT):新增雙生 token 時在這裡登記一列。
 * 單值:`cssVar` ↔ `tsConst`(`export const NAME = 2`);
 * 一組級距(2026-11-11,token 分類落地計畫檢查 8):`cssVars: { 級距: '--名字' }` ↔ `tsConst` 是 `{ 級距: 數字 }` 的物件常數。
 * CSS 端 rem 一律以 16px 換算(全 DS 的 rem 基準)。CSS 住處不寫在這裡 —— 由 withCssHomes() 從分類表的 home 補上(見檔頭)。
 */
export const TWIN_PAIRS = [
  { cssVar: '--stack-gap', ts: 'packages/design-system/src/tokens/uiSize/stack-gap.ts', tsConst: 'STACK_GAP_PX' },
  { cssVar: '--avatar-stack-overlap', ts: 'packages/design-system/src/components/Avatar/avatar.tsx', tsConst: 'AVATAR_STACK_OVERLAP_PX' },
  // 樹狀縮排:CSS 給表格巢狀列,程式常數給 TreeView 的縮排與拖放命中計算(tree-view.tsx 註解:「必須同步維護」,之前沒有任何檢查鎖住)
  { cssVars: { sm: '--tree-indent-sm', md: '--tree-indent-md', lg: '--tree-indent-lg' }, ts: 'packages/design-system/src/components/TreeView/tree-view.tsx', tsConst: 'INDENT_STEP' },
  // 標籤盒高:原本只有瀏覽器閘 tag-field-vertical-inset I7 拿寫死的 20/24 量畫面,CSS 與程式常數兩邊沒有靜態鎖
  { cssVars: { sm: '--tag-height-sm', md: '--tag-height-md', lg: '--tag-height-lg' }, ts: 'packages/design-system/src/components/Tag/tag.tsx', tsConst: 'TAG_HEIGHT_PX' },
  // 標頭頭像(2026-11-15,稽核 P03):收合標頭的左內距公式讀 CSS 值,AccountMenu / 範例畫 24px 頭像讀程式常數
  { cssVar: '--chrome-header-avatar-size', ts: 'packages/design-system/src/patterns/header-canonical/chrome-header-avatar.ts', tsConst: 'CHROME_HEADER_AVATAR_PX' },
]

/**
 * CSS 對 CSS 雙生(2026-11-15,稽核 P21):同一個檔裡同一個名字的每一個宣告(去掉註解後)字串必須一字不差,
 * 而且至少 `min` 份 —— 少於這個數 = 寫法改了(例:改成不加 inline 的 @theme 只剩一份),這一組的登記要跟著重看,先紅。
 */
export const CSS_TWINS = [
  { css: 'packages/design-system/src/tokens/color/primitives.css', cssVar: '--color-white', min: 2 },
  { css: 'packages/design-system/src/tokens/color/primitives.css', cssVar: '--color-black', min: 2 },
]

/**
 * 選擇器宣告 ↔ 程式常數(2026-12-06,BL-270 規格核對 M1):值寫在某個選擇器的一條宣告裡(不是 CSS 自訂屬性),程式又要拿同一個數算東西。
 * `.lucide[stroke-width='2'] { stroke-width: 1.75 }` 是全 DS 主圖示的線粗;Pill 家族下拉箭頭的線粗由 `MAIN_ICON_STROKE_WIDTH` 推
 *(跟旁邊主圖示同粗,user 2026-12-06「箭頭跟旁邊主圖示同粗就沒問題」)—— 只改一邊,箭頭就靜默跟主圖示不同粗(BL-270 的根因)。
 * CSS 端讀**每一個**同選擇器區塊(去掉註解、選擇器逐字比對)裡的那條宣告,至少一份、每份都要等於常數;常數收 `[export] const NAME = 數字`。
 */
export const RULE_TWINS = [
  { css: 'packages/design-system/src/styles/base.css', selector: ".lucide[stroke-width='2']", prop: 'stroke-width', ts: 'packages/design-system/src/tokens/uiSize/icon-size.ts', tsConst: 'MAIN_ICON_STROKE_WIDTH' },
]
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** 讀 CSS 裡每一個 `<selector> { … <prop>: <數字>; … }` 區塊的數字(去掉註解),照出現順序。 */
export function readCssRuleNumbers(text, selector, prop) {
  const src = maskComments(text, { kind: 'css' })
  const out = []
  for (const m of src.matchAll(new RegExp(`(?:^|[}\\s,;])${escapeRe(selector)}\\s*\\{([^}]*)\\}`, 'g'))) {
    const d = m[1].match(new RegExp(`(?<![\\w-])${escapeRe(prop)}\\s*:\\s*(-?\\d+(?:\\.\\d+)?)\\s*(?:;|$)`))
    if (d) out.push(Number(d[1]))
  }
  return out
}
/** 讀 TS 裡 `[export] const NAME[: number] = <數字>`(本檔內部常數也收);讀不到回 null。 */
export function readTsConstNumber(text, tsConst) {
  const m = text.match(new RegExp(`(?:export\\s+)?const\\s+${tsConst}\\s*(?::\\s*number\\s*)?=\\s*(-?\\d+(?:\\.\\d+)?)\\b`))
  return m ? Number(m[1]) : null
}
/** 判定選擇器宣告 ↔ 程式常數(純函式):任一邊讀不到 = 儀器失效,也列進 problems。 */
export function judgeRuleTwins(twins, readText) {
  const problems = []
  for (const t of twins) {
    const cssText = readText(t.css), tsText = readText(t.ts)
    const vals = cssText == null ? [] : readCssRuleNumbers(cssText, t.selector, t.prop)
    const want = tsText == null ? null : readTsConstNumber(tsText, t.tsConst)
    if (!vals.length) { problems.push(`INSTRUMENT-FAIL 讀不到 ${t.css} 的 ${t.selector} { ${t.prop} }(檔案不在、選擇器或宣告被改)`); continue }
    if (want == null) { problems.push(`INSTRUMENT-FAIL 讀不到 ${t.ts} 的 ${t.tsConst}(檔案不在或宣告被改)`); continue }
    vals.forEach((v, i) => {
      if (v !== want) problems.push(`${t.selector} { ${t.prop} } 第 ${i + 1} 份 = ${v}(${t.css})≠ ${t.tsConst} = ${want}(${t.ts})—— 兩邊要一起改`)
    })
  }
  return { ok: problems.length === 0, problems }
}

/** 讀 CSS 裡某名字每一個宣告的值字串(去掉註解、壓空白),照出現順序。 */
export function readCssValuesAll(text, cssVar) {
  const src = maskComments(text, { kind: 'css' })
  const re = new RegExp(`(?<![\\w-])${cssVar.replace(/[-]/g, '\\-')}\\s*:\\s*([^;{}]+);`, 'g')
  return [...src.matchAll(re)].map((m) => m[1].trim().replace(/\s+/g, ' '))
}
/** 判定 CSS 對 CSS(純函式):讀不到 / 份數不足 = 儀器失效,也列進 problems。 */
export function judgeCssTwins(twins, readText) {
  const problems = []
  for (const t of twins) {
    const text = readText(t.css)
    const vals = text == null ? [] : readCssValuesAll(text, t.cssVar)
    if (vals.length < t.min) { problems.push(`INSTRUMENT-FAIL ${t.css} 的 ${t.cssVar} 只讀到 ${vals.length} 份(登記至少 ${t.min} 份)—— 檔案不在、改名,或寫法改了(這一組的登記要跟著重看)`); continue }
    const distinct = [...new Set(vals)]
    if (distinct.length > 1) problems.push(`${t.cssVar} 在 ${t.css} 的 ${vals.length} 份宣告不一致:${distinct.join(' ≠ ')} —— 同一個值的幾份要一起改`)
  }
  return { ok: problems.length === 0, problems }
}

/**
 * 每一對的 CSS 住處 = 分類表裡該名字最長吻合那一列的 home(必須恰好一列、home 是單一路徑)。
 * 一組級距裡每一顆都要對到同一個住處;查不到或不一致 → css = null(judge 以 INSTRUMENT-FAIL 紅,不當通過)。
 */
export function withCssHomes(pairs, registryText) {
  let rows = []
  try { rows = JSON.parse(registryText)?.rows ?? [] } catch { rows = [] }
  const homeOf = (name) => {
    const hit = lookup(Array.isArray(rows) ? rows : [], name)
    return hit.length === 1 && typeof hit[0].home === 'string' ? `${DS_ROOT}/${hit[0].home}` : null
  }
  return pairs.map((p) => {
    const homes = [...new Set((p.cssVars ? Object.values(p.cssVars) : [p.cssVar]).map(homeOf))]
    return { ...p, css: homes.length === 1 ? homes[0] : null }
  })
}

const declRe = (cssVar) => new RegExp(`(?<![\\w-])${cssVar.replace(/[-]/g, '\\-')}\\s*:\\s*(-?\\d+(?:\\.\\d+)?)(px|rem)\\s*;`, 'g')
const toPx = (m) => Number(m[1]) * (m[2] === 'rem' ? 16 : 1)
/** 讀 CSS 裡 `--name: <數字>px|rem;` 的第一個宣告(`:root` 預設值),換成 px;讀不到回 null。 */
export function readCssPx(text, cssVar) {
  const m = declRe(cssVar).exec(text)
  return m ? toPx(m) : null
}
/** 同上,但回傳**每一個**宣告(預設值 + 密度段重設)的 px,照出現順序。 */
export function readCssPxAll(text, cssVar) {
  return [...text.matchAll(declRe(cssVar))].map(toPx)
}
/** 讀 TS 裡 `export const NAME = <數字>` 的數字;讀不到回 null。 */
export function readTsNumber(text, tsConst) {
  const m = text.match(new RegExp(`export\\s+const\\s+${tsConst}\\s*=\\s*(-?\\d+(?:\\.\\d+)?)\\b`))
  return m ? Number(m[1]) : null
}
/** 讀 TS 裡 `[export] const NAME[: 型別] = { sm: 24, md: 24 } [as const]` 的物件;讀不到回 null。 */
export function readTsRecord(text, tsConst) {
  const m = text.match(new RegExp(`(?:export\\s+)?const\\s+${tsConst}\\s*(?::[^=]+)?=\\s*\\{([^}]*)\\}`))
  if (!m) return null
  const out = {}
  for (const kv of m[1].matchAll(/([A-Za-z_]\w*)\s*:\s*(-?\d+(?:\.\d+)?)/g)) out[kv[1]] = Number(kv[2])
  return Object.keys(out).length ? out : null
}

/**
 * 判定(純函式):給每一對兩邊的文字,回 { ok, problems }。
 * 讀不到 = 儀器失效,列進 problems(不是通過)。
 */
export function judge(pairs, readText) {
  const problems = []
  // 每一個宣告都比:第 1 個是預設值,其後是密度段的重設(只比第一個 = 密度段改了沒人知道)
  const compare = (cssVar, cssText, css, want, wantLabel, ts) => {
    const vals = cssText == null ? [] : readCssPxAll(cssText, cssVar)
    if (!vals.length) { problems.push(`INSTRUMENT-FAIL 讀不到 ${css} 的 ${cssVar}(檔案不在或宣告被改)`); return }
    vals.forEach((v, i) => {
      if (v !== want) problems.push(`${cssVar} 第 ${i + 1} 個宣告 = ${v}px(${css})≠ ${wantLabel} = ${want}(${ts})—— 兩邊要一起改`)
    })
  }
  for (const p of pairs) {
    const names = p.cssVars ? Object.values(p.cssVars).join(' / ') : p.cssVar
    if (p.css == null) { problems.push(`INSTRUMENT-FAIL 分類表查不到 ${names} 的住處(home)—— 每一顆都要恰好對到一列、home 是單一路徑`); continue }
    const cssText = readText(p.css), tsText = readText(p.ts)
    if (p.cssVars) {
      const rec = tsText == null ? null : readTsRecord(tsText, p.tsConst)
      if (rec == null) { problems.push(`INSTRUMENT-FAIL 讀不到 ${p.ts} 的 ${p.tsConst}(檔案不在或宣告被改)`); continue }
      for (const [k, v] of Object.entries(p.cssVars)) {
        if (!(k in rec)) { problems.push(`INSTRUMENT-FAIL ${p.ts} 的 ${p.tsConst} 沒有 ${k} 這一階`); continue }
        compare(v, cssText, p.css, rec[k], `${p.tsConst}.${k}`, p.ts)
      }
      continue
    }
    const tsVal = tsText == null ? null : readTsNumber(tsText, p.tsConst)
    if (tsVal == null) { problems.push(`INSTRUMENT-FAIL 讀不到 ${p.ts} 的 ${p.tsConst}(檔案不在或宣告被改)`); continue }
    compare(p.cssVar, cssText, p.css, tsVal, p.tsConst, p.ts)
  }
  return { ok: problems.length === 0, problems }
}

/**
 * 由 token 推出來的程式表(2026-12-10,清單列一包;item-anatomy.spec.md「Avatar 尺寸選擇」)。
 * 大頭像六格表(快速找 / 閱讀 × sm / md / lg)不是手挑的數字,是從下列 token 算出來的;程式裡那張表(AVATAR_SIZE.block /
 * .blockReading)只改一邊、或 token 改了表沒跟,這裡當場紅,並指名哪一格。
 *   名字一行 = 名字字級 × 行高(快速找 1.3 = leading-compact;閱讀 1.5 = text-body 預設);lg 名字是 body-lg
 *   說明一行 = 快速找:sm / md caption × 1.3、lg body × 1.3;閱讀:body × 1.5
 *   兩行字行高總和 = 名字一行 + 名字↔說明間距(--item-gap-label-desc-<種類>[-lg])+ 說明一行
 *   兩行列高 = 欄位高(標準密度,uiSize.css 第一個宣告)+ 間距 + 說明一行(上下留白 = (欄位高 − 名字一行)/2)
 *   頭像 = 4 的倍數裡最大、且 ① ≤ 兩行字行高總和 ② 兩行列高 − 頭像 > 頁面列表頭像到文字的距離
 */
// 頁面列表頭像到文字的距離(item-anatomy.spec.md「消費元件預設」頁面列表 prefix ↔ content gap,Tailwind gap-3)
// @value-source: packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md:619 「② 標準密度下,上下兩列的頭像相隔 > 12」
const AVATAR_TEXT_GAP_PX = 12
export const AVATAR_TABLE_SOURCES = {
  registry: 'packages/design-system/src/tokens/utility-registry.json',
  table: 'packages/design-system/src/patterns/element-anatomy/item-anatomy.tsx',
  typography: 'packages/design-system/src/tokens/typography/typography.css',
  layoutSpace: 'packages/design-system/src/tokens/layoutSpace/layoutSpace.css',
  uiSize: 'packages/design-system/src/tokens/uiSize/uiSize.css',
}
/** 讀 `@utility <name> { … line-height: <數字>; }` 的行高;讀不到回 null */
function readUtilityLineHeight(text, name) {
  const m = maskComments(text, { kind: 'css' }).match(new RegExp(`@utility\\s+${escapeRe(name)}\\s*\\{[^}]*line-height\\s*:\\s*(\\d+(?:\\.\\d+)?)`))
  return m ? Number(m[1]) : null
}
/** 讀 TS 裡 AVATAR_SIZE 的某一組 `<key>: { sm: n, md: n, lg: n }`;讀不到回 null */
function readAvatarRow(text, key) {
  const m = text.match(new RegExp(`export\\s+const\\s+AVATAR_SIZE\\s*=\\s*\\{[\\s\\S]*?\\b${key}\\s*:\\s*\\{\\s*sm:\\s*(\\d+),\\s*md:\\s*(\\d+),\\s*lg:\\s*(\\d+)\\s*\\}`))
  return m ? { sm: +m[1], md: +m[2], lg: +m[3] } : null
}
/** 純函式:從 token 數字推六格表 → { scanning: {sm,md,lg}, reading: {sm,md,lg} } */
function deriveRowGeometry(t) {
  const heights = {}
  const out = { scanning: {}, reading: {} }
  for (const kind of ['scanning', 'reading']) {
    const lh = kind === 'scanning' ? t.compact : t.body
    for (const size of ['sm', 'md', 'lg']) {
      const lg = size === 'lg'
      const label = (lg ? t.bodyLgSize : t.bodySize) * lh
      const desc = kind === 'scanning' ? (lg ? t.bodySize : t.captionSize) * t.compact : t.bodySize * t.body
      const gap = t.gap[`${kind}${lg ? '-lg' : ''}`]
      const block = label + gap + desc
      heights[kind + (lg ? '-lg' : '')] = block
      const row = t.field[size] + gap + desc
      let a = Math.floor((block + 1e-9) / 4) * 4
      while (a > 0 && !(row - a > AVATAR_TEXT_GAP_PX + 1e-9)) a -= 4
      out[kind][size] = a
    }
  }
  heights['body-caption'] = t.bodySize * t.body + t.gap.reading + t.captionSize * t.compact
  return { avatars: out, heights }
}
export function deriveBlockAvatarTable(t) {
  return deriveRowGeometry(t).avatars
}
/** 判定(純函式):讀 token 與程式表,重算後逐格比;讀不到 = 儀器失效 */
export function judgeAvatarTable(readText) {
  const problems = []
  const src = AVATAR_TABLE_SOURCES
  const ty = readText(src.typography), ls = readText(src.layoutSpace), ui = readText(src.uiSize), tb = readText(src.table)
  const need = (v, what) => { if (v == null || Number.isNaN(v)) problems.push(`INSTRUMENT-FAIL 讀不到 ${what}`); return v }
  const t = {
    bodySize: need(ty == null ? null : readCssPx(ty, '--font-body-size'), `${src.typography} 的 --font-body-size`),
    bodyLgSize: need(ty == null ? null : readCssPx(ty, '--font-body-lg-size'), `${src.typography} 的 --font-body-lg-size`),
    captionSize: need(ty == null ? null : readCssPx(ty, '--font-caption-size'), `${src.typography} 的 --font-caption-size`),
    compact: need(ty == null ? null : readUtilityLineHeight(ty, 'leading-compact'), `${src.typography} 的 @utility leading-compact 行高`),
    body: need(ty == null ? null : readUtilityLineHeight(ty, 'text-body'), `${src.typography} 的 @utility text-body 行高`),
    gap: {},
    field: {},
  }
  for (const g of ['scanning', 'scanning-lg', 'reading', 'reading-lg']) t.gap[g] = need(ls == null ? null : readCssPx(ls, `--item-gap-label-desc-${g}`), `${src.layoutSpace} 的 --item-gap-label-desc-${g}`)
  for (const s of ['sm', 'md', 'lg']) t.field[s] = need(ui == null ? null : readCssPx(ui, `--field-height-${s}`), `${src.uiSize} 的 --field-height-${s}`)
  const have = { scanning: tb == null ? null : readAvatarRow(tb, 'block'), reading: tb == null ? null : readAvatarRow(tb, 'blockReading') }
  if (!have.scanning) problems.push(`INSTRUMENT-FAIL 讀不到 ${src.table} 的 AVATAR_SIZE.block`)
  if (!have.reading) problems.push(`INSTRUMENT-FAIL 讀不到 ${src.table} 的 AVATAR_SIZE.blockReading`)
  if (problems.length) return { ok: false, problems }
  const { avatars: want, heights } = deriveRowGeometry(t)
  // The consumer hook cannot import DS sources. Check its table in the existing token pass.
  const registry = readText(src.registry)
  let rules
  try { rules = JSON.parse(registry)?.spacing?.canonical_micro_geometry?.spec_registered_patterns } catch {}
  const pairs = Array.isArray(rules) ? rules.filter(p => p?.id === 'large-prefix-row') : []
  const thresholds = pairs.length === 1 && pairs[0].prefix_above
  for (const [kind, px] of Object.entries(heights)) {
    if (!Number.isFinite(thresholds?.[kind]) || Math.abs(px - thresholds[kind]) > 1e-9) {
      problems.push(`large-prefix-row ${kind} 兩行字高應為 ${px}px，請核對 ${src.registry} 的 prefix_above`)
    }
  }
  const label = { scanning: '快速找(AVATAR_SIZE.block)', reading: '閱讀(AVATAR_SIZE.blockReading)' }
  for (const kind of ['scanning', 'reading']) for (const s of ['sm', 'md', 'lg']) {
    if (have[kind][s] !== want[kind][s]) problems.push(`大頭像表 ${label[kind]} ${s} = ${have[kind][s]},從 token 重算 = ${want[kind][s]}(item-anatomy.spec.md「Avatar 尺寸選擇」)—— 表或 token 要一起改`)
  }
  return { ok: problems.length === 0, problems, want }
}

/** DS 輸入元件名單:正本是規格開頭那一句,出貨的檢查讀不到規格,只能帶一份名單 —— 兩邊逐個比。 */
const FIELD_CONTROL_SOURCES = {
  spec: 'packages/design-system/src/components/Field/field-controls.spec.md',
  registry: 'packages/design-system/src/tokens/utility-registry.json',
}
export function judgeFieldControls(readText) {
  const { spec, registry } = FIELD_CONTROL_SOURCES
  const line = (readText(spec) ?? '').match(/^> Family 4 .*?owner。([A-Za-z /]+?) 等皆消費 `fieldWrapperStyles`/m)
  let have
  try { have = JSON.parse(readText(registry))?.spacing?.canonical_micro_geometry?.field_control_elements } catch {}
  if (!line || !Array.isArray(have)) return { ok: false, problems: [`INSTRUMENT-FAIL 讀不到 ${line ? `${registry} 的 field_control_elements` : `${spec} 開頭列輸入元件的那一句`}`] }
  const want = line[1].split('/').map((n) => n.trim())
  const got = have.filter((n) => /^[A-Z]/.test(n) && n !== 'Field')
  const problems = [
    ...want.filter((n) => !got.includes(n)).map((n) => `輸入元件 ${n} 在 ${spec} 有、${registry} 的 field_control_elements 沒有 —— 產品照規則 5 並排它會被擋,補上`),
    ...got.filter((n) => !want.includes(n)).map((n) => `輸入元件 ${n} 在 ${registry} 有、${spec} 開頭那一句沒有 —— 正本是規格,先改規格或拿掉`),
  ]
  return { ok: problems.length === 0, problems, want }
}

function selftest() {
  // 夾具用自己的名字(FIXTURE_*),不寫真 token 的名字:同名常數閘(scripts 全掃,連註解都掃)會把
  // 夾具裡「真名 = 別的值」那一行當成第二份不同值的常數而紅(2026-09-27 CI 抓到)。
  const css = ':root { --fixture-gap: 2px; --fixture-overlap: 2px; --fixture-step-sm: 1.5rem; --fixture-step-lg: 1.75rem; }'
  const good = { 'a.css': css, 'b.ts': 'export const FIXTURE_GAP_PX = 2\n', 'c.tsx': 'export const FIXTURE_OVERLAP_PX = 2\n', 'd.tsx': 'const FIXTURE_STEP: Record<K, number> = { sm: 24, lg: 28 }\n' }
  const pairs = [
    { css: 'a.css', cssVar: '--fixture-gap', ts: 'b.ts', tsConst: 'FIXTURE_GAP_PX' },
    { css: 'a.css', cssVar: '--fixture-overlap', ts: 'c.tsx', tsConst: 'FIXTURE_OVERLAP_PX' },
    { css: 'a.css', cssVars: { sm: '--fixture-step-sm', lg: '--fixture-step-lg' }, ts: 'd.tsx', tsConst: 'FIXTURE_STEP' },
  ]
  const cases = [
    ['現行:三對都相等(含 rem 換算與一組級距)→ 綠', good, true],
    ['注入:JS 改成 3、CSS 仍 2 → 紅', { ...good, 'b.ts': 'export const FIXTURE_GAP_PX = 3\n' }, false],
    ['注入:CSS 改成 4px、JS 仍 2 → 紅', { ...good, 'a.css': css.replace('--fixture-gap: 2px', '--fixture-gap: 4px') }, false],
    ['注入:CSS 宣告被改名(讀不到)→ 紅(儀器失效,不是通過)', { ...good, 'a.css': css.replace('--fixture-gap:', '--fixture-gap-px:') }, false],
    ['注入:TS 檔不在 → 紅', { 'a.css': good['a.css'], 'c.tsx': good['c.tsx'], 'd.tsx': good['d.tsx'] }, false],
    ['注入:級距常數 lg 改成 32、CSS 仍 1.75rem → 紅', { ...good, 'd.tsx': 'const FIXTURE_STEP: Record<K, number> = { sm: 24, lg: 32 }\n' }, false],
    ['注入:CSS 級距 sm 改成 1.25rem、常數仍 24 → 紅', { ...good, 'a.css': css.replace('--fixture-step-sm: 1.5rem', '--fixture-step-sm: 1.25rem') }, false],
    ['注入:級距常數少了 lg 那一階 → 紅(儀器失效)', { ...good, 'd.tsx': 'const FIXTURE_STEP = { sm: 24 }\n' }, false],
    // 密度段的重設也要比(2026-11-11 審查:原本只比第一個宣告)
    ['密度段重設與預設同值 → 綠', { ...good, 'a.css': `${css}\n[data-density="md"] { --fixture-step-sm: 1.5rem; --fixture-gap: 2px; }` }, true],
    ['注入:密度段重設寫成別的值、預設仍相等 → 紅', { ...good, 'a.css': `${css}\n[data-density="md"] { --fixture-step-sm: 1.25rem; }` }, false],
    ['注入:單值的第二個宣告不等 → 紅', { ...good, 'a.css': `${css}\n[data-density="lg"] { --fixture-gap: 3px; }` }, false],
  ]
  // 住處從分類表讀:查得到 → 補上 home;查不到 / 一組級距對到兩個住處 → css = null → 紅(儀器失效)
  const reg = JSON.stringify({ rows: [
    { match: '--fixture-gap', home: 'fx/a.css' }, { match: '--fixture-overlap', home: 'fx/a.css' },
    { match: '--fixture-step-', home: 'fx/a.css' }, { match: '--fixture-step-lg', home: 'fx/other.css' },
  ] })
  const resolved = withCssHomes([pairs[0], pairs[2]], reg)
  const homeCases = [
    ['分類表有該列 → 住處 = home', resolved[0].css === `${DS_ROOT}/fx/a.css`],
    ['一組級距對到兩個住處 → css = null', resolved[1].css === null],
    ['分類表讀不到 → css = null', withCssHomes([pairs[0]], 'not json')[0].css === null],
    ['css = null 時 judge 必紅(不當通過)', !judge([{ ...pairs[0], css: null }], (f) => good[f] ?? null).ok],
  ]
  // CSS 對 CSS(2026-11-15,稽核 P21)
  const twinCss = ':root { --fixture-white: oklch(1 0 0); }\n@theme inline {\n  --fixture-white: oklch(1 0 0);\n}\n'
  const cssTwins = [{ css: 'w.css', cssVar: '--fixture-white', min: 2 }]
  const cssTwinCases = [
    ['CSS 對 CSS:兩份一字不差 → 綠', { 'w.css': twinCss }, true],
    ['CSS 對 CSS:兩份只差空白 → 綠', { 'w.css': twinCss.replace('oklch(1 0 0); }', 'oklch(1  0 0); }') }, true],
    ['注入:CSS 對 CSS 其中一份改值 → 紅', { 'w.css': twinCss.replace('  --fixture-white: oklch(1 0 0);', '  --fixture-white: oklch(0.99 0 0);') }, false],
    ['注入:CSS 對 CSS 只剩一份(寫法改了)→ 紅(儀器失效)', { 'w.css': ':root { --fixture-white: oklch(1 0 0); }\n' }, false],
    ['注入:CSS 對 CSS 第二份藏在註解裡 → 紅(註解不算宣告)', { 'w.css': ':root { --fixture-white: oklch(1 0 0); }\n/* --fixture-white: oklch(1 0 0); */\n' }, false],
    ['注入:CSS 對 CSS 檔案不在 → 紅', {}, false],
  ]
  let ok = true
  // 選擇器宣告 ↔ 程式常數(2026-12-06,BL-270 規格核對 M1)。夾具用自己的名字;不等的值用 replace 造,原始碼裡不出現「同名 = 別的值」
  const ruleCss = "/* 說明 */\n.fx-icon[data-w='2'] {\n  stroke-width: 1.75;\n}\n"
  const ruleTs = 'const FIXTURE_STROKE = 1.75\n'
  const ruleTwins = [{ css: 'r.css', selector: ".fx-icon[data-w='2']", prop: 'stroke-width', ts: 'r.ts', tsConst: 'FIXTURE_STROKE' }]
  const ruleCases = [
    ['選擇器宣告:兩邊相等 → 綠', { 'r.css': ruleCss, 'r.ts': ruleTs }, true],
    ['選擇器宣告:常數有 export 也讀得到 → 綠', { 'r.css': ruleCss, 'r.ts': `export ${ruleTs}` }, true],
    ['注入:CSS 改值、常數不動 → 紅', { 'r.css': ruleCss.replace('1.75;', '1.5;'), 'r.ts': ruleTs }, false],
    ['注入:常數改值、CSS 不動 → 紅', { 'r.css': ruleCss, 'r.ts': ruleTs.replace('1.75', '2') }, false],
    ['注入:同選擇器第二個區塊寫別的值 → 紅', { 'r.css': `${ruleCss}${ruleCss.replace('1.75;', '1.5;')}`, 'r.ts': ruleTs }, false],
    ['注入:選擇器改名(讀不到)→ 紅(儀器失效)', { 'r.css': ruleCss.replace("[data-w='2']", "[data-w='3']"), 'r.ts': ruleTs }, false],
    ['注入:宣告只剩在註解裡 → 紅(註解不算宣告)', { 'r.css': `/* ${ruleCss.replace('/* 說明 */', '')} */`, 'r.ts': ruleTs }, false],
    ['注入:TS 檔不在 → 紅', { 'r.css': ruleCss }, false],
  ]
  // 由 token 推出來的程式表(2026-12-10):夾具 = 現行 token 的數字(檔名用夾具名,判定只吃字串)
  const avTy = ':root { --font-body-lg-size: 16px; --font-body-size: 14px; --font-caption-size: 12px; }\n@utility text-body { font-size: var(--font-body-size); line-height: 1.5; }\n@utility leading-compact { line-height: 1.3; }\n'
  const avLs = ':root { --item-gap-label-desc-reading: 2px; --item-gap-label-desc-reading-lg: 2px; --item-gap-label-desc-scanning: 2px; --item-gap-label-desc-scanning-lg: 2px; }\n'
  const avUi = ':root { --field-height-sm: 1.75rem; --field-height-md: 2rem; --field-height-lg: 2.25rem; }\n[data-density="lg"] { --field-height-sm: 2rem; }\n'
  const avTb = 'export const AVATAR_SIZE = {\n  inline: { sm: 20, md: 24, lg: 24 },\n  block:  { sm: 32, md: 32, lg: 40 },\n  blockReading: { sm: 36, md: 40, lg: 44 },\n} as const\n'
  const prefixRule = (reading = 44) => JSON.stringify({ spacing: { canonical_micro_geometry: { spec_registered_patterns: [
    { id: 'large-prefix-row', prefix_above: { scanning: 35.8, 'scanning-lg': 41, reading, 'reading-lg': 47, 'body-caption': 38.6 } },
  ] } } })
  const avFiles = (o = {}) => { const f = { [AVATAR_TABLE_SOURCES.registry]: prefixRule(), [AVATAR_TABLE_SOURCES.typography]: avTy, [AVATAR_TABLE_SOURCES.layoutSpace]: avLs, [AVATAR_TABLE_SOURCES.uiSize]: avUi, [AVATAR_TABLE_SOURCES.table]: avTb, ...o }; return (k) => f[k] ?? null }
  const avCases = [
    ['注入:出貨 hook 的閱讀兩行字高少 1px → 紅', avFiles({ [AVATAR_TABLE_SOURCES.registry]: prefixRule(43) }), false],
    ['注入:出貨 hook 沒有前綴登記 → 紅', avFiles({ [AVATAR_TABLE_SOURCES.registry]: '{}' }), false],
    ['大頭像表:現行六格 = token 重算(32/32/40、36/40/44)→ 綠', avFiles(), true],
    ['注入:閱讀 md 改成 44(上下兩列頭像只隔 11)→ 紅', avFiles({ [AVATAR_TABLE_SOURCES.table]: avTb.replace('md: 40, lg: 44', 'md: 44, lg: 44') }), false],
    ['注入:快速找 lg 改成 36 → 紅', avFiles({ [AVATAR_TABLE_SOURCES.table]: avTb.replace('md: 32, lg: 40', 'md: 32, lg: 36') }), false],
    ['注入:token 改了(一般欄位高 2rem → 2.5rem)表沒跟 → 紅', avFiles({ [AVATAR_TABLE_SOURCES.uiSize]: avUi.replace('--field-height-md: 2rem', '--field-height-md: 2.5rem') }), false],
    ['注入:說明字級 12 → 14、表沒跟 → 紅', avFiles({ [AVATAR_TABLE_SOURCES.typography]: avTy.replace('--font-caption-size: 12px', '--font-caption-size: 14px') }), false],
    ['注入:表少了閱讀那一排 → 紅(儀器失效)', avFiles({ [AVATAR_TABLE_SOURCES.table]: avTb.replace(/  blockReading[^\n]*\n/, '') }), false],
    ['注入:行高 utility 改名(讀不到)→ 紅(儀器失效)', avFiles({ [AVATAR_TABLE_SOURCES.typography]: avTy.replace('@utility leading-compact', '@utility leading-tight') }), false],
  ]
  for (const [name, read, expectGreen] of avCases) {
    const r = judgeAvatarTable(read)
    const pass = r.ok === expectGreen
    console.log(`${pass ? '✓' : '✗'} selftest ${name}${pass ? '' : ` —— 實得 ${r.ok ? '綠' : '紅'}:${r.problems.join(' / ')}`}`)
    if (!pass) ok = false
  }
  const fcSpec = (names = 'Input / Select') => `> Family 4 (Field Control Layout) SSOT owner。${names} 等皆消費 \`fieldWrapperStyles\` / 其他`
  const fcReg = (...names) => JSON.stringify({ spacing: { canonical_micro_geometry: { field_control_elements: ['Field', ...names, 'input'] } } })
  const fcRead = (spec, registry) => (k) => ({ [FIELD_CONTROL_SOURCES.spec]: spec, [FIELD_CONTROL_SOURCES.registry]: registry })[k] ?? null
  for (const [name, read, expectGreen] of [
    ['輸入元件名單:兩邊一樣 → 綠', fcRead(fcSpec(), fcReg('Select', 'Input')), true],
    ['注入:規格多一個、名單沒跟 → 紅', fcRead(fcSpec('Input / Select / TimePicker'), fcReg('Input', 'Select')), false],
    ['注入:名單多一個規格沒有的 → 紅', fcRead(fcSpec(), fcReg('Input', 'Select', 'Slider')), false],
    ['注入:規格那一句改寫(讀不到)→ 紅(儀器失效)', fcRead('> 其他寫法', fcReg('Input', 'Select')), false],
  ]) {
    const r = judgeFieldControls(read)
    const pass = r.ok === expectGreen
    console.log(`${pass ? '✓' : '✗'} selftest ${name}${pass ? '' : ` —— 實得 ${r.ok ? '綠' : '紅'}:${r.problems.join(' / ')}`}`)
    if (!pass) ok = false
  }
  for (const [name, files, expectGreen] of ruleCases) {
    const r = judgeRuleTwins(ruleTwins, (f) => files[f] ?? null)
    const pass = r.ok === expectGreen
    console.log(`${pass ? '✓' : '✗'} selftest ${name}${pass ? '' : ` —— 實得 ${r.ok ? '綠' : '紅'}:${r.problems.join(' / ')}`}`)
    if (!pass) ok = false
  }
  for (const [name, files, expectGreen] of cssTwinCases) {
    const r = judgeCssTwins(cssTwins, (f) => files[f] ?? null)
    const pass = r.ok === expectGreen
    console.log(`${pass ? '✓' : '✗'} selftest ${name}${pass ? '' : ` —— 實得 ${r.ok ? '綠' : '紅'}:${r.problems.join(' / ')}`}`)
    if (!pass) ok = false
  }
  for (const [name, pass] of homeCases) {
    console.log(`${pass ? '✓' : '✗'} selftest 住處:${name}`)
    if (!pass) ok = false
  }
  for (const [name, files, expectGreen] of cases) {
    const r = judge(pairs, (f) => files[f] ?? null)
    const pass = r.ok === expectGreen
    console.log(`${pass ? '✓' : '✗'} selftest ${name}${pass ? '' : ` —— 實得 ${r.ok ? '綠' : '紅'}:${r.problems.join(' / ')}`}`)
    if (!pass) ok = false
  }
  return ok
}

/** 讀某組級距常數(給瀏覽器閘拿 TAG_HEIGHT_PX 當期望值用,不另寫一份數字)。 */
export function readTwinRecord(tsConst) {
  const p = TWIN_PAIRS.find((x) => x.tsConst === tsConst)
  if (!p) return null
  try { return readTsRecord(readFileSync(resolve(ROOT, p.ts), 'utf8'), tsConst) } catch { return null }
}

if (isDirectRun(import.meta.url)) {
  if (process.argv.includes('--selftest')) process.exit(selftest() ? 0 : 1)
  const read = (f) => { try { return readFileSync(resolve(ROOT, f), 'utf8') } catch { return null } }
  const pairs = withCssHomes(TWIN_PAIRS, read(REGISTRY_PATH) ?? '')
  const r = judge(pairs, read)
  const rc = judgeCssTwins(CSS_TWINS, read)
  const rr = judgeRuleTwins(RULE_TWINS, read)
  const ra = judgeAvatarTable(read)
  for (const p of pairs) console.log(`  ${p.cssVar ?? Object.values(p.cssVars).join(' / ')}(${p.css ?? '分類表查不到住處'})↔ ${p.tsConst}`)
  for (const t of CSS_TWINS) console.log(`  ${t.cssVar}(${t.css})每一份宣告 ↔ 彼此`)
  for (const t of RULE_TWINS) console.log(`  ${t.selector} { ${t.prop} }(${t.css})↔ ${t.tsConst}(${t.ts})`)
  if (ra.want) console.log(`  大頭像表(${AVATAR_TABLE_SOURCES.table} AVATAR_SIZE.block / .blockReading)↔ token 重算 快速找 ${Object.values(ra.want.scanning).join('/')}、閱讀 ${Object.values(ra.want.reading).join('/')}`)
  const rf = judgeFieldControls(read)
  if (rf.want) console.log(`  DS 輸入元件名單(${FIELD_CONTROL_SOURCES.registry} field_control_elements)↔ ${FIELD_CONTROL_SOURCES.spec} 開頭 ${rf.want.length} 個`)
  const problems = [...r.problems, ...rc.problems, ...rr.problems, ...ra.problems, ...rf.problems]
  if (problems.length) { for (const m of problems) console.error(`✗ token-twin | ${m}`); process.exit(1) }
  console.log(`✅ token-twin PASS(${TWIN_PAIRS.length} 對 CSS / JS 雙生 token 相等;${CSS_TWINS.length} 組同檔 CSS 雙份一字不差;${RULE_TWINS.length} 組選擇器宣告 ↔ 程式常數相等;大頭像表 = token 重算;DS 輸入元件名單 = 規格)`)
}
