import * as React from 'react'
import LinkTo from '@storybook/addon-links/react'
import { cn } from '@/lib/utils'
import { CaptionedExamples, type CaptionedExamplesProps } from './example-captions'
import { DocumentHeading, DocumentLevelProvider, SectionTitle, SectionDescription, useParentLevel, useSectionLevel, type DocumentLevel } from './section-heading'

/**
 * 教學頁的共用版面(2026-10-14):頁 → 段落 → 規則 → 範例。全 DS 的教學頁(設計原則頁 `*.principles.stories.tsx`,
 * 以及 Patterns / Tokens 文件頁裡的教學框)一律由這支組成,各頁不再自抄 Section / Rule。
 *
 * ── 消費的 SSOT ──
 * - 文字、標題、清單、連結與它們的上下距:stories-helpers/document.css(文件樣式的唯一正本),這裡只套樣式名、不寫數值
 *   (user 2026-12-22「一律全部換成文件樣式，確保樣式SSOT」;取代 2026-10-07 / 10-27 / 11-11 / 11-12 對說明頁標題與間距的決定,
 *   原話 → ds-canonical/skills/design-system-audit/references/historical-bugs.md「規格搬出的經過原文」)
 * - 標題幾級:./section-heading.tsx(單頁:第一層 = 標題 2、段落裡的規則 = 標題 3;嵌進自動文件頁時各往下一級)
 * - 範例彼此的距離:layoutSpace.spec.md 規則 3(loose),由 `CaptionedExamples` 與 `ExampleSection` 擁有 —— 那是範例的排法,不是文件文字
 *
 * 寬度(2026-11-05,BA-tutorial-width):說明文字最寬由文件樣式決定;頁根不設寬、各頁不自訂(`TutorialPage` 不收 className),
 * 要限寬的是範例 —— 規則的範例區 = `createTutorialRule({ examplesClassName })`,規則外的示範塊 = 自己容器的 class。
 *
 * 「使用指引」(UsageGuidance)固定三段(2026-10-20 user「你提的問題可以都照你建議」核准 T4 甲):
 * 何時用 / 何時不用 / 和相近元件怎麼選,依序、各一段,段名只寫在這裡(`UsageSection kind`)。
 *
 * 用法:
 *   const TutorialRule = createTutorialRule({ examples: true, layout: 'wrap' })   // 每頁一行
 *   <TutorialPage>
 *     <UsageSection kind="whenNot">
 *       <TutorialRule title="❌ …" note="…">{範例}<ExampleCaption warn>↑ …</ExampleCaption></TutorialRule>
 *     </UsageSection>
 *   </TutorialPage>
 * 規則的內容是範例 → `examples: true`(範例區走 CaptionedExamples,說明 = ExampleCaption 自動併組);是一段文字 / 清單 → 不給。
 *
 * 機械:`scripts/gates/static/tutorial-page-invariant.mjs`(教學頁沒用本支、自抄 Section / Rule、手寫段落 / 規則間距、頁根自帶寬度 → 紅)。
 */

export { DocDetails, DocPre, DocText, DocTable, Td, Th } from './document'
export { DocList as TutorialList, type DocListProps as TutorialListProps } from './document'
export { SectionTitle, SectionDescription } from './section-heading'

export interface TutorialPageProps {
  children: React.ReactNode
}

/** 一則 story 的教學頁根節點。不收 className:間距、字級、寬度都由文件樣式決定。 */
export function TutorialPage({ children }: TutorialPageProps) {
  return (
    <div data-tutorial-page="" className="document-flow">
      {children}
    </div>
  )
}

export interface TutorialSectionProps {
  title: React.ReactNode
  children: React.ReactNode
}

/** 段落:標題 + 底下的規則 / 文字 / 表格。 */
export function TutorialSection({ title, children }: TutorialSectionProps) {
  const level = useSectionLevel()
  return (
    <section data-tutorial-section="" data-document-level={level} className="document-flow">
      <DocumentHeading level={level}>{title}</DocumentHeading>
      <DocumentLevelProvider level={level}>{children}</DocumentLevelProvider>
    </section>
  )
}

/**
 * 「使用指引」三段的段名(T4 甲,2026-10-20 核准)。順序即頁面順序;全 repo 只有這裡寫段名。
 * 世界級對照見 category-templates.md「Principles canonical」的 Universal core 表。(來源:https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/spin/index.en-US.md#L12)
 */
export const USAGE_SECTION_TITLES = {
  when: '何時用',
  whenNot: '何時不用',
  siblings: '和相近元件怎麼選',
} as const

export interface UsageSectionProps {
  kind: keyof typeof USAGE_SECTION_TITLES
  children: React.ReactNode
}

/** 「使用指引」的一段:就是 TutorialSection,段名由 `kind` 決定(各頁不手寫段名)。 */
export function UsageSection({ kind, children }: UsageSectionProps) {
  return <TutorialSection title={USAGE_SECTION_TITLES[kind]}>{children}</TutorialSection>
}

export interface StoryLinkProps {
  /** Storybook 的 story 標題(例:`Design System/Components/Tabs/展示`) */
  kind: string
  /** 該頁的 story 名稱 */
  name: string
  children: React.ReactNode
}

/** 教學頁裡跳到別則 story 的連結。 */
export function StoryLink({ kind, name, children }: StoryLinkProps) {
  // LinkTo 的型別不收 className,樣子由外層的 document-inline 給裡面的 <a>
  return (
    <span className="document-inline">
      <LinkTo kind={kind} name={name}>{children}</LinkTo>
    </span>
  )
}

export interface ExampleStackProps extends React.HTMLAttributes<HTMLDivElement> {
  /** 視窗這麼寬起改成左右並排(兩則對照著看);更窄時照樣上下疊。不給 = 一律上下疊。 */
  sideBySideFrom?: keyof typeof SIDE_BY_SIDE
}

/**
 * 一頁多則有標題的範例上下疊(展示頁 / 設計規格頁)。子節點是 `ExampleSection` 或「小標 + 內容」的區塊,每一則上方 = 小標那一級的標題距離。
 * `className` 只放寬度 / 對齊。
 */
export function ExampleStack({ className, sideBySideFrom, ...rest }: ExampleStackProps) {
  return <div data-example-stack="" className={cn('document-flow', STACK_GAP[useSectionLevel()], sideBySideFrom && SIDE_BY_SIDE[sideBySideFrom], className)} {...rest} />
}

/** 並排時:上緣對齊、左右相距 loose,不再留小標上方的距離。 */
const SIDE_BY_SIDE = {
  md: 'md:flex-row md:items-start md:gap-[var(--layout-space-loose)] md:*:mt-0!',
  lg: 'lg:flex-row lg:items-start lg:gap-[var(--layout-space-loose)] lg:*:mt-0!',
} as const

/** 一則範例的上方 = 它的小標那一級的標題距離。 */
const STACK_GAP: Record<DocumentLevel, string> = {
  1: '[&>:where(*+*)]:document-gap-h1',
  2: '[&>:where(*+*)]:document-gap-h2',
  3: '[&>:where(*+*)]:document-gap-h3',
  4: '[&>:where(*+*)]:document-gap-h4',
}

export type ExampleSectionProps = Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> & {
  /** 底下是文字 / 清單(段落)→ `true`:內容之間也照文件的塊距。不給 = 範例,範例之間 loose。 */
  paragraph?: boolean
} & (
    | { title: React.ReactNode; description?: React.ReactNode }
    /** 沒有小標的一段「說明 + 內容」:說明必給。 */
    | { title?: undefined; description: React.ReactNode }
  )

/**
 * 內容每一塊各包一層:直向的 flex 會把按鈕、標籤這類元件拉成滿寬,包一層就照它自己的寬度(表格、欄位照樣撐滿),各頁不用自己包 div。
 * 裡面又是一段有小標的範例時不包 —— 它的上方距離要由外層直接看到標題級數才給得出來。
 */
const contentBlocks = (children: React.ReactNode) =>
  React.Children.toArray(children).map((child, index) =>
    React.isValidElement(child) && (child.type === ExampleSection || child.type === ExampleStack)
      ? child
      // empty:hidden:關著的對話框這類什麼都不畫的,不佔一段距離
      : <div key={React.isValidElement(child) ? child.key : index} className="empty:hidden">{child}</div>,
  )

/**
 * 範例區段:小標 + 說明 + 內容。展示頁 / 原則頁 / 設計規格頁裡「(小標 +)說明 + 一塊範例」一律用這支;
 * `TutorialRule` 就是它加上範例區。
 */
export function ExampleSection({ title, description, paragraph, className, children, ...rest }: ExampleSectionProps) {
  const level = useSectionLevel()
  const parentLevel = useParentLevel()
  return (
    <div
      data-example-section=""
      data-document-level={title ? level : undefined}
      // 第一塊內容離標題區照文件的塊距,第二塊起是範例之間的 loose
      className={cn('document-flow', !paragraph && '[&>:where(:nth-child(n+3))]:mt-[var(--layout-space-loose)]', className)}
      {...rest}
    >
      <div className="document-flow">
        {title && <SectionTitle>{title}</SectionTitle>}
        {description && <SectionDescription>{description}</SectionDescription>}
      </div>
      <DocumentLevelProvider level={title ? level : parentLevel}>{contentBlocks(children)}</DocumentLevelProvider>
    </div>
  )
}

export interface TutorialRuleOptions {
  /**
   * 規則的內容是範例區 → `true`:走 `CaptionedExamples`,範例的說明一律是 `ExampleCaption`(自動與它說的範例併組);
   * 不給 → 規則內容是一段文字 / 清單,子節點照順序以文件的塊距排。
   */
  examples?: boolean
  /** 範例區版面(CaptionedExamples 的 layout)。 */
  layout?: CaptionedExamplesProps['layout']
  /** 範例區的範例維持自然寬度(CaptionedExamples 的 naturalWidth)。 */
  naturalWidth?: boolean
  /** 範例區的寬度限制 / 對齊(例:`max-w-md`、`items-center`);間距由 CaptionedExamples 擁有。整頁不設寬,範例要限寬就寫在這裡。 */
  examplesClassName?: string
}

export interface TutorialRuleProps {
  title: React.ReactNode
  note?: React.ReactNode
  /** 同 `ExampleSection` 的 `paragraph`。預設跟著 `examples`:有範例區 = 範例、沒有 = 文字。 */
  paragraph?: boolean
  children?: React.ReactNode
}

/** 每頁一次:依該頁的說明元件與範例區版面,產出這一頁的 `TutorialRule`。在 module 層呼叫(不要寫在 render 裡)。 */
export function createTutorialRule({
  examples = false,
  layout,
  naturalWidth,
  examplesClassName,
}: TutorialRuleOptions = {}) {
  function TutorialRule({ title, note, paragraph = !examples, children }: TutorialRuleProps) {
    // 真的會畫出來的子節點(null / false / undefined 不算):React.Children.count 把空節點也算進去
    // (react.dev Children.count「Empty nodes (null, undefined, and Booleans) … count as individual nodes」),
    // 只靠它判斷「有沒有範例」會在沒有範例時多畫一段空的範例區、規則之間多出一段空白(2026-10-20 T13)
    const items = React.Children.toArray(children)
    return (
      <ExampleSection data-tutorial-rule="" title={title} description={note} paragraph={paragraph}>
        {/* 只有標題 + 說明的規則不畫空的範例區(否則多一段空白) */}
        {items.length === 0 ? null : examples ? (
          <CaptionedExamples layout={layout} naturalWidth={naturalWidth} className={examplesClassName}>
            {items}
          </CaptionedExamples>
        ) : (
          <div className="document-flow">{items}</div>
        )}
      </ExampleSection>
    )
  }
  return TutorialRule
}
