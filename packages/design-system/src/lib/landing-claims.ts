/**
 * @internal — 自己會還焦點的容器 → 它要的落點。裡面的開啟者不見時,`lib/overlay-focus-return.ts` 的 `landingNear` 先問這裡,有登記就不往後找下一站。
 *
 * 消費者:`components/DataTable/data-table.tsx`(格子)。滑過才開的卡片(`HoverCard`)自己記觸發點、自己還(`noteCardOpener`),不登記在這裡。
 * 消費者:`components/DataTable/data-table.tsx`(格子)、`components/HoverCard/hover-card.tsx`(卡片 → 觸發點)。
 */
export const landingClaims = new WeakMap<Element, () => HTMLElement | null | undefined>()

/**
 * @internal 這個容器裡的開啟者不見時,落點由它決定、不往後找下一站(DataTable 的格:就地編輯結束,編輯器連同它的觸發鈕一起換回顯示的樣子 → 回那一格)。
 * 登記在容器節點上,節點卸載就放掉;`resolve` 回 null = 照平常找(`landingNear`)。
 */
export function claimLanding(container: Element, resolve: () => HTMLElement | null | undefined): void {
  landingClaims.set(container, resolve)
}
