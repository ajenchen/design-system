import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { useFocusableDisabled } from '@/design-system/lib/focusable-disabled'
import { relayDetachingItem } from '@/design-system/lib/collection-removal-focus'
import { focusTargetOutside } from '@/design-system/lib/focus-after-trigger'
import { claimLanding } from '@/design-system/lib/landing-claims'
import { skipModified } from '@/design-system/lib/modifier-keys'
import { canTakeFocus } from '@/design-system/lib/overlay-focus-return'
import * as AccordionPrimitive from '@radix-ui/react-accordion'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ItemSuffix } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { disclosureMotion, disclosureIndicatorMotion } from '@/design-system/tokens/motion/disclosure-motion'

/**
 * Accordion — Radix Accordion + 本 DS token
 *
 * 結構對齊 shadcn/ui accordion(Accordion / AccordionItem / AccordionTrigger /(來源:https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/accordion.tsx#L65)
 * AccordionContent),但視覺全改本 DS token。
 *
 * ── 視覺差異 vs shadcn 預設 ──
 * Shadcn 預設 hover 加底線(web 早期 link style),本 DS 改為文字色 tint
 * (`hover:text-fg-secondary`)——不借用文字連結的底線訊號(trigger 是就地展開、不是跳轉),
 * 但保留 hover 顏色變化作為可點擊提示(user 決策 2026-04-20)。
 * Chevron 用 Lucide + 本 DS icon size(16px),rotate 動畫 200ms。
 *
 * ── 使用情境 ──
 * FAQ / settings section 收合 / 多區塊表單分組 / 進階選項可隱藏。
 * 不用於「單純顯示 / 隱藏單一區塊」(那是 Collapsible,本 DS 尚未建立;用 details 或
 * 自組 toggle),Accordion 是「多個 item 可互斥或獨立收合」的 pattern。
 */

/** 只有上下疊:收到 orientation="horizontal" 也當直的,↑ ↓ 才走得動(accordion.spec.md「A11y 預設」) */
const Accordion: typeof AccordionPrimitive.Root = React.forwardRef((props, ref) => <AccordionPrimitive.Root {...props} ref={ref} orientation="vertical" />)
Accordion.displayName = 'Accordion'

/**
 * 標題列左右的焦點框位置(2026-11-27,E13 A「零位移補內距」;SSOT = accordion.spec.md「視覺規則」焦點框那一條)。
 * 標題焦點框往內畫(`focus-ring-inset`:2px 線、往內退 2px,styles/base.css),標題原本左右零內距 → 框壓在字與箭頭上。
 * 左右各補「框寬 2px + `--stack-gap` 2px 縫」= 4px,框內緣離字 / 箭頭 2px;同時負外距往外借同一個寬度 ——
 * 字與箭頭的位置跟補之前一樣(平常畫面 0 像素差;只有鍵盤聚焦時框退到字外 2px)。做法同 Combobox `tagRowFocusRoomClass`
 * 與 Tabs `TABS_FOCUS_ROOM_PX`。閘:scripts/gates/browser/focus-indicator-invariants.mjs F7。
 */
const ACCORDION_TRIGGER_FOCUS_ROOM_CLASS = '-mx-[calc(var(--stack-gap)_+_2px)] px-[calc(var(--stack-gap)_+_2px)]'

/** 這一段自己停用(整組停用不算:照瀏覽器原生);標題握著焦點時被停用要靠它留住焦點 */
const AccordionItemDisabledContext = React.createContext(false)

const AccordionItem = React.forwardRef<
  React.ElementRef<typeof AccordionPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof AccordionPrimitive.Item>
>(({ className, ...props }, ref) => (
  <AccordionItemDisabledContext.Provider value={!!props.disabled}>
    <AccordionPrimitive.Item
      ref={ref}
      className={cn('border-b border-divider', className)}
      {...props}
    />
  </AccordionItemDisabledContext.Provider>
))
AccordionItem.displayName = 'AccordionItem'

const AccordionTrigger = React.forwardRef<
  React.ElementRef<typeof AccordionPrimitive.Trigger>,
  // asChild 不對外開放:Trigger 固定渲染 children + ChevronDown 兩個子節點,傳 asChild
  // 會讓 Radix Slot 觸發 React.Children.only runtime 錯(見 CLAUDE.md 失敗記憶索引
  // 「asChild 分支內部仍渲染多 children」)。固定 anatomy 見 accordion.spec.md「邊界狀態」。
  Omit<React.ComponentPropsWithoutRef<typeof AccordionPrimitive.Trigger>, 'asChild'>
>(({ className, children, onKeyDown, ...props }, ref) => {
  const itemDisabled = React.useContext(AccordionItemDisabledContext) || !!props.disabled
  // 停著的這一段被停用:焦點留著、↑ ↓ 照樣往兩邊走(lib/focusable-disabled.ts)。沒停用時不帶 disabled,整組停用照舊由 Radix 給
  const { disabled, ...held } = useFocusableDisabled({ ...props, disabled: itemDisabled }, ref)
  return (
  <AccordionPrimitive.Header className="flex">
    <AccordionPrimitive.Trigger
      className={cn(
        'flex flex-1 items-center justify-between gap-2',
        'py-4 text-body font-medium text-foreground text-left',
        // hover 字色瞬間切換,不寫 transition-colors(tokens/motion/motion.spec.md「hover 回饋不做過渡」;2026-09-26 由底色延伸到字色,待辦總帳 L9 / N4(3))。
        // 下方箭頭的旋轉是展開狀態的動畫,不是 hover 觸發,保留(時長與曲線見箭頭本身)。
        'hover:text-fg-secondary',
        // 內描邊:trigger 撐滿標題列高,往外 +2px 實測會壓到下方的內容區(2026-09-07 量測)
        'focus-visible:focus-ring-inset',
        // 左右各一個焦點框的位置、負外距借回:框內緣離字 2px,字與箭頭位置不變(見 ACCORDION_TRIGGER_FOCUS_ROOM_CLASS)
        ACCORDION_TRIGGER_FOCUS_ROOM_CLASS,
        // AccordionTrigger 單一 text-style 列 → semantic `text-fg-disabled`(非 opacity);Button canonical 對齊
        // 停用:不再 pointer-events-none(原生 disabled 的 button 本來就不會發 click),留著接指標只為了掛禁止符號 ——
        // pointer-events-none 讓 cursor 由外層決定、永遠是箭頭(hit-area-canonical.md 滑過原則一-3「停用的用禁止符號」;
        // 2026-09-29 全站掃出:停用的手風琴標題游標是箭頭)。滑過的字色變化改由 disabled:hover 釘住。
        'disabled:text-fg-disabled disabled:cursor-not-allowed disabled:hover:text-fg-disabled',
        className,
      )}
      onKeyDown={skipModified(onKeyDown)}
      {...held}
      {...(itemDisabled && { disabled })}
    >
      {children}
      {/* 旋轉寫在箭頭本身(父層打開時轉 180°),時長與曲線跟內容的高度動畫同一份(disclosureIndicatorMotion;
          motion.spec.md「展開箭頭跟它打開的東西同步」)—— 會轉的元素自己帶過渡,閘 motion-ssot-invariant M6 才看得到它 */}
      {/* 停用時箭頭一起降成 text-fg-disabled,不停在 text-fg-muted(neutral-7 比 disabled 的 neutral-6 深,層級會顛倒;2026-05-31 M24) */}
      {/* 列尾格子(一行高)+ 靠頂:標題換行時箭頭留在第一行(element-anatomy.spec.md「第一行中線」);
          靠右由標題列的 justify-between 給,格子自己的 ml-auto 拿掉,標題裡放兩塊時中間那塊才不會跑位 */}
      <ItemSuffix className="ml-0 self-start">
        <ChevronDown
          size={16}
          className={cn('text-fg-muted', disclosureIndicatorMotion, '[[data-state=open]>*>&]:rotate-180', '[:is(:disabled,[data-disabled-focusable])>*>&]:text-fg-disabled')}
          aria-hidden
        />
      </ItemSuffix>
    </AccordionPrimitive.Trigger>
  </AccordionPrimitive.Header>
  )
})
AccordionTrigger.displayName = 'AccordionTrigger'

/**
 * 內容打開而且高度動畫跑完了沒有(= 不再需要裁切)。
 * disclosureMotion 的 `overflow-hidden` 是高度動畫的前提(收合途中內容不能溢出),但打開、停下來之後它就只剩一個副作用:
 * 內容裡貼著左 / 上緣的按鈕、欄位,往外畫的焦點框被它裁掉(r1b 全 DS 掃描:「規則」頁「永久刪除工作區」左、上兩邊被裁;
 * 待辦總帳 R1b-DT3)。focus-canonical.md「正當障礙」問句:動畫跑完這層裁切消失,畫面不會壞 → 不是正當障礙,修外殼、框照樣往外。
 * 做法:只有「打開 + 沒有動畫在跑」時不裁(MUI Collapse 同款:entered 狀態 `overflow: 'visible'`,
 * https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Collapse/Collapse.js);
 * 一開始就打開(Radix 擋掉掛載動畫)、要求減少動態(沒有動畫)時一打開就不裁;收合時一律裁。
 */
function useOpenAndSettled(ref: React.RefObject<HTMLDivElement | null>) {
  const [settled, setSettled] = React.useState(false)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => {
      if (el.getAttribute('data-state') !== 'open') { setSettled(false); return }
      // getAnimations 不存在的環境(舊瀏覽器 / 測試 DOM)當作沒有動畫在跑(同 overlay-coexistence.ts、tree-view.tsx 的守法)
      setSettled(typeof el.getAnimations !== 'function' || !el.getAnimations().some((a) => a.playState === 'running'))
    }
    update()
    const observer = new MutationObserver(update)
    observer.observe(el, { attributes: true, attributeFilter: ['data-state'] })
    const onEnd = (e: AnimationEvent) => { if (e.target === el) update() }
    el.addEventListener('animationend', onEnd)
    el.addEventListener('animationcancel', onEnd)
    return () => {
      observer.disconnect()
      el.removeEventListener('animationend', onEnd)
      el.removeEventListener('animationcancel', onEnd)
    }
  }, [ref])
  return settled
}

/**
 * 一段的內容。產品把這一段收起(按「存這一段」就收、從外面收)時焦點還在裡面、或在從它打開的浮層裡 → 接到這一段的標題鈕
 *(accordion.spec.md「A11y 預設」);標題同時變成停用 → 它的下一站。整段或整個元件一起拿掉、產品自己搬走焦點 → 不動。
 */
function AccordionBody({ className, children }: { className?: string; children?: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null)
  useLayoutEffect(() => () => {
    const body = ref.current, content = body?.parentElement, item = content?.parentElement
    const trigger = body?.ownerDocument.getElementById(content?.getAttribute('aria-labelledby') ?? '')
    if (!body || !item || !trigger) return
    const landing = () => (canTakeFocus(trigger) ? trigger : focusTargetOutside(trigger))
    claimLanding(body, landing) // 從裡面打開的確認框先拆掉了(減少動態時同一刻收):它還焦點時問這裡
    relayDetachingItem(body, [], item, landing, {}) // 標題可能在畫面外(收起很長的一段)→ 要捲進來,看得到焦點在哪
  }, [])
  return <div ref={ref} className={cn('pb-4', className)}>{children}</div>
}

const AccordionContent = React.forwardRef<
  React.ElementRef<typeof AccordionPrimitive.Content>,
  // asChild 不對外開放:Content 固定以內層 <div className="pb-4"> 包住 children,傳 asChild
  // 只會讓 Slot clone 該內層 div,consumer 元素無法成為 Content host(等同無效 API)。
  Omit<React.ComponentPropsWithoutRef<typeof AccordionPrimitive.Content>, 'asChild'>
>(({ className, children, ...props }, forwardedRef) => {
  const innerRef = React.useRef<HTMLDivElement | null>(null)
  const composedRef = useComposedRefs<HTMLDivElement>(innerRef, forwardedRef)
  const settled = useOpenAndSettled(innerRef)
  return (
    <AccordionPrimitive.Content
      ref={composedRef}
      data-disclosure-settled={settled ? '' : undefined}
      // 高度動畫 / 收尾 / 減少動態 = disclosureMotion(tokens/motion/disclosure-motion.ts;與 TreeView、AgentPanel 思考塊同一份 ——
      // Accordion.Content 內部就是 Collapsible.Content,同一節點也有 --radix-collapsible-content-height,共用 collapsible keyframe)。
      // 打開而且動畫跑完 → 不裁(useOpenAndSettled)
      className={cn(disclosureMotion, 'data-[disclosure-settled]:overflow-visible text-body text-fg-secondary')}
      {...props}
    >
      <AccordionBody className={className}>{children}</AccordionBody>
    </AccordionPrimitive.Content>
  )
})
AccordionContent.displayName = 'AccordionContent'

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const accordionMeta = {
  component: 'Accordion',
  family: null, // non-family composite / overlay / layout
  variants: {

  },
  sizes: {

  },
  states: ['default', 'hover', 'focus-visible', 'disabled'],
  tokens: {
    bg: [],
    fg: ['text-fg-disabled', 'text-fg-muted', 'text-fg-secondary', 'text-foreground'],
    ring: ['focus-ring-inset'],
  },
} as const

export { Accordion, AccordionItem, AccordionTrigger, AccordionContent }
