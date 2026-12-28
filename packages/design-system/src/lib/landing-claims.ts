/**
 * @internal — 自己會還焦點的容器 → 它要的落點。裡面的開啟者不見時,`lib/overlay-focus-return.ts` 的 `landingNear` 先問這裡,有登記就不往後找下一站。
 * 自己一支檔:`HoverCard` 只登記、不還焦點,放在 overlay-focus-return.ts,只登記也會帶進它的其他部分(壓縮後檔案檢視器多 0.33 kB、月曆多 0.16 kB)。
 *
 * 消費者:`components/DataTable/data-table.tsx`(格子)、`components/HoverCard/hover-card.tsx`(卡片 → 觸發點)、`lib/collection-removal-focus.ts`(手風琴的一段、思考塊收起 → 標題)。
 */
export const landingClaims = new WeakMap<Element, () => HTMLElement | null | undefined>()

/**
 * @internal 這個容器裡的開啟者不見時,落點由它決定、不往後找下一站(DataTable 的格:就地編輯結束,編輯器連同它的觸發鈕一起換回顯示的樣子 → 回那一格)。
 * 登記在容器節點上,節點卸載就放掉;`resolve` 回 null = 照平常找(`landingNear`)。
 */
export function claimLanding(container: Element, resolve: () => HTMLElement | null | undefined): void {
  landingClaims.set(container, resolve)
}
