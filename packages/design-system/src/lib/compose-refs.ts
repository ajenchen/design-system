/**
 * @internal — 「自己也要用、又要交給 consumer」的 ref 合流的唯一實作(2026-12-22,BL-295;之前 DS 有 46 處各自手寫)。
 *
 * 為什麼要一份:React 19 的 callback ref 可以回傳清理函式,拿掉元素時 React 呼叫它、不再呼叫 `ref(null)`
 * (https://react.dev/blog/2024/12/05/react-19#cleanup-functions-for-refs)。手寫的轉交把回傳值丟掉,
 * consumer 的清理函式就永遠不會跑、改成收到一次沒預期的 `null`。
 * 直接用 Radix 那一份(https://github.com/radix-ui/primitives/blob/main/packages/react/compose-refs/src/compose-refs.tsx):
 * DS 用到的 Radix 元件本來就都帶著它,自己再寫一份等於帶兩份一樣的(BL-1365)。它的行為:
 * 有任何一個 ref 回傳清理函式,合流後的 ref 也回傳一個 —— 該清理的清理、其餘收到 `null`;都沒有就不回傳(React 18 照舊收 `null`)。
 * 順序 = 參數順序:自己的放前面,consumer 的 ref 被呼叫時元件內部已經拿到元素。
 * `useComposedRefs`:任何一個 ref 換了才換一支(換的時候 React 先收回舊的、再交給新的)。
 */

import type * as React from 'react'
import * as Radix from '@radix-ui/react-compose-refs'

// 用常數接出來、不直接轉出口:產生根入口的工具不跟外部套件的轉出口
export const composeRefs = Radix.composeRefs
export const useComposedRefs = Radix.useComposedRefs

export type ComposableRef<T> = React.Ref<T> | ((node: T | null) => void) | undefined
