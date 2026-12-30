/**
 * @internal — 浮層的開關由 DS 記,交給 Radix 的永遠是受控的值(消費者:`Popover`、`Dialog` 的 Root)。
 *
 * **開關只有一個主人,從頭到尾不換手。** 這兩個 Root 都要知道「現在開著嗎」,而 Radix 自己記的不外露。看情況才接手的話(常駐區有傳時我們記、沒傳時 Radix 記),
 * 換手那一刻兩份對不上:觸發鈕第一下打不開,或關掉之後自己跳出來。
 *
 * 記的那一支就是 Radix 自己的 `useControllableState`,對外行為因此跟 Radix 原樣:傳了 `open` → 照轉 `onOpenChange`、這裡不記;沒傳 → 這裡記,畫完才通知;
 * 中途換成另一種,開發時警告(`@radix-ui/react-use-controllable-state` 1.3.4 `dist/index.mjs`「Decide between using a controlled or uncontrolled value
 * for the lifetime of the component」)。`null` 算有傳(= 關著)。Radix 只有觸發鈕的「切換」會給 `true` → 同一次更新裡按兩下要抵銷,所以照切換記。
 * 不用 DS 的 `hooks/use-controllable.ts`:它當場通知,那一刻浮層還開著。
 *
 * 同樣把受控與非受控收成一個值、元件裡只剩一個主人:React Aria `useControlledState`(react-stately 3.52.0)、Base UI `useControlled`(@base-ui/utils 0.6.0)。
 */

import { useControllableState } from '@radix-ui/react-use-controllable-state'

export function useOpenState(prop: boolean | undefined, defaultOpen: boolean | undefined, onChange: ((open: boolean) => void) | undefined) {
  const [open, setOpen] = useControllableState({ prop, defaultProp: !!defaultOpen, onChange })
  return [!!open, (next: boolean) => setOpen((was) => next && !was)] as const
}
