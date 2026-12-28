/**
 * 內部檔(`@internal`,元件的出口不帶它)。這個標記刻意不寫在行首:`switchVariants` 經 `switch.tsx` 照舊公開,寫在行首會連它一起收掉。
 * 開關的長相(軌道 + 圓 + 勾),唯一一份(2026-12-22,BL-791;與 `../Checkbox/checkbox-box.tsx` 同一種拆法)。
 * `switch.tsx` 真的開關用這裡的 class,Radix 管狀態與鍵盤;`SwitchIndicatorTrack` 是選單列尾的狀態指示(`Menu/menu-item.tsx`),
 * 看得見的節點跟 Radix 停在同一個狀態時一樣,少的是表單用的隱形 `<input>` 與 `value`;只有畫面(aria-hidden + inert)。
 */
// ── 消費的 SSOT ──
// - 色:語意 token(primary / border);圖示:lucide Check;整塊不可互動:lib/inert.ts
// - 設計規則:./switch.spec.md
import type * as React from 'react'
import { Check } from 'lucide-react'
import { cva } from 'class-variance-authority'
import { cn } from '@/lib/utils'
import { INERT_SPREAD } from '@/design-system/lib/inert'

type SwitchSize = 'sm' | 'md' | 'lg'

export const switchVariants = /* @__PURE__ */ cva(
  [
    'group peer inline-flex shrink-0 cursor-pointer items-center rounded-full',
    // @hover-transition-allow: 這條過渡的主人是 checked ↔ unchecked 的狀態切換,
    //   不是 hover;而且它是控件大小的點目標,不是指標掃過去的列面。hover 一律瞬間的規則見 tokens/motion/motion.spec.md。
    'transition-colors duration-150',
    'disabled:cursor-not-allowed disabled:opacity-disabled',
    // readOnly：鎖定互動但視覺正常
    'data-[readonly=true]:pointer-events-none data-[readonly=true]:cursor-default',
    // OFF → ON 背景色
    'data-[state=unchecked]:bg-border',
    'data-[state=checked]:bg-primary',
    // 選中之上的 hover = 同色相升 hover 階(2026-07-06 user 掃出 Switch 是「藍色選中家族」
    // 唯一漏網:Checkbox checked hover 早有同款;
    // 順修 meta states 宣稱 'hover' 但 code 原本零 hover 樣式的 claim-vs-code 落差)。
    // unchecked hover:border(n-5)→ border-hover(n-6)深一階,對齊 Checkbox 未選 hover
    // 加深一階慣例。
    // `disabled:` 前綴把 hover 升階擋掉:Radix 的 disabled Switch 是 `<button disabled>`,
    // 而 `:disabled` 不會關掉 `:hover` —— 沒擋的話停在一個「按不動」的 Switch 上 track 仍會變深,
    // 等於用視覺回饋承諾了一個不存在的互動。Checkbox 早有同款守衛(`checkbox.tsx` 的
    // `disabled:hover:border-transparent`)。
    'data-[state=unchecked]:hover:bg-border-hover disabled:data-[state=unchecked]:hover:bg-border',
    'data-[state=checked]:hover:bg-primary-hover disabled:data-[state=checked]:hover:bg-primary',
    // readOnly 同一道守衛(switch.spec.md 狀態表 Readonly 列「hover 不升階」):上面 `data-[readonly=true]:pointer-events-none`
    // 只擋直接指到 track;指標停在外層 <label htmlFor> 上時,HTML 讓被標記的控件一起進入 :hover,track 照樣升階。
    // 外圈白邊是透出的 track(見 Thumb 註解),釘住 track 就一起釘住。寫法與 checkbox.tsx / radio-group.tsx 同一組。
    'data-[readonly=true]:enabled:data-[state=unchecked]:hover:bg-border',
    'data-[readonly=true]:enabled:data-[state=checked]:hover:bg-primary',
  ],
  {
    variants: {
      size: {
        sm: 'h-5 w-10',   // 20×40
        md: 'h-5 w-10',   // 20×40
        lg: 'h-6 w-12',   // 24×48
      },
    },
    defaultVariants: { size: 'md' },
  }
)

const SPECS: Record<string, { thumb: number; check: number; checkStroke: number }> = {
  // checkStroke:16px 以下 icon 視覺不夠顯眼 → 加粗 stroke 補償(跟 Checkbox 共用原則,
  // 見 checkbox-box.tsx 的 checkStrokeWidth 註解)。12px 用 3.5(render ≈ 1.75px 線寬,比 Lucide
  // 預設的 1px render 明顯更粗,視覺跟 16px 預設 stroke 的 1.33px 有足夠區別),16px 用 2.5
  // (render ≈ 1.67px,比預設 1.33px 稍粗讓 toggle check 夠顯眼)。跨 size 配對值與 checkbox-box.tsx 相同。
  // 2026-05-18 簡化 per user 視覺證 + Checkbox 同步(3.5 → 3 sm/md):effective render 差
  // 0.08px 視覺看不出,保留 compensation 主旨但不過度差異化。
  // 2026-07-04 刪 dead field translate:整檔零消費,實際位移 SSOT = Thumb className
  // translate-x-5(20px)/ translate-x-6(24px)(見下方 Thumb),消除雙住所漂移風險。
  sm: { thumb: 20, check: 12, checkStroke: 3 },
  md: { thumb: 20, check: 12, checkStroke: 3 },
  lg: { thumb: 24, check: 16, checkStroke: 2.5 },
}

// **那圈 2px 邊直接透出 track,不再用「跟 track 同色」去模擬(2026-09-11 root-layer 修法)**。
// 舊做法:邊框色 = track 色。它在三種情況會破:
//   (1) hover — track 升階、邊框沒跟(user 截圖的那圈灰邊)
//   (2) **dark mode** — 邊框色是白 25%,而 `background-clip` 預設 border-box 會把 thumb 自己的白底
//       鋪到邊框底下 → 白疊白、邊框消失。像素實測:白圓視覺寬度 light 15.5px vs **dark 19.5px**,
//       而 spec.md 的尺寸表要求白色圓 16px —— dark mode 一直是壞的,跟 hover 無關。
//   (3) 非白底的容器上,rest 態就會露環(邊框疊在白 thumb 上、track 疊在容器底色上,兩者只有白底時才相等)
// 新做法:`bg-clip-padding` 讓白底停在 padding box、`border-transparent` 讓那 2px 直接顯示 track 本身。
// 於是「邊框與 track 同色」不再是需要維護的巧合,而是**幾何上必然成立** —— 任何 theme、任何 hover 階、任何容器底色。
export function switchThumbClass(size: SwitchSize): string {
  return cn(
    'pointer-events-none flex items-center justify-center rounded-full bg-on-emphasis bg-clip-padding border-2 border-transparent',
    'transition-all duration-150 motion-reduce:duration-0',
    'data-[state=unchecked]:translate-x-0',
    size === 'lg' ? 'data-[state=checked]:translate-x-6' : 'data-[state=checked]:translate-x-5',
  )
}
export function switchThumbStyle(size: SwitchSize): React.CSSProperties {
  const spec = SPECS[size]
  return { width: spec.thumb, height: spec.thumb }
}

/** 圓裡的勾:顯示與否看外層軌道(`group`)的 `data-state` */
export function SwitchThumbCheck({ size }: { size: SwitchSize }) {
  const spec = SPECS[size]
  return (
    <Check
      size={spec.check}
      strokeWidth={spec.checkStroke}
      className="text-primary opacity-0 transition-opacity duration-150 motion-reduce:duration-0 group-data-[state=checked]:opacity-100"
      aria-hidden
    />
  )
}

/**
 * 選單列尾的開關外觀(2026-11-27 H41;DropdownMenuCheckboxItem `indicator="switch"` 交給 `MenuItem` 的 `switchIndicator`)。純視覺:checked 由外層那一列單一 owner 宣告
 * (Radix menuitemcheckbox),這一格 aria-hidden + inert(item-anatomy.spec.md「互動 control 在 suffix」的 Switch 實作細節)。沒有 indeterminate,呼叫端當成未選。
 * 不收停用:它所在的後綴容器 / 行尾已經 opacity-disabled,再傳 = 透明度疊兩次;一次就等於單獨一顆停用的開關(Switch 停用也是 opacity-disabled)。
 */
export function SwitchIndicatorTrack({ size, checked }: { size: SwitchSize; checked: boolean }) {
  const state = checked ? 'checked' : 'unchecked'
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      data-state={state}
      tabIndex={-1}
      aria-hidden
      {...INERT_SPREAD}
      className={cn(switchVariants({ size }), 'pointer-events-none')}
    >
      <span data-state={state} className={switchThumbClass(size)} style={switchThumbStyle(size)}>
        <SwitchThumbCheck size={size} />
      </span>
    </button>
  )
}
