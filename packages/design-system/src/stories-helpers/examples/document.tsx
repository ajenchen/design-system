// @story-baseline-allow: 說明頁自己的排版小工具(標題、說明、表格、規格標註),不是產品元件,沒有可對照的範例;樣子的正本是 stories-helpers/document.css(複查 2026-12-22)
import * as React from 'react'
import { cn } from '@/lib/utils'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'

/**
 * 說明頁的內文、清單、表格(2026-12-22,user「一律全部換成文件樣式，確保樣式SSOT」)。
 * 展示 / 設計原則 / 設計規格頁裡「給讀者看的說明」一律用這裡與 section-heading.tsx / tutorial-page.tsx 的零件,各頁不自己寫 class。
 *
 * ── 消費的 SSOT ──
 * - 樣子:stories-helpers/document.css(文件樣式的唯一正本),這裡只套樣式名
 * - 表格與程式碼區塊的橫向捲動:components/ScrollArea(捲得動時才是鍵盤停點,由 ScrollArea 量)
 */

/** 一段說明文字。 */
export function DocText({ children }: { children: React.ReactNode }) {
  return <p className="document-text">{children}</p>
}

export interface DocListProps {
  /** 有先後順序(步驟)→ `true`,用編號。 */
  ordered?: boolean
  children: React.ReactNode
}

/** 說明用的清單;子節點直接寫 `<li>`。 */
export function DocList({ ordered, children }: DocListProps) {
  const Tag = ordered ? 'ol' : 'ul'
  return <Tag className="document-list">{children}</Tag>
}

export interface DocPreProps {
  /** 念給讀屏聽的名稱(捲得動時它是一個停點);同一頁有兩塊以上時給。 */
  'aria-label'?: string
  /** 多行程式碼,或用縮排表示階層的純文字結構。 */
  children: React.ReactNode
}

/** 一塊程式碼或純文字結構:換行與縮排照原文,放不下時橫向捲動。 */
export function DocPre({ children, 'aria-label': ariaLabel }: DocPreProps) {
  return (
    <ScrollArea aria-label={ariaLabel} background="muted" className="document-pre-frame">
      <pre className="document-pre-text">{children}</pre>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  )
}

export interface DocDetailsProps {
  /** 開關上的字。 */
  summary: React.ReactNode
  children: React.ReactNode
}

/** 收合的補充內容(完整屬性表、實際 class 之類),點開才看得到。 */
export function DocDetails({ summary, children }: DocDetailsProps) {
  return (
    <details>
      <summary className="document-summary">{summary}</summary>
      <div className="document-flow document-gap">{children}</div>
    </details>
  )
}

export interface DocTableProps {
  /** 表格的名稱(捲得動時念給讀屏聽);同一頁有兩張以上的表時給。 */
  'aria-label'?: string
  /** 格子裡放的是元件範例(例:狀態 × 尺寸的對照)→ `middle`,標籤跟元件上下置中;說明文字的表用預設。 */
  align?: 'top' | 'middle'
  /** 表格後面的底色,同 ScrollArea 的 `background`。預設 `canvas`(說明頁的底);表格放在別的底色上(深色示範區、卡片)→ `none`。 */
  background?: React.ComponentProps<typeof ScrollArea>['background'] | 'none'
  /** `<thead>` / `<tbody>`,格子用 `Th` / `Td`。 */
  children: React.ReactNode
}

/** 說明用的表格:外框、格線、放不下時橫向捲動都在這裡,各頁不再包 ScrollArea。 */
export function DocTable({ align = 'top', background = 'canvas', children, 'aria-label': ariaLabel }: DocTableProps) {
  return (
    <ScrollArea aria-label={ariaLabel} background={background === 'none' ? undefined : background} className="document-table-frame">
      <table aria-label={ariaLabel} className={cn('document-table', align === 'middle' && '[&>*>tr>*]:align-middle')}>{children}</table>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  )
}

export interface WideFigureProps {
  /** 讀屏用的名稱,例:「720px 寬的容器」。 */
  'aria-label': string
  children: React.ReactNode
}

/**
 * 寬度本身就是示範內容、不能縮的圖或控制列:放不下時只有這一塊橫向捲動,整頁不會被撐寬(同 `DocTable` 的做法)。
 * 能跟著窄的示範不用它,直接寫 `max-w-full` 或換行。
 * 內容四周留 4px 再用負外距收回:捲動區會裁切,不留的話鍵盤焦點框會被切掉;放得下時畫面跟沒包一樣。
 */
export function WideFigure({ children, 'aria-label': ariaLabel }: WideFigureProps) {
  return (
    <div className="flex min-w-0 max-w-full flex-col">
      <ScrollArea aria-label={ariaLabel} className="document-wide-frame">
        <div className="document-wide-content">{children}</div>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
    </div>
  )
}

export interface DocCellProps extends React.TdHTMLAttributes<HTMLTableCellElement> {
  /** token 名、class、程式碼。 */
  mono?: boolean
}

/** 表格的內容格。`mono` 不斷行:瀏覽器會在「-」後面換行,token 名被拆開就讀不出是同一個名字(同 src/globals.css 對 `<code>` 的規則)。 */
export const Td = ({ mono, className, ...rest }: DocCellProps) => <td className={cn(mono && 'font-mono whitespace-nowrap', className)} {...rest} />

/** 表格的標題格。 */
export const Th = ({ className, ...rest }: React.ThHTMLAttributes<HTMLTableCellElement>) => <th className={cn('whitespace-nowrap', className)} {...rest} />
