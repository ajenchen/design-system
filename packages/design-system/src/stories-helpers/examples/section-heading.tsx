// @story-baseline-allow: 說明頁自己的排版小工具(標題、說明、表格、規格標註),不是產品元件,沒有可對照的範例;樣子的正本是 stories-helpers/document.css(複查 2026-12-22)
import * as React from 'react'
import { cn } from '@/lib/utils'

// 說明頁的標題與說明(2026-12-11 BL-024 DT6 由 ./tutorial-page.tsx 搬出;tutorial-page 照舊轉出)。
// 本檔只匯入 react 與 cn:元件資料夾裡非 story 的 `_*.tsx`(例:Field/_field-contract-probes.tsx)匯入它時,
// tsc 只多替這一支產型別宣告,不會把 tutorial-page 與它匯入的 storybook 套件一起帶進套件(同 Field/_demo-reading-context.tsx 檔頭的顧慮)。
//
// ── 消費的 SSOT ──
// - 樣子(字級 / 粗細 / 顏色 / 最寬 / 上下距):stories-helpers/document.css(文件樣式的唯一正本),這裡只套樣式名
// - 階層:標題 1 = 頁名、標題 2 = 段落、標題 3 = 規則與小標;範例嵌進自動文件頁時各往下一級(範例名稱本身是標題 2)

/** 文件標題的級數,跟 h1–h4 同一個數字。 */
export type DocumentLevel = 1 | 2 | 3 | 4

/** 目前所在位置上面那個標題的級數。單頁 = 1(頁名);自動文件頁由 .storybook/preview.tsx 給 2(範例名稱)。 */
const ParentLevel = React.createContext<DocumentLevel>(1)

/** 告訴裡面的說明:上面那個標題是幾級。 */
export function DocumentLevelProvider({ level, children }: { level: DocumentLevel; children: React.ReactNode }) {
  return <ParentLevel.Provider value={level}>{children}</ParentLevel.Provider>
}

/** 上面那個標題的級數,照原樣往下傳(沒有自己標題的一段用)。 */
export const useParentLevel = (): DocumentLevel => React.useContext(ParentLevel)

const clampLevel = (n: number) => Math.min(4, n) as DocumentLevel

/** 段落標題的級數:上一級的下一級(單頁 2、文件頁 3)。 */
export const useSectionLevel = (): DocumentLevel => clampLevel(React.useContext(ParentLevel) + 1)

/** 規則標題與小標的級數:不比標題 3 大(單頁沒有段落時也是 3),在段落底下就再往下一級。 */
export const useRuleLevel = (): DocumentLevel => clampLevel(Math.max(3, React.useContext(ParentLevel) + 1))

const HEADING_CLASS: Record<DocumentLevel, string> = {
  1: 'document-h1',
  2: 'document-h2',
  3: 'document-h3',
  4: 'document-h4',
}

export interface DocumentHeadingProps extends React.HTMLAttributes<HTMLHeadingElement> {
  level: DocumentLevel
}

/** 文件標題:標籤與樣子都由級數決定,兩個不會對不上。 */
export const DocumentHeading = React.forwardRef<HTMLHeadingElement, DocumentHeadingProps>(function DocumentHeading({ level, className, ...rest }, ref) {
  const Tag = `h${level}` as 'h1' | 'h2' | 'h3' | 'h4'
  return <Tag ref={ref} className={cn(HEADING_CLASS[level], className)} {...rest} />
})

/** 規則標題、展示頁的範例小標、設計規格頁的 `H3` 都是這一個。 */
export const SectionTitle = React.forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement>>(function SectionTitle(props, ref) {
  return <DocumentHeading ref={ref} level={useRuleLevel()} {...props} />
})

/** 標題底下的說明 = 文件內文。 */
export const SectionDescription = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(function SectionDescription({ className, ...rest }, ref) {
  return <p ref={ref} className={cn('document-text', className)} {...rest} />
})
