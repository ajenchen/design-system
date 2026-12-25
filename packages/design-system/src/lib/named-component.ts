/**
 * @internal
 * 給元件寫 `displayName`,而且打包工具丟得掉用不到的那幾支。
 *
 * 分開寫一行 `X.displayName = "X"` 會讓打包工具不敢丟 X(那一行算副作用),只用到同檔另一支的產品也整支帶著走。
 * 呼叫端兩層都要標 `@__PURE__`(= 沒有副作用):見 `patterns/element-anatomy/item-anatomy.tsx`、`components/Field/field.tsx`。
 */
export function named<T extends { displayName?: string }>(displayName: string, component: T): T {
  component.displayName = displayName
  return component
}
