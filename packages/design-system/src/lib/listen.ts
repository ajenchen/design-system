/**
 * @internal
 * 在同一個對象上掛幾種事件(用空白隔開),回傳拆掉它們的函式。掛與拆用同一份設定,不會拆錯;不傳設定 = 捕捉階段。
 * `mouseleave`、`mouseenter` 不冒泡,捕捉階段會連裡面元素的也收到,要自己傳 `false`。
 */
export function listen<E extends Event>(target: EventTarget | null | undefined, types: string, handler: (event: E) => void, options: AddEventListenerOptions | boolean = true): () => void {
  const names = types.split(' ')
  for (const name of names) target?.addEventListener(name, handler as EventListener, options)
  return () => { for (const name of names) target?.removeEventListener(name, handler as EventListener, options) }
}
