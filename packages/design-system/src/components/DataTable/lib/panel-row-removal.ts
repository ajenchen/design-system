// @internal — 篩選面板與排序面板共用:刪掉一條條件 / 一個群組後,焦點交給誰。
//
// 規則住 ds-canonical/references/keyboard-model-canonical.md「鍵盤移除接力」(下一項 → 上一項 → 退路),順序判斷在 lib/collection-removal-focus.ts;
// 本檔只寫兩個面板的落點是哪一顆。
// 不用預設的 `data-collection-remove`:條件列裡的多選篩選值(Tag、頭像)也掛那個記號,一列就會有好幾個落點。
import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { focusAfterCollectionRemoval, relayDetachingItem } from '@/design-system/lib/collection-removal-focus'

const ROW = '[data-panel-row-remove]', GROUP = '[data-panel-group-removal-target]'
// 那一條的第一個欄位(「且 / 或」不算);空群組沒有欄位 = 它的「加入巢狀篩選」
const fieldBeside = (remove?: HTMLElement) => remove?.parentElement?.querySelector<HTMLElement>(remove.matches(ROW) ? ':scope > :not([data-panel-conjunction]) [role="combobox"]' : 'button:not(:disabled)')

/** 刪一條條件:落點 = 每一列的垃圾桶(`data-panel-row-remove`);刪光 → 新增那一顆。更新 state **之前**呼叫。 */
export function focusAfterPanelRowRemoval(list: HTMLElement | null, trigger: HTMLElement, addButton: HTMLElement | null): void {
  focusAfterCollectionRemoval(list, { removed: trigger, fallback: addButton, selector: ROW })
}

/** 移除空群組:每個群組一個落點 —— 第一條的垃圾桶,空群組 = 「移除空群組」(`data-panel-group-removal-target`);沒有別的群組 →「加入篩選器」。更新 state **之前**呼叫。 */
export function focusAfterPanelGroupRemoval(body: HTMLElement | null, trigger: HTMLElement, addButton: HTMLElement | null): void {
  focusAfterCollectionRemoval(body, { removed: trigger, fallback: addButton, selector: GROUP })
}

/**
 * 不是使用者自己刪的(套用存好的檢視、產品改了條件):掛在每一條、每一個群組、只有第二條才有的「且 / 或」上,它拿掉時焦點在它裡面、或在它打開的下拉裡 → 同一條順序。
 * 焦點原本在刪除鈕上才落在刪除鈕;在別的欄位上就落在那一條的欄位 —— 使用者沒有要刪,再按一下會刪錯。
 * 位置照拿掉之後的清單算:換了欄位、整列重畫的那一條(排序面板),或只有「且 / 或」不見(前一條拿掉、它變成第一條)= 它自己。
 */
export function usePanelRemovalRelay(ref: React.RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const item = ref.current, body = item?.closest<HTMLElement>('[data-popover-body]')
    if (!item || !body) return
    const group = item.closest<HTMLElement>('[data-panel-filter-group]')
    return () => {
      const onRemove = !!document.activeElement?.matches(ROW)
      const placeIn = (list: HTMLElement, self: HTMLElement, selector: string) => {
        const find = () => Array.from(list.querySelectorAll<HTMLElement>(selector))
        const before = find().filter((el) => self.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING)
        return () => {
          const now = find(), remove = now[before.filter((el) => el.isConnected).length] ?? now[now.length - 1]
          return (!onRemove && fieldBeside(remove)) || remove
        }
      }
      const inGroup = group && placeIn(group, item, ROW), inBody = placeIn(body, group ?? item, body.querySelector('[data-panel-filter-group]') ? GROUP : ROW)
      relayDetachingItem(item, [], body, () => (group?.isConnected
        ? inGroup?.() ?? group.lastElementChild?.querySelector<HTMLElement>('button')
        : inBody() ?? body.querySelector<HTMLElement>('[data-panel-add-row] button')) ?? null)
    }
  }, [ref])
}
