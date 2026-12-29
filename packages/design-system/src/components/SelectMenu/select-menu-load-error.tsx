// @story-baseline: packages/design-system/src/components/SelectMenu/select-menu.stories.tsx#OptionStates
/**
 * @internal — 選單「選項載入失敗」那一列與它句中的「重試」(BL-978)。規則只住 select-menu-load-error.spec.md,這裡是實作。
 *
 * 一列訊息(跟「沒有選項」同一個 `MenuItem message`),句子裡的「重試」是句中連結(`<Button variant="link" inline>`)。
 * 住在這裡不在 select-menu.tsx:主檔已滿 `scripts/gates/static/code-quality-audit.mjs` 的 800 行(同 select-menu-keyboard.ts 搬家理由)。
 *
 * 焦點:訊息列不是選項,方向鍵走不到,「重試」是 Tab 的一格。按了之後這一列換成「載入選項中」、連結卸載 ——
 * 握著的焦點要回到進來之前的地方(搜尋框 / 清單),不然方向鍵與打字都沒有人接。
 */
// ── 消費的 SSOT ──
// - components/Menu/menu-item（MenuItem message）：跟「沒有選項」同一種訊息列
// - components/Button（variant="link" inline）：句中的「重試」
// - components/Command/command-empty-text、SelectMenu/select-menu-text：預設文字
// - spec: components/SelectMenu/select-menu-load-error.spec.md
import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { PlainMenuItem } from '@/design-system/components/Menu/menu-item'
import { Button } from '@/design-system/components/Button/button'
import { useEmptyText } from '@/design-system/components/Command/command-empty-text'
import { useSelectMenuText } from '@/design-system/components/SelectMenu/select-menu-text'

/** SelectMenu / Select / Combobox / PeoplePicker 的 `optionsError`。 */
export interface SelectMenuOptionsError {
  /** 按「重試」時呼叫:重抓選項,抓的期間傳 `optionsLoading`。選單不關、搜尋字不清。 */
  onRetry: () => void
  /** 換掉這一次的整句話;句子裡跟 `retryLabel` 相同的字是連結,沒有的話連結接在句尾。 */
  message?: string
  /** 換掉連結的字(預設「重試」)。 */
  retryLabel?: string
}

const RETRY_ATTR = 'data-options-retry'
/** 訊息列裡的「重試」。 */
export const RETRY_LINK_SELECTOR = `[${RETRY_ATTR}]`

/** 連結 → 焦點進來之前在哪(focus 事件的 relatedTarget;Tab 進來、滑鼠按進來都經過)。節點卸載就放掉。 */
const cameFrom = new WeakMap<Element, HTMLElement>()

function homeOf(link: Element): HTMLElement | null {
  const from = cameFrom.get(link)
  if (from?.isConnected) return from
  return link.closest('[cmdk-root]')?.querySelector<HTMLElement>('[cmdk-input], [cmdk-list]') ?? null
}

/** 焦點在「重試」上,而且是從浮層外面(觸發欄位內的搜尋框)進來的。 */
export function isRetryEnteredFromTrigger(content: HTMLElement | null): boolean {
  const link = content?.querySelector(RETRY_LINK_SELECTOR)
  return !!link && link.ownerDocument.activeElement === link && !content!.contains(homeOf(link))
}

/**
 * 清單寫著載入失敗時的 Tab:搜尋框 / 清單 → 「重試」;在「重試」上按 Shift+Tab → 回進來之前的地方。
 * 其他情況(在「重試」上再按 Tab、從搜尋框按 Shift+Tab、焦點在別的按鈕上)不接,照選單原本的 Tab 規則。回傳有沒有接手。
 */
export function routeTabToRetry(e: React.KeyboardEvent, content: HTMLElement | null): boolean {
  const link = content?.querySelector<HTMLElement>(RETRY_LINK_SELECTOR)
  if (!link || !(e.target instanceof Element)) return false
  const onLink = e.target === link
  const button = e.target.closest('button')
  if (!onLink && (e.shiftKey || (button && button !== e.currentTarget))) return false
  if (onLink && !e.shiftKey) return false
  const next = onLink ? homeOf(link) : link
  if (!next) return false
  e.preventDefault()
  e.stopPropagation() // Radix FocusScope 接著看到焦點在最後一格會再繞回第一格(它不看 defaultPrevented)
  next.focus()
  return true
}

/** 句子切成連結前、連結後兩段;句子裡沒有連結的字 → 接在句尾。 */
function splitAtRetry(sentence: string, retryLabel: string): [string, string] {
  const at = sentence.lastIndexOf(retryLabel)
  return at < 0 ? [`${sentence} `, ''] : [sentence.slice(0, at), sentence.slice(at + retryLabel.length)]
}

/** `CommandEmpty` 的 children:一列「選項載入失敗，請重試」。 */
export function SelectMenuLoadError({ error, size }: { error: SelectMenuOptionsError; size: 'sm' | 'md' | 'lg' }) {
  const { loadErrorText, retryLabel } = useSelectMenuText({ loadErrorText: error.message, retryLabel: error.retryLabel })
  const [before, after] = splitAtRetry(loadErrorText, retryLabel)
  const sentenceId = React.useId()
  const linkRef = React.useRef<HTMLButtonElement>(null)
  // 整句由 Command 根的播報區念一次(同「沒有選項」)
  useEmptyText(`${before}${retryLabel}${after}`)
  // 連結握著焦點時這一列被換掉(按了重試、或產品自己重抓成功)→ 焦點先回去。layout effect 的清理跑在節點移除之前;整個浮層收起時不搶(焦點由浮層還給觸發欄位)
  useLayoutEffect(() => {
    const link = linkRef.current
    return () => {
      if (!link || link.ownerDocument.activeElement !== link) return
      if (link.closest('[data-state]')?.getAttribute('data-state') === 'closed') return
      homeOf(link)?.focus()
    }
  }, [])
  return (
    <PlainMenuItem size={size} message id={sentenceId}>
      {before}
      <Button
        ref={linkRef} variant="link" inline
        className="pointer-events-auto" // 訊息列本身不接指標(pointer-events-none),只有這幾個字接
        aria-describedby={sentenceId}
        onFocus={(e) => { if (e.relatedTarget instanceof HTMLElement) cameFrom.set(e.currentTarget, e.relatedTarget) }}
        onClick={error.onRetry}
        {...{ [RETRY_ATTR]: '' }}
      >
        {retryLabel}
      </Button>
      {after}
    </PlainMenuItem>
  )
}
