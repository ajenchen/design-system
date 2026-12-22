// @internal — 篩選面板與排序面板共用:刪掉一條條件 / 一個群組後,焦點交給誰。
//
// 規則住 ds-canonical/references/keyboard-model-canonical.md「鍵盤移除接力」(下一項 → 上一項 → 退路),順序判斷在 lib/collection-removal-focus.ts;
// 本檔只寫兩個面板的落點是哪一顆。
// 不用預設的 `data-collection-remove`:條件列裡的多選篩選值(Tag、頭像)也掛那個記號,一列就會有好幾個落點。
import { focusAfterCollectionRemoval } from '@/design-system/lib/collection-removal-focus'

/** 刪一條條件:落點 = 每一列的垃圾桶(`data-panel-row-remove`);刪光 → 新增那一顆。更新 state **之前**呼叫。 */
export function focusAfterPanelRowRemoval(list: HTMLElement | null, trigger: HTMLElement, addButton: HTMLElement | null): void {
  focusAfterCollectionRemoval(list, { removed: trigger, fallback: addButton, selector: '[data-panel-row-remove]' })
}

/** 移除空群組:每個群組一個落點 —— 第一條的垃圾桶,空群組 = 「移除空群組」(`data-panel-group-removal-target`);沒有別的群組 →「加入篩選器」。更新 state **之前**呼叫。 */
export function focusAfterPanelGroupRemoval(body: HTMLElement | null, trigger: HTMLElement, addButton: HTMLElement | null): void {
  focusAfterCollectionRemoval(body, { removed: trigger, fallback: addButton, selector: '[data-panel-group-removal-target]' })
}
