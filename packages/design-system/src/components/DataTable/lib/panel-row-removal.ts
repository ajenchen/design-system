// @internal — 篩選面板與排序面板共用:一條條件、一個群組不見了(使用者按刪除、套用存好的檢視、產品改了條件),焦點交給誰。
//
// 規則住 ds-canonical/references/keyboard-model-canonical.md「鍵盤移除接力」(下一項 → 上一項 → 退路),搬焦點在 lib/collection-removal-focus.ts;
// 本檔只寫兩個面板的落點是哪一顆。
// 不用預設的 `data-collection-remove`:條件列裡的多選篩選值(Tag、頭像)也掛那個記號,一列就會有好幾個落點。
import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { orderBeforeRemoval, relayDetachingItem } from '@/design-system/lib/collection-removal-focus'

/** 每一條一個(垃圾桶) / 每個群組一個(第一條的垃圾桶,空群組 =「移除空群組」) */
const ROW = '[data-panel-row-remove]', GROUP = '[data-panel-group-removal-target]', BOX = '[data-panel-filter-group]'

/**
 * 掛在每一條、每一個群組、只有第二條才有的「且 / 或」上:它拿掉時焦點在它裡面、或在它打開的下拉裡 → 下一條 → 上一條 → 刪光 =「加篩選 / 加排序」;
 * 巢狀只在同一個群組裡接,群組刪光 = 它的「加入巢狀篩選」。
 * 焦點原本在刪除鈕上才落在刪除鈕;在別的欄位上就落在那一條的第一個欄位(「且 / 或」不算,空群組沒有欄位 = 它的「加入巢狀篩選」)—— 使用者沒有要刪,再按一下會刪錯。
 * 位置照拿掉之後的清單算:換了欄位、整列重畫的那一條(排序面板),或只有「且 / 或」不見(前一條拿掉、它變成第一條)= 它自己;
 * 整份換了編號、原本的一條都不剩 = 原本排第幾就第幾。
 */
export function usePanelRemovalRelay(ref: React.RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const item = ref.current, body = item?.closest<HTMLElement>('[data-popover-body]')
    if (!item || !body) return
    const box = item.closest<HTMLElement>(BOX)
    return () => {
      const onRemove = document.activeElement?.matches(`${ROW},${GROUP}`)
      const spotIn = (list: Element, self: HTMLElement, selector: string) => {
        const find = () => Array.from(list.querySelectorAll<HTMLElement>(selector))
        const order = orderBeforeRemoval(list, self.querySelector<HTMLElement>(selector) ?? self.parentElement?.querySelector<HTMLElement>(selector) ?? self, find)()
        // 前面的可能已經先拆掉了:從自己數到最後,剩下的就是前面的
        const before = order.slice(0, order.length - order.filter((el) => el.isConnected && !(self.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING)).length)
        return () => {
          const now = find()
          return now[order.some((el) => el.isConnected) ? before.filter((el) => el.isConnected).length : before.length] ?? now[now.length - 1]
        }
      }
      const inBox = box && spotIn(box, item, ROW), inBody = spotIn(body, box ?? item, body.querySelector(BOX) ? GROUP : ROW)
      relayDetachingItem(item, () => [], body, () => {
        const list = box?.isConnected ? box.lastElementChild : body.querySelector('[data-panel-add-row]')
        const remove = (box?.isConnected ? inBox : inBody)?.()
        const field = !onRemove && remove?.parentElement?.querySelector<HTMLElement>(remove.matches(ROW) ? ':scope > :not([data-panel-conjunction]) [role="combobox"]' : 'button:not(:disabled)')
        return field || (remove ?? list?.querySelector('button') ?? null)
      }, { preventScroll: !onRemove })
    }
  }, [ref])
}
