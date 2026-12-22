/**
 * @internal — DS 內部共用(Button、FieldLabelAction;Chip assist 的「停用但說明原因」借用擋觸發的兩支),不從 root 出口轉出(gen-design-system-barrel 模組層 @internal 排除)。
 */

// ═══════════════════════════════════════════════════════════════════════════
// 可聚焦的停用 —— 「按了之後自己變停用:焦點留在原處」的唯一實作(2026-10-01 起住 Button 根層;2026-12-01 抽出,FieldLabelAction 共用)
// ═══════════════════════════════════════════════════════════════════════════
//
// 規則:ds-canonical/references/keyboard-model-canonical.md「按了之後自己變停用:焦點留在原處」。
// 根因:WHATWG「focus fixup rule」—— 握有焦點的元素被原生 `disabled` 時,焦點被重設到 viewport(= `<body>`)
// (https://github.com/whatwg/html/blob/92f248013013096b5a780afffd8377fb9a6eba87/source#L123634-L123645 "It might also happen to an input
// element when the element gets disabled.")。全 DS 一整族「按了之後自己變停用」都因此掉焦點:送出中 / 存檔後的送出鈕(N69)、分頁到頭、
// 縮放到極限、輪播到端點、加條件到上限、新對話、送出後輸入盒變空;2026-12-01 Field 標籤行的「重設」(按了之後值回預設、自己停用)同一族。
// 兩種情況不轉成原生 disabled,改 `aria-disabled="true"` + `data-disabled-focusable` + 擋掉觸發:
//   (1) 忙碌(Button `loading`)一律 —— React Aria isPending "disables press and hover events while retaining focusability"
//       (https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria-components/src/Button.tsx#L89-L93)、
//       Primer `aria-disabled={loading}` + `onClick={loading ? undefined : onClick}`(https://github.com/primer/react/blob/f2c075a5d4d0b51a279c39effa18226ad909929d/packages/react/src/Button/ButtonBase.tsx#L93-L127)、
//       Ant `if (innerLoading || mergedDisabled) { e.preventDefault(); return }` 且 `disabled={mergedDisabled}` 不含 loading
//       (https://github.com/ant-design/ant-design/blob/bde03c864b2e9feb7f86f86d8a4b4451f8aefa6a/components/button/Button.tsx#L293-L299、#L474);
//       反例誠實列出:MUI `disabled={disabled || loading}`(https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/Button/Button.js#L595)= DS 修前的寫法。
//   (2) `disabled` 在**握有焦點的那一刻**變 true —— 直到焦點離開才換回原生 disabled(之後 Shift+Tab 回不來,照 APG 慣例 1 離開 Tab 序);
//       沒有焦點時被停用的按鈕維持原生 disabled,Tab 序與過去完全相同。「只在握著焦點時才改用可聚焦停用」這個收窄是 AI 對 APG 兩條慣例
//       (https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/practices/keyboard-interface/keyboard-interface-practice.html#L394-L396、#L414-L416、#L434)
//       與 HTML 根因的綜合,不是任何一家的原文;機制本身(aria-disabled 可聚焦 + 擋觸發)有 Material Web soft-disabled
//       (https://github.com/material-components/material-web/blob/a6b2d2640b336e5d9fc73133a317e9173827ba95/button/internal/button.ts#L39-L48)、
//       Fluent `disabledFocusable`(https://github.com/microsoft/fluentui/blob/d27922755bebae866d9ffe86b7da44c27ec801ee/packages/react-components/react-button/library/src/components/Button/Button.types.ts#L34-L41)、
//       Ariakit `accessibleWhenDisabled`(https://github.com/ariakit/ariakit/blob/c87988effdff42edf4934ded906aa32ee3c04b66/packages/ariakit-react-components/src/focusable/focusable.tsx#L607-L627)的先例。
// 長相:`styles/base.css` 把 `disabled:` 變體擴成「原生 :disabled 或 [data-disabled-focusable]」;各元件自己的停用長相照用(Button 另在 class 層拿掉
// aria-disabled 那一組,見 button.tsx `withoutAriaDisabledLook`;FieldLabelAction 的停用長相看 `disabled` 本身,不看原生屬性)。
// 擋觸發:click 先 `preventDefault` + `stopPropagation`、不呼叫 consumer(Enter / 空白合成的 click 也走這條);`type="submit"` 保留 ——
// 隱含送出(在欄位按 Enter)時瀏覽器會對「沒有被原生停用的預設按鈕」派發 click,同一個 preventDefault 就取消送出
// (https://github.com/whatwg/html/blob/92f248013013096b5a780afffd8377fb9a6eba87/source#L64546-L64552)。不採 React Aria 把 type 換成 button 的做法:
// 依 HTML,表單沒有送出鈕且只有一個會擋隱含送出的欄位時,表單會由自己送出。
// consumer 的 handler:會啟動動作的(click / 鍵盤 / 按下放開)在這個狀態一律不轉呼叫;只保留焦點與滑過類(Tooltip 要靠 onPointerMove 才會開 ——
// Radix Tooltip 在 pointermove 開啟,`@radix-ui/react-tooltip` dist/index.mjs:184)。

import * as React from 'react'

const PRESERVED_WHILE_DISABLED = new Set([
  'onFocus', 'onBlur', 'onFocusCapture', 'onBlurCapture',
  'onPointerEnter', 'onPointerLeave', 'onPointerOver', 'onPointerOut', 'onPointerMove',
  'onMouseEnter', 'onMouseLeave', 'onMouseOver', 'onMouseOut', 'onMouseMove',
])

/** 可聚焦的停用時拿掉 consumer 會啟動動作的 handler(焦點與滑過類保留) */
export function stripActivationHandlers<P extends Record<string, unknown>>(props: P): P {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(props)) {
    if (/^on[A-Z]/.test(key) && typeof value === 'function' && !PRESERVED_WHILE_DISABLED.has(key)) continue
    out[key] = value
  }
  return out as P
}

/** 可聚焦的停用時接在 onClick / onDoubleClick:擋掉觸發(含 Enter / 空白合成的 click、表單隱含送出派來的 click) */
export const blockActivation = (e: React.SyntheticEvent) => { e.preventDefault(); e.stopPropagation() }

/**
 * 此刻要不要用可聚焦的停用。`busy` = 忙碌一律;`disabled` 只在握有焦點時。`enabled: false` = 這個元素不適用(例:Button `asChild`)。
 * 回傳的 `onFocus` / `onBlur` 要接在元素的同名事件上(握有焦點與否只在這兩個事件更新;下一次 render 就換回原生 disabled)。
 */
export function useFocusableDisabled({ disabled, busy = false, enabled = true }: { disabled: boolean; busy?: boolean; enabled?: boolean }): {
  focusableDisabled: boolean
  /** 原生 `disabled` 該給的值 */
  nativeDisabled: boolean
  onFocus: () => void
  onBlur: () => void
} {
  const [holdsFocus, setHoldsFocus] = React.useState(false)
  const focusableDisabled = enabled && (busy || (disabled && holdsFocus))
  return {
    focusableDisabled,
    nativeDisabled: focusableDisabled ? false : (disabled || busy),
    onFocus: React.useCallback(() => setHoldsFocus(true), []),
    onBlur: React.useCallback(() => setHoldsFocus(false), []),
  }
}

/**
 * 「上一張 / 下一張」到端點那一顆的外層(Carousel、FileViewer 共用):停用就收起、不擋點擊;
 * 握著焦點時被停用的(上面的可聚焦停用),滑鼠按到底的照舊立刻收起(沒有鍵盤框可看),
 * 鍵盤按到底的留著,讓焦點框看得見(WCAG 2.4.7),焦點離開才收。
 */
export const HIDE_AT_END_UNLESS_KEYBOARD = [
  '[&:has(button:disabled)]:opacity-0 [&:has(button:disabled)]:pointer-events-none',
  '[&:has(button[data-disabled-focusable]:not(:focus-visible))]:opacity-0 [&:has(button[data-disabled-focusable]:not(:focus-visible))]:pointer-events-none',
].join(' ')
