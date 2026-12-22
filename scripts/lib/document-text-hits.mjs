// 「頁面自己寫說明文字的樣式」的判法(story-layer-drift 的第 (f) 條;判的對象、放行與理由寫在那支閘的檔頭,這裡只放判斷式)。
// 純函式:吃一份 TypeScript AST,回命中;不讀檔、不看時間。
import ts from 'typescript'

/**
 * 說明文字的共用小工具(stories-helpers/anatomy、stories-helpers/examples 的出口)。它們對「是不是在示範畫面裡」是透明的:
 * 包在 <ExampleSection> 裡的 <p> 仍是這一頁的說明;包在別的元件裡的 <p> 是那個元件的內容。
 */
export const DOCUMENT_HELPERS = new Set([
  'TutorialPage', 'TutorialSection', 'TutorialRule', 'TutorialList', 'UsageSection', 'UsageGuidance', 'ExampleStack', 'ExampleSection', 'ExampleGroup', 'ExampleCaption',
  'CaptionedExamples', 'DocText', 'DocTable', 'DocPre', 'DocDetails', 'DocumentLevelProvider', 'SectionTitle', 'SectionDescription', 'StoryLink',
  'H3', 'Desc', 'Td', 'Th', 'TkVal', 'TokenCell', 'TokenAnnotation', 'PropRow', 'PropGroupTitle', 'SpecLabel', 'BpZone', 'Swatch', 'Fragment', 'React.Fragment',
])
/** 樣子由小工具自己給的位置(表格格子、標籤、清單項):裡面的 <p> 不是「頁面自己排一段說明」 */
const FRAMED = /^(?:border|rounded|shadow|ring|outline)(?:-|$)|^bg-(?!transparent$)/
const HEADING_SIZE = /^text-h[1-6]$/
const DOCUMENT_SIZE = /^text-(?:body|body-lg|caption|footnote)$/
const QUIET_COLOR = /^text-fg-(?:muted|secondary)$/
const LIST_STYLE = /^list-(?:disc|decimal)$/
const OWN_SPACING = /^-?m[tby]-(?!0$|auto$)|^max-w-/
const CLIPPED = /^(?:truncate|text-ellipsis|line-clamp-\d+)$/
/** 自己帶標題的小工具:上方距離由標題級數決定,上下疊的時候由 ExampleStack 擺 */
const HEADING_HELPER = /^(?:ExampleSection|TutorialRule|TutorialSection|UsageSection|SectionTitle|H3)$/
/** 說明與標籤的字色由樣式給(內文 = 主要文字,標籤 = 次要文字);比它更淡的只有圖說用 */
const OWN_COLOR_HELPER = /^(?:DocText|SpecLabel|TutorialList)$/
const FAINT_COLOR = /^text-fg-(?:muted|disabled)$/
/** 教學頁的骨架:底下直接寫的段落與清單就是這一頁的說明(規則框 = createTutorialRule 做出來的那幾個名字) */
const TUTORIAL_PART = /^(?:TutorialPage|TutorialSection|UsageSection)$/
const STACK_GAP = /^(?:gap(?:-y)?|space-y)-(?!0$)/
/** 文件樣式的 class 只給共用小工具套:頁面自己套,標籤、捲動、標題級數就不是小工具給的那一套 */
const DOCUMENT_CLASS = /^document-/
const HELPER_OF_CLASS = [[/^document-pre/, 'DocPre'], [/^document-(?:flow|figure)$/, 'ExampleSection'], [/^document-(?:h\d|heading)$/, 'SectionTitle'], [/^document-list$/, 'TutorialList'], [/^document-table/, 'DocTable'], [/^document-caption$/, 'ExampleCaption'], [/^document-label$/, 'SpecLabel']]

const isElement = (n) => ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n)
const openingOf = (n) => (ts.isJsxElement(n) ? n.openingElement : n)
const tagOf = (n) => openingOf(n).tagName.getText()
const attributeOf = (n, name) => openingOf(n).attributes.properties.find((p) => ts.isJsxAttribute(p) && p.name.getText() === name)
/** 去掉 variant 前綴(md: / hover:)與前後的 ! */
const baseOf = (word) => {
  let depth = 0
  let cut = 0
  for (let i = 0; i < word.length; i++) {
    if (word[i] === '[') depth++
    else if (word[i] === ']') depth--
    else if (word[i] === ':' && depth === 0) cut = i + 1
  }
  return word.slice(cut).replace(/^!|!$/g, '')
}

/**
 * @param {import('typescript').SourceFile} sf
 * @param {{ layer: 'showcase' | 'principles' | 'anatomy', documentPage?: boolean, excluded?: (pos: number) => boolean }} where
 *   documentPage:tokens/ 與 patterns/ 的單檔說明頁(整頁就是說明,跟設計規格頁同一套)
 * @returns {{ pos: number, token: string, use: string, note?: string }[]}
 */
export function documentTextHits(sf, { layer, documentPage = false, excluded = () => false }) {
  const hits = []
  const explains = layer === 'anatomy' || documentPage
  // 檔內常數裡的 class(const note = 'text-caption …')
  const constants = new Map()
  const rules = new Set()
  // createTutorialRule('…') 做出來的規則框也是小工具
  const helpers = new Set(DOCUMENT_HELPERS)
  const collect = (n) => {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) {
      if (ts.isStringLiteralLike(n.initializer)) constants.set(n.name.text, n.initializer.text)
      if (ts.isCallExpression(n.initializer) && n.initializer.expression.getText() === 'createTutorialRule') { helpers.add(n.name.text); rules.add(n.name.text) }
    }
    ts.forEachChild(n, collect)
  }
  collect(sf)
  const classCache = new Map()
  const classesOf = (n) => {
    if (classCache.has(n)) return classCache.get(n)
    const out = []
    const visit = (x) => {
      if (ts.isStringLiteralLike(x) || ts.isTemplateHead(x) || ts.isTemplateMiddle(x) || ts.isTemplateTail(x)) out.push(x.text)
      else if (ts.isIdentifier(x) && constants.has(x.text)) out.push(constants.get(x.text))
      ts.forEachChild(x, visit)
    }
    const attr = attributeOf(n, 'className')
    if (attr?.initializer) visit(attr.initializer)
    const words = out.join(' ').split(/\s+/).filter(Boolean).map(baseOf)
    classCache.set(n, words)
    return words
  }
  const framed = (n) => classesOf(n).some((c) => FRAMED.test(c)) || Boolean(attributeOf(n, 'style'))
  /** 示範畫面裡:包在別的元件裡,或包在自己畫了框 / 底色的盒子裡 */
  const inScene = (n) => {
    for (let p = n.parent; p; p = p.parent) {
      if (!isElement(p)) continue
      if (/^[a-z]/.test(tagOf(p)) ? framed(p) : !helpers.has(tagOf(p))) return true
    }
    return false
  }
  const inComponent = (n) => {
    for (let p = n.parent; p; p = p.parent) if (isElement(p) && !/^[a-z]/.test(tagOf(p)) && !helpers.has(tagOf(p))) return true
    return false
  }
  const holdsComponent = (n) => {
    let found = false
    const visit = (x) => { if (found) return; if (isElement(x) && /^[A-Z]/.test(tagOf(x)) && !helpers.has(tagOf(x))) { found = true; return } ts.forEachChild(x, visit) }
    ts.forEachChild(n, visit)
    return found
  }
  const ownText = (n) => ts.isJsxElement(n) && n.children.some((c) => ts.isJsxText(c) && c.getText().trim() !== '')
  /** 同一塊裡還有別的一行字(標題 + 內文 + 小字)= 一塊產品內容,不是貼在元件旁邊的說明 */
  const hasTextSibling = (n) => {
    const parent = n.parent
    if (!parent || !ts.isJsxElement(parent)) return false
    return parent.children.some((c) => c !== n && isElement(c) && /^(?:p|span|div|strong|h[1-6])$/.test(tagOf(c)) && classesOf(c).some((k) => HEADING_SIZE.test(k) || /^text-body(?:-lg)?$/.test(k)))
  }
  const announces = (n) => Boolean(attributeOf(n, 'aria-live') || attributeOf(n, 'role'))
  const inSection = (n) => {
    for (let p = n.parent; p; p = p.parent) if (isElement(p) && helpers.has(tagOf(p)) && !/^(?:Fragment|React\.Fragment)$/.test(tagOf(p))) return true
    return false
  }

  /** 最近的那一層教學頁骨架:'section' = 頁 / 段落底下(直接寫的字就是說明),'rule' = 規則框裡(可能是範例),null = 不在教學頁骨架裡 */
  const tutorialPart = (n) => {
    for (let p = n.parent; p; p = p.parent) {
      if (!isElement(p)) continue
      if (rules.has(tagOf(p))) return 'rule'
      if (TUTORIAL_PART.test(tagOf(p))) return 'section'
    }
    return null
  }
  /** 沒寫 class 也沒寫 style:字級、行距、清單記號都落回瀏覽器與頁面的預設,不是文件樣式 */
  const bare = (n) => !attributeOf(n, 'className') && !attributeOf(n, 'style')

  /** 這個子節點的第一樣東西是不是文件標題(往下只穿過不帶框的原生盒子與 {條件 / map} 運算式) */
  const startsWithHeading = (n) => {
    if (isElement(n)) {
      const tag = tagOf(n)
      if (HEADING_HELPER.test(tag)) return true
      if (!/^[a-z]/.test(tag) || framed(n)) return false
      const first = contentOf(n)[0]
      return Boolean(first) && startsWithHeading(first)
    }
    let found = false
    const visit = (x) => { if (found) return; if (isElement(x)) { found = startsWithHeading(x); return } ts.forEachChild(x, visit) }
    if (ts.isJsxExpression(n)) visit(n)
    return found
  }
  const contentOf = (n) => (n.children ?? []).filter((c) => isElement(c) || (ts.isJsxExpression(c) && c.expression))
  /** 上下疊好幾則有標題的區塊,距離卻由這個盒子自己寫(gap-10 / gap-8 / space-y-*)*/
  const stacksHeadings = (n) => {
    const cls = classesOf(n)
    const column = cls.includes('flex-col') || cls.some((c) => /^space-y-/.test(c))
    return column && cls.some((c) => STACK_GAP.test(c)) && !inComponent(n) && contentOf(n).slice(1).some(startsWithHeading)
  }

  /** 說明 / 標籤小工具自己、或它裡面那幾個字,又另外配了更淡的字色 */
  const fadesDocumentText = (n) => {
    if (!classesOf(n).some((c) => FAINT_COLOR.test(c))) return null
    if (OWN_COLOR_HELPER.test(tagOf(n))) return tagOf(n)
    if (!/^[a-z]/.test(tagOf(n)) || !(n.children ?? []).some((c) => (ts.isJsxText(c) && c.getText().trim() !== '') || (ts.isJsxExpression(c) && c.expression))) return null
    for (let p = n.parent; p; p = p.parent) if (isElement(p) && !/^[a-z]/.test(tagOf(p))) return OWN_COLOR_HELPER.test(tagOf(p)) ? tagOf(p) : null
    return null
  }

  const judge = (n) => {
    const tag = tagOf(n)
    const styled = classesOf(n).find((c) => DOCUMENT_CLASS.test(c))
    if (styled) return (HELPER_OF_CLASS.find(([re]) => re.test(styled)) ?? [null, 'DocText'])[1]
    if (tag === 'pre') return inComponent(n) ? null : 'DocPre'
    if (tag === 'table') return inComponent(n) ? null : 'DocTable'
    if (!/^[a-z]/.test(tag)) return null
    if (stacksHeadings(n)) return 'ExampleStack'
    const cls = classesOf(n)
    if (/^[uo]l$/.test(tag) && bare(n) && tutorialPart(n) && !inScene(n)) return 'TutorialList'
    if (/^[uo]l$/.test(tag)) return cls.some((c) => LIST_STYLE.test(c)) && !framed(n) && !inScene(n) ? 'TutorialList' : null
    const size = cls.some((c) => DOCUMENT_SIZE.test(c))
    const quiet = cls.some((c) => QUIET_COLOR.test(c))
    if (/^h[1-6]$/.test(tag)) return layer !== 'showcase' || documentPage ? (cls.some((c) => HEADING_SIZE.test(c)) && !framed(n) && !inScene(n) ? 'ExampleSection' : null) : null
    if (tag === 'p') {
      if (bare(n) && tutorialPart(n) === 'section' && !inScene(n)) return 'DocText'
      if (framed(n) || cls.some((c) => CLIPPED.test(c)) || announces(n) || holdsComponent(n) || inScene(n)) return null
      const caption = cls.includes('text-caption') && quiet
      if (explains) return caption || (quiet && cls.includes('text-footnote')) ? 'ExampleCaption' : 'DocText'
      if (caption) return hasTextSibling(n) ? null : 'ExampleCaption'
      return layer === 'principles' && !size && inSection(n) ? 'DocText' : null
    }
    if (tag === 'div' || tag === 'span') {
      if (framed(n) || cls.some((c) => CLIPPED.test(c)) || announces(n) || inScene(n)) return null
      if (cls.includes('text-footnote')) return 'SpecLabel'
      if (!size || !quiet || !ownText(n)) return null
      if (cls.some((c) => OWN_SPACING.test(c))) return cls.includes('text-caption') ? 'ExampleCaption' : 'DocText'
      return explains && tag === 'div' ? (cls.includes('text-caption') ? 'SpecLabel' : 'DocText') : null
    }
    return null
  }
  const visit = (n) => {
    if (isElement(n)) {
      if (excluded(n.getStart(sf))) return
      const faded = fadesDocumentText(n)
      const use = faded ?? judge(n)
      if (use) {
        const shown = classesOf(n).filter((c) => (faded ? FAINT_COLOR.test(c) : HEADING_SIZE.test(c) || DOCUMENT_SIZE.test(c) || QUIET_COLOR.test(c) || LIST_STYLE.test(c) || DOCUMENT_CLASS.test(c) || OWN_SPACING.test(c) || (use === 'ExampleStack' && STACK_GAP.test(c))))
        hits.push({ pos: n.getStart(sf), token: `<${[tagOf(n), ...shown].join(' ')}>`, use, ...(faded && { note: `<${faded}> 的字色由文件樣式給,拿掉這個字色;要更淡的一句附註用 <ExampleCaption>` }) })
      }
    }
    ts.forEachChild(n, visit)
  }
  visit(sf)
  return hits
}
