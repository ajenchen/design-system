import * as React from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useFieldEmptyDisplay } from '@/design-system/components/Field/field-context'
import { Tag } from '@/design-system/components/Tag/tag'
import { OverflowIndicator } from '@/design-system/components/OverflowIndicator/overflow-indicator'
import { Avatar, AVATAR_STACK_CLASS, AVATAR_STACK_ITEM_CLASS, AVATAR_DISMISS_OVERLAY_PX, avatarStackItemStyle, type AvatarProps } from '@/design-system/components/Avatar/avatar'
import { ProfileCard, ProfileCardDefaultActions, type ProfileCardDefaultAction } from '@/design-system/components/ProfileCard/profile-card'
import type { ButtonProps } from '@/design-system/components/Button/button'
import { useTableIsScrolling } from '@/design-system/components/Field/field-context'
import { ItemPrefix } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { TruncatedText } from '@/design-system/patterns/element-anatomy/truncated-text'
import { useI18n } from '@/design-system/lib/i18n/i18n-context'
import { focusTargetOutside } from '@/design-system/lib/focus-after-trigger'
import { dsDevWarn } from '@/design-system/lib/dev-warnings'
import {
  getAvatarStackVisibleCount,
  measureStackAvailablePx,
  joinStack,
  type Stack,
  watchStackRoom,
  AVATAR_STACK_AVATAR_PX,
} from './avatar-stack-overflow'

// ── Types ───────────────────────────────────────────────────────────────────

// PersonData 承載 ProfileCard 所需的完整資訊。DS 全域 person avatar 的 hoverCard ProfileCard 顯示
// 同一組 sections(name + subtitle + status + 2 default fields(id + employeeNumber,見下方
// NAMECARD_DEFAULT_FIELD_KEYS 對齊註解)+ 自訂 fields + actions + View more)— 缺資料顯 placeholder;
// **例外:status undefined 時整 status block 省略(collapse,= loading transient,見 status jsDoc)**。
// 對齊 avatar.spec.md「Avatar HoverCard 原則(DS-wide canonical,必遵守)」。
export interface PersonData {
  name: string
  avatarUrl?: string
  /** 角色 / 部門 / ID 等 meta 單行(ProfileCard subtitle) */
  description?: string
  /** Presence 狀態(型別直接取 Avatar 的 `status`,五態見 avatar.spec.md「Status 形狀(五態)」)。**2026-05-14 v12 update**(per user 拍板):
   *  production 每 user 一定有 presence state,**undefined = loading transient(資料還沒讀到)**,
   *  不是「user 沒設定」。ProfileCard 在 undefined 期間隱藏整 status block,**禁** render「Status not set」
   *  placeholder 文字。 */
  status?: AvatarProps['status']
  /** Status 訊息(ProfileCard status section)。只在 status defined 時 render,缺則顯半形 `-` placeholder(同 profile-card.tsx `FIELD_PLACEHOLDER`)。
   *  Status undefined 整 block skip(無 statusMessage 也跟著 skip)。 */
  statusMessage?: React.ReactNode
  /** **2026-05-07 v15.7 user directive**:ProfileCard default 只 render `id` + `employeeNumber`,
   *  其他 description 一律 opt-in by consumer 透過 `fields` array prop。對齊
   *  `NAMECARD_DEFAULT_FIELD_KEYS = ['id', 'employeeNumber']`。 */
  id?: string
  employeeNumber?: string
  /** 自訂額外 fields(在 default fields 之後 append)。Email / Phone / Department / Location
   *  / 任何其他 description 一律走這個 prop(opt-in,consumer 自選)。 */
  fields?: { label: string; value: string }[]
  /** 跳至完整 profile 頁的 handler(hover ProfileCard 必含,不傳時鈕照畫、按了不做事,開發模式印提醒) */
  onViewProfile?: () => void
  /** ProfileCard 預設 Chat 按鈕 handler(2026-07-06 user 拍板加接線;未傳 dev-warn,見 ProfileCardDefaultActions) */
  onChat?: () => void
  /** ProfileCard 預設 Audio call 按鈕 handler(按下直接撥出、不開選單,鈕上不畫下拉箭頭 —— BL-044) */
  onCall?: () => void
  /** 這一位在 PeoplePicker 的選單裡不能選(例:休假中不可指派;2026-12-03,BL-059 user「人員要可以停用吧？」)。
   *  轉成選項的 `disabled`(people-picker-helpers.ts personToSelectOption)。多人已選的這一位拿不掉、長相與名片不變(people-picker.spec.md「邊界案例」)。 */
  disabled?: boolean
  /** 停用的原因(配 `disabled`):帶原因的停用列方向鍵停得到、停到或滑過時原因出在列的右側(Tooltip)、讀屏固定念;
   *  不寫進 `description`(行為同選單停用項,select-menu.spec.md「邊界案例」/ people-picker.spec.md「邊界案例」停用某一位)。 */
  disabledReason?: string
  /** 名片上個別停用某一顆動作(傳訊息 / 語音通話 / 查看更多;2026-12-04,BL-185)。欄位同 Button 的 `disabled` + `disabledReason`,
   *  轉給 ProfileCardDefaultActions 的 `actionStates` 與 ProfileCard 的 `viewMoreState`。與上方 `disabled`(選單裡不能選這一位)是兩件事。 */
  actionStates?: Partial<Record<ProfileCardDefaultAction | 'viewMore', Pick<ButtonProps, 'disabled' | 'disabledReason'>>>
}

export type PersonValue = string | PersonData

function resolvePerson(value: PersonValue): PersonData {
  return typeof value === 'string' ? { name: value } : value
}

function warnViewProfileMissing(name: string) {
  if (process.env.NODE_ENV !== 'production') {
    dsDevWarn(
      'profile-card/view-more-without-handler',
      `[DS PersonData] "${name}":名片的「查看更多」未接 onViewProfile——按鈕點擊無反應。請在 PersonData 傳入 onViewProfile。`,
      { subject: name },
    )
  }
}

// buildPersonProfileCard — DS 全域 person avatar hoverCard 的 canonical ProfileCard JSX 建構器。
// SSOT for「avatar hover ProfileCard 一致視覺」— 任何 person avatar consumer 都走這個 helper,
// 不可繞道直接 build ProfileCard。
//
// **2026-05-07 v15.7 user directive**:default field values 只 `id` + `employeeNumber`,
// 對齊 NAMECARD_DEFAULT_FIELD_KEYS。其他 description(email/phone/department/location/etc)
// consumer 想顯式透過 `person.fields` opt-in 傳入。
function buildPersonProfileCard(person: PersonData): React.ReactNode {
  return (
    <ProfileCard
      name={person.name}
      subtitle={person.description}
      avatar={{ src: person.avatarUrl, alt: person.name }}
      status={person.status}
      statusMessage={person.statusMessage}
      defaultFieldValues={{
        id: person.id,
        employeeNumber: person.employeeNumber,
      }}
      fields={person.fields}
      actions={<ProfileCardDefaultActions onChat={person.onChat} onCall={person.onCall} actionStates={person.actionStates} />}
      // 名片恆有「查看更多」(avatar.spec.md「`onViewMore` 為 hover context 必含」)。產品還沒傳 `onViewProfile` 時不藏起來、
      // 也不改成停用:按了不做事,開發模式印提醒(同 ProfileCardDefaultActions 沒接 onChat / onCall)。
      onViewMore={person.onViewProfile ?? (() => warnViewProfileMissing(person.name))}
      viewMoreState={person.actionStates?.viewMore}
    />
  )
}

// ── Avatar Size ─────────────────────────────────────────────────────────────
// 唯一住所在 avatar-stack-overflow.ts `AVATAR_STACK_AVATAR_PX`(與 Tag 高度對齊:sm=20px, md/lg=24px);
// 這裡只是別名,不再另寫一份(2026-09-27,M17)。
const AVATAR_PX = AVATAR_STACK_AVATAR_PX

// ── PersonAvatar ────────────────────────────────────────────────────────────
// Consume DS `Avatar` primitive(2026-04-22 refactor,M1 SSOT consumption)+ 預設 ProfileCard
// hoverCard(avatar.spec.md DS-wide「person avatar hover → ProfileCard」canonical)。
//
// 之前用 local `<img>` / `<User icon />` hand-craft 繞過 DS Avatar,違反 M1。本次 refactor:
// - 所有 person avatar 經過 DS Avatar primitive(size 對應 uiSize family,fallback / icon / badge 集中管理)
// - 人員資訊 → ProfileCard(subtitle = description,actions = ProfileCardDefaultActions)

// 2026-05-13 (a) perf fix(per codex Layer C HoverCard subtree dominant):
// useMemo `buildPersonProfileCard` per-person stable ref。原 every render call → new JSX ref →
// Avatar.memo bails → HoverCard subtree 重建。Stable ref → memo skip → big win on scroll。
//
// (c) push-up scroll-defer:當 DataTable virtualizer.isScrolling=true,**完全不 build ProfileCard**
// (Avatar 收 undefined → 跳 HoverCard wrapper)。原 (c) v1 在 Avatar 層 skip wrapper 但 ProfileCard
// JSX subtree 仍在此處 build → 浪費 React reconciliation work。push 到此處才真省。
function PersonAvatar({
  person,
  size = 'md',
  className = '',
  style,
  disabled = false,
  stacked = false,
  dismissCutout = false,
}: {
  person: PersonData
  size?: 'sm' | 'md' | 'lg'
  className?: string
  style?: React.CSSProperties
  /** disabled field context(2026-07-14 deep-audit 修):抑制 ProfileCard hoverCard(Avatar 收
   *  undefined → 無 HoverCard wrapper / 無 tabIndex,真不可互動)+ avatar 自身 dim(由 host 補 opacity:
   *  avatar.spec.md「Disabled」—— Avatar 只在 Field disabled context 內 self-dim;
   *  PeoplePicker disabled 分支無 fieldCtx,Avatar self-dim 搆不到,host 補)。
   *  對齊 people-picker.spec.md「disabled:灰化整個 field,不可互動」。 */
  disabled?: boolean
  /** 頭像堆疊裡的一項 → 轉給 Avatar `stacked`(挖空;avatar.spec.md「頭像堆疊(疊在一起時)」) */
  stacked?: boolean
  /** 右上浮著移除 ×(AvatarDismissOverlay)→ 轉給 Avatar `dismissCutout`(× 顯示時把它底下連縫挖掉) */
  dismissCutout?: boolean
}) {
  const isTableScrolling = useTableIsScrolling()
  const nameCard = React.useMemo(
    () => (isTableScrolling || disabled ? undefined : buildPersonProfileCard(person)),
    [person, isTableScrolling, disabled]
  )
  return (
    <Avatar
      src={person.avatarUrl}
      alt={person.name}
      size={AVATAR_PX[size]}
      className={cn(className, disabled && 'opacity-disabled')}
      style={style}
      hoverCard={nameCard}
      stacked={stacked}
      dismissCutout={dismissCutout}
    />
  )
}

// ── Single Person Display ───────────────────────────────────────────────────

// 2026-05-14 item-anatomy SSOT fix(per codex+Layer A 共識 path (a) + user 拍板「全部做完」):
// outer 改 items-start + Avatar 外包 ItemPrefix primitive consumption。單行視覺 = items-center 等效;
// 多行(DataTable 比一行高的列裡的 cell)避免 avatar+name center 整 row 不對齊 first-line text top。M1 消費既有
// 對齊 TreeView / MenuItem / SelectionItem 共用 ItemPrefix wrap chevron/icon/avatar canonical。
//
// **單人顯示 = 單人欄位與「多人只選 1 位」共用的同一支**(people-picker.spec.md §E「互動:滑過頭像不出移除 ×」,owner = 本函式;BL-098):
// 單選的 `selectedItemRenderer`、多人只選 1 位的 `tagRenderer`(people-picker.tsx)、`MultiPersonDisplay` 只剩 1 人的回退都畫它。
// **型別上不收 `onRemove`** —— 單人欄位沒有移除 ×,多人降階成單人樣子也就沒有;再有人把 × 傳進來,`npm run build:lib` 就紅
//(型別守門的對照組:people-picker.stories.tsx 檔尾的 @ts-expect-error)。移除那一位走選單取消勾選 / 關鍵字空白時的 Backspace / clearable。
// 2026-08-02 ccf83b24 曾在這裡加 `onRemove`(× 疊在頭像上),起因是「移除焦點接力」範例想一路按 × 按到最後一人;規格 §C / §E 沒同步、沒有閘,
// 於是多人只選 1 位滑過頭像出 ×、單人欄位沒有(user 2026-11-30 截圖)。剩 1 人時焦點照「下一個 → 上一個 → 欄位」接回欄位(collection-removal-focus.ts)。
function PersonDisplay({ value, size = 'md', disabled = false, nameYielded = false }: {
  value?: PersonValue | null; size?: 'sm' | 'md' | 'lg'; /** 見 PersonAvatar.disabled jsDoc(抑制 hoverCard + dim) */ disabled?: boolean
  /**
   * @internal PeoplePicker 多人只選 1 位 × 欄位內搜尋框開著時用(people-picker.spec.md §C open + inline-search 列,2026-10-07 待辦總帳 K4):
   * 名字讓位給搜尋框 —— 頭像留在原位,名字的位置空出來給插入點。名字那一格換成零寬的佔位,頭像到它之間仍是同一個 `gap-2`,
   * 所以接在後面的搜尋框剛好從原本名字的那條線開始(打開前後字不跳位);整顆不撐滿(不帶 `w-full`),搜尋框才排得進同一列。
   */
  nameYielded?: boolean
}) {
const emptyDisplay = useFieldEmptyDisplay()
  if (!value) return <span className="text-foreground">{emptyDisplay}</span>

  const person = resolvePerson(value)

  // 2026-05-14 I1 fix(per codex addendum verdict):outer `inline-flex` → `flex w-full`
  // 完成 truncate 寬度約束鏈。原 inline-flex content-width parent constrain 不到 name span
  // → cell overflow-hidden 硬裁 → ellipsis dots 不可見。改 flex(block-level full width)
  // + 名字那一格 `TruncatedText`(flex-1 min-w-0):放不下出省略號、滑過看全名(tooltip.spec.md「截斷文字」;2026-12-22 前只有省略號,BL-816)。
  return (
    <span className={cn('flex items-start gap-2 min-w-0', !nameYielded && 'w-full')}>
      <ItemPrefix><PersonAvatar person={person} size={size} disabled={disabled} /></ItemPrefix>
      {nameYielded ? <span aria-hidden className="w-0" /> : <TruncatedText display="block" className="flex-1">{person.name}</TruncatedText>}
    </span>
  )
}
PersonDisplay.displayName = 'PersonDisplay'

// ── Multi Person Display ────────────────────────────────────────────────────
// 多人堆疊:avatar 重疊(-2px),不顯示人名。
// 第一個 avatar z-index 最高(在最上面),依此類推;+N 在最下面。
// 疊在一起的地方用挖空分開(不是外圈):幾何與層次都消費 Avatar 的頭像堆疊 SSOT
//(`AVATAR_STACK_CLASS` / `AVATAR_STACK_ITEM_CLASS` + `avatarStackItemStyle` + Avatar `stacked` + OverflowIndicator circle;avatar.spec.md「頭像堆疊(疊在一起時)」、
// people-picker.spec.md §D row 1)。
// 溢出時顯示 +N 指示器,hover 出 tooltip 列出溢出的人(avatar + 人名)。

/** 這疊頭像裡進得了 Tab 序的(每個頭像一個,最後是「+N」) */
const focusStopsOf = (stack: HTMLElement) => Array.from(stack.querySelectorAll<HTMLElement>('[tabindex="0"]'))

function MultiPersonDisplay({
  value,
  size = 'md',
  max,
  measured = false,
  onRemove,
  disabled = false,
}: {
  value?: PersonValue[] | null
  size?: 'sm' | 'md' | 'lg'
  /** 最多顯示幾個 avatar(不含 +N),預設 3。`measured=true` 時忽略此 prop(改 container width 算)*/
  max?: number
  /**
   * 2026-05-15 codex Round 5 C+ SSOT fix:`measured=true` 啟動 container-width 量測(取代 hardcode `max ?? 3`)
   * → view + edit stack 同 algorithm(同 cell width → 同 overflow 判斷),不再 view 用固定 3 vs edit
   * 用 useOverflowCount。對齊 field-controls.spec.md「共享 contract」(a) 4-mode 共享 renderer contract + user round 3
   * verbatim「同空間兩判斷點」SSOT directive。預設 false:不在格子裡(寬度不固定)時照 `max ?? 3` 顯示幾顆。
   */
  measured?: boolean
  /** 傳入時啟用 dismiss(edit mode),callback 接收被移除的 person。只剩 1 人時降階成單人顯示、沒有 ×(people-picker.spec.md §C / §E) */
  onRemove?: (person: PersonValue) => void
  /** 見 PersonAvatar.disabled jsDoc(抑制全 stack ProfileCard hoverCard + avatar dim) */
  disabled?: boolean
}) {
  const emptyDisplay = useFieldEmptyDisplay()
  // 2026-07-05 D3 P1 修(React #310 家族):3 hooks 原在 empty early return 之後 — value 非空↔空
  // 切換時 hook 數 0↔3 變動必 crash(現靠 consumer 三元切換 element type 偶然避開)。hoist 到 return 前。
  // 2026-05-15 Bug 3 fix(Claude+Codex Step 5 比稿 consensus):消費 shared `avatar-stack-overflow`
  // primitive。原 inline canvas-based formula 是 dual-implementation 違反 user SSOT「同 cell width 同
  // overflow 判斷」(edit path 用 Combobox useOverflowCount DOM offsetWidth / view path 用 inline
  // canvas;以上是 2026-05-15 當時 —— useOverflowCount 2026-10-13 起住 ../OverflowIndicator/overflow-tag-list.tsx、量 getBoundingClientRect)。**抽 primitive 統一**:view + edit 共用 `getAvatarStackVisibleCount` formula。
  // SSOT in `./avatar-stack-overflow.ts`,M14 mechanical guard 防 future drift。
  const containerRef = React.useRef<HTMLSpanElement>(null)
  const [measuredCount, setMeasuredCount] = React.useState<number | null>(null)
  /** 重算可見數那一刻,焦點在這疊頭像裡的哪裡:在「+N」上 = 前面有幾個停點(放回來的從這一個起);在頭像上 = -1;不在裡面 = null */
  const heldFocus = React.useRef<number | null>(null)
  const stackId = React.useId(), stacks = measured && !!value && value.length > 1 // 只有一個人時不畫堆疊
  /** 量誰,與怎麼算放得下幾顆 */
  const stackOf = React.useCallback((el: HTMLElement): Stack | undefined => {
    if (!value?.length) return
    // **2026-09-06 修:量測對象必須是「被分配到的空間」,不是「自己畫多寬」**。
    //
    // 原本 `ro.observe(el)` + `availablePx: el.clientWidth` 量的是 stack 自己 —— 它是
    // `inline-flex`(收縮到內容),clientWidth 等於「目前畫了幾顆圓」,不是儲存格還剩多少。
    // 於是量測與佈局互為因果,形成單向棘輪:少畫一顆 → 量到更窄 → 再少畫一顆;而
    // 「1 顆 avatar + 1 顆 +N」本身是這條公式的穩定不動點(2 slots ⇒ visible = 1),
    // 空間還回來也**永遠回不去**。線上實測 grpW=46 / cellW=180 即此循環的證據 ——
    // 這就是「明明還有空間卻顯示成溢出、重整才會好」的真因(main 上同樣有,非本次改壞)。
    //
    // 三個 `measured` 消費點(people-picker.tsx#PeoplePicker 裡三處 `<MultiPersonDisplay … measured`)的父層分別是
    // `flex w-full min-w-0` 與 `flex-1 min-w-0`,寬度由外層決定、**不受本元件內容影響**,
    // 量它才是 `getAvatarStackVisibleCount` jsdoc 講的 availablePx。
    const box = el.parentElement ?? el
    // **2026-09-07(B1)修:`width='hug'` 下量父層還是會自我回饋。**
    //
    // hug 的 field wrapper 是 `w-fit max-w-full`(field-wrapper.tsx#fieldWrapperStyles)—— 它的寬度
    // **就是內容決定的**,所以裡面那層 `flex-1 min-w-0` 也跟著內容縮:少畫一顆 →
    // 父層變窄 → 再少畫一顆,棘輪只是往上搬了一層,沒有被拆掉。
    //
    // 拆法是只看**不隨內容變**的量:外層給的寬,扣掉欄位裡頭像以外的東西(`avatar-stack-overflow.ts` `measureStackAvailablePx`)。
    //
    // 只有依內容寬走這條;填滿寬、固定寬與沒有 field wrapper 的用法(people-picker.tsx#PeoplePicker 顯示態根節點那個
    // `flex w-full min-w-0`)直接量父層 —— 那時父層的寬由外層決定,而容器裡的內距與同排的東西已經扣好。
    // 2026-10-28:這段量法搬進 `avatar-stack-overflow.ts` `measureStackAvailablePx`,編輯態(people-picker.tsx)同一支
    //(編輯態原本量自己那一格,依內容寬時同一個棘輪,r-F3 缺陷 K)。
    // 觀察對象在每一格都有一個,所以欄寬重分配、捲軸出現消失、列重掛,都會讓畫面上
    // 每一個 reviewers 儲存格同時收到通知。若每次通知都重量一遍外框開銷,就是
    // 「一次欄寬變動 × 視窗內幾十格 × 每格三次強制版面」。CPU 剖析(dpr2 + CPU×6)量到
    // 這支回呼 self time 102.7ms,而 main 前 15 名裡根本沒有它。
    //
    // 寬度沒變就直接返回,連 getAvatarStackVisibleCount 與 setState 都不必跑。
    let lastAvailable = -1
    return [box, () => {
      // 版面還沒好(story 切換過渡、display:none、圖未載入)→ 0:不量外框開銷、不快取垃圾值,下次回呼再量
      const [availablePx, write] = measureStackAvailablePx(box, value.length, AVATAR_STACK_AVATAR_PX[size])
      // (用 0 去算會鎖進收縮態且不再復原。)
      if (availablePx <= 0) { lastAvailable = -1; write?.(); return }
      // 寬度沒變就不必再跑分配計算與 setState(觀察對象是儲存格父層,一次欄寬變動會同時
      // 喚醒畫面上每一格)。
      if (availablePx === lastAvailable) return write
      lastAvailable = availablePx
      const visible = getAvatarStackVisibleCount({
        availablePx,
        total: value.length,
        avatarPx: AVATAR_STACK_AVATAR_PX[size],
      })
      return () => {
        write?.()
        const active = document.activeElement
        heldFocus.current = !el.contains(active) ? null : active?.matches('[data-overflow-indicator]') ? focusStopsOf(el).length - 1 : -1
        setMeasuredCount(visible)
      }
    }]
  }, [size, value])
  // 掛上時在 insertion effect 登記,第一個跑到的 layout effect 替大家一起算(avatar-stack-overflow.ts `joinStack`)
  React.useInsertionEffect(() => (stacks ? joinStack(stackId, stackOf) : undefined), [stackId, stacks, stackOf])
  React.useLayoutEffect(() => {
    const el = containerRef.current, stack = stacks && el && stackOf(el)
    if (!stack) return
    const [box, calc] = stack
    // 觀察誰與為什麼不會繞圈,見 `watchStackRoom`。
    return watchStackRoom(box, calc)
  }, [stacks, stackOf])

  // 握著焦點的那一個卸載了 → 焦點交給接替它的那一個,不掉到 body:頭像被收進「+N」→「+N」(最後一個停點);「+N」不見了 → 這次放回來的第一個
  React.useLayoutEffect(() => {
    const held = heldFocus.current
    heldFocus.current = null
    const el = containerRef.current
    if (held === null || !el || document.activeElement !== document.body) return
    const stops = focusStopsOf(el)
    ;(stops[held] ?? stops[stops.length - 1] ?? focusTargetOutside(el))?.focus({ preventScroll: true })
  }, [measuredCount])

  if (!value || value.length === 0) return <span className="text-foreground">{emptyDisplay}</span>

  const resolvedMax = measured && measuredCount !== null ? measuredCount : (max ?? 3)
  const people = value.map(resolvePerson)
  const visible = people.slice(0, resolvedMax)
  const hidden = people.slice(resolvedMax)
  const overflow = hidden.length

  // 只剩 1 人:回退到單人顯示(頭像 + 名字),**連同單人的互動**——沒有移除 ×,傳了 onRemove 也一樣(people-picker.spec.md §C / §E;BL-098)
  if (people.length === 1) {
    return <PersonDisplay value={value[0]} size={size} disabled={disabled} />
  }

  // 2026-05-14 item-anatomy SSOT fix(per codex+Layer A 共識):outer items-start + avatar stack
  // 鎖 first-line baseline(整 stack 是 prefix slot,h-[1lh] 對齊 first line)。
  // 項目總數含 +N(它是最後一項、在最下層)。
  const stackCount = visible.length + (overflow > 0 ? 1 : 0)
  // `align-top`:放進一段文字的行框裡(例:DescriptionList 的值)時,沒有字的行內盒照基線放、頭像的底坐在字的基線上,
  // 那一行會多出字母下伸的那一截(工單詳情「關注者」列比純文字列高 6.5px,BL-598);靠行頂後一行高的頭像疊剛好佔滿第一行、不撐高
  // (比錨線高的東西置中、不撐高那一列,description-list.spec.md「標籤與值的對齊」;寫法同 LinkInput 連結的 `align-top`)。
  // 父層是 flex / grid 時 vertical-align 不起作用,其他呼叫處不變。
  return (
    <span ref={containerRef} data-stack-id={stacks ? stackId : undefined} className="inline-flex items-start min-w-0 align-top">
      <ItemPrefix className="!justify-start"><span className={cn('inline-flex items-center min-w-0', AVATAR_STACK_CLASS)}>
      {visible.map((person, i) => {
        // **2026-05-07 v15.11 Bug D 升級 SSOT**:visible avatar 也支援 inline dismiss
        // (對齊 user directive:avatar = tag)。Dismiss overlay 走 `AvatarDismissOverlay`
        // 共用 SSOT(下方 export),Combobox tagRenderer / 此處 / 任何 future avatar consumer
        // 都用同一視覺 — 紅圈 X 對齊 avatar 右上,hover/focus-visible 才顯。
        const handleDismiss = onRemove ? () => onRemove(value![i]) : undefined
        return (
          <span key={person.name + i} className={cn(AVATAR_STACK_ITEM_CLASS, 'group/avatar')} style={avatarStackItemStyle(i, stackCount)}>
            <PersonAvatar
              person={person}
              size={size}
              stacked
              dismissCutout={!!handleDismiss}
              disabled={disabled}
            />
            {handleDismiss && <AvatarDismissOverlay onRemove={handleDismiss} label={person.name} />}
          </span>
        )
      })}
      {overflow > 0 && (
        // +N 也是堆疊的一項:包一層 item,結構與頭像項目相同(item > 觸發點 > 圓),挖空才對得上。
        <span className={AVATAR_STACK_ITEM_CLASS} style={avatarStackItemStyle(visible.length, stackCount)}>
        <OverflowIndicator
          count={overflow}
          size={size}
        >
          {hidden.map((person, i) => (
            <Tag
              key={person.name + i}
              color="neutral"
              size="sm"
              // Tag.avatar 是 ReactNode(非 AvatarData object)——傳 <Avatar> 元素。
              // Tag 內部用 `w-4 h-4 rounded-full` 容器 slot,Avatar 填滿 object-cover。
              // **hoverCard 必帶**(avatar.spec.md DS-wide canonical:所有 person avatar 必 hover → ProfileCard)。
              // 跟 PersonAvatar 共用 `buildPersonProfileCard` helper 確保顯示資訊一致。
              avatar={
                <Avatar
                  src={person.avatarUrl}
                  alt={person.name}
                  size={16}
                  // disabled field:同 PersonAvatar — 抑制 ProfileCard hoverCard(不可互動)
                  hoverCard={disabled ? undefined : buildPersonProfileCard(person)}
                />
              }
              onRemove={onRemove ? () => onRemove(value![resolvedMax + i]) : undefined}
            >
              {person.name}
            </Tag>
          ))}
        </OverflowIndicator>
        </span>
      )}
      </span></ItemPrefix>
    </span>
  )
}
MultiPersonDisplay.displayName = 'MultiPersonDisplay'

// ── AvatarDismissOverlay ────────────────────────────────────────────────────
// SSOT for「person avatar overlay dismiss」(2026-05-07 v15.12;原標「user confirmed」,查無 user 原話 → AI 推導)。
//
// **Visual canonical**(反相配色,跟 Tag / Avatar 的中性實心款同一組):
//   - **12×12 圓**(固定,不隨 field size 變)
//   - **外層:中性實心底的實色版 `--color-neutral-9-opaque` 配 `--inverse-fg`** —— 淺色主題深底白 ×,深色主題自動對調(color.spec.md「`--inverse-*` namespace」)。
//     用實色版:× 疊在頭像邊緣上,淺色的 `--color-neutral-9` 是 85% 的黑,底下的東西會混進來。
//   - **內層:平常透明,滑過 `--inverse-neutral-hover`、按住 `--inverse-neutral-active`**(同檔「現有配對一覽」反相底上的透明子元素);是半透明的,所以要另一層疊在實心底上。
//     × 凸到右邊那一項身上的那一截,由那一項讓開(avatar.tsx `AVATAR_STACK_PREV_DISMISS_CLASS`,2026-12-26)。
//   - 沿革:0.1.0-beta.161 以前中灰底白 ×;162 到 167 中灰底深 ×(AI 改的,沒問過 user);2026-12-23 改淺灰底深 ×;2026-12-26 改成現在這組 ——
//     user 看前後圖問 × 的配色「如果跟solid toast 那個黑底配白字的樣子如何？」、「如果合理可以直接改」。要再換 = 產品 / UI / UX 決策,先問 user。
//   - **X icon size=10 strokeWidth=3**(比 12 的底小一圈,四周各留 1px;粗細規則 SSOT →
//     packages/design-system/ds-canonical/references/ui-dev-rules.md「小尺寸 icon stroke 補償」)
//   - **位置 `absolute 「-top-px」 -right-1`**(top -1px / right -4px,右緣凸出 avatar 外 4px —
//     v15.15 起上下左右不對稱【AI 推導:原標「user-confirmed」,查無 user 原話】,理由見下方註解)
//
// **a11y**(codex P1 fix):`opacity-0` 而非 `display:none` — element 在 DOM/tab-order,
// keyboard tab 可達。滑過頭像,或鍵盤焦點在頭像群組裡(`:focus-visible`)時 `opacity-100`(條件只寫在下方 className 一處)。
//
// **Why centralize**:Combobox tagRenderer (PeoplePicker stack mode) + MultiPersonDisplay
// dismiss 共用 SSOT,改 1 處全 sync(M17 propagation)。
function AvatarDismissOverlay({ onRemove, label }: { onRemove: () => void; label: string }) {
  const { t } = useI18n()
  return (
    <button
      type="button"
      // 不擋冒泡(BL-214,同 Tag ×):宿主自己略過(觸發欄位 lib/pointer-press.ts FIELD_TRIGGER_OWN_CLICK 認 data-collection-remove)
      onClick={() => onRemove()}
      data-collection-remove
      // 讀屏名稱:I18nProvider `people-picker.remove` → DS 預設(只換字的來源;× 的出現條件照 people-picker.spec.md §D)
      aria-label={t('people-picker', 'remove', (name: string) => `移除 ${name}`)(label)}
      // **Position(2026-05-07 v15.15)**:asymmetric top -1px / right -4px — field padding-y
      // (4px sm/md)緊 → top 只 -1px 安全;padding-x 12px 寬鬆 → right 凸 4px 達 badge canonical visual。
      // 兩軸不同的位移 = 由頭像與欄位尺寸的限制決定。
      // 幾何只有一個住所 `AVATAR_DISMISS_OVERLAY_PX`(avatar.tsx):Avatar 用同一組數字在頭像上挖 × 底下的洞。
      style={{ top: AVATAR_DISMISS_OVERLAY_PX.top, right: AVATAR_DISMISS_OVERLAY_PX.right, width: AVATAR_DISMISS_OVERLAY_PX.size, height: AVATAR_DISMISS_OVERLAY_PX.size }}
      className={[
        'absolute z-10',
        'inline-flex items-center justify-center',
        // **12×12,與底下頭像之間的縫是從頭像上挖出來的**(Avatar `dismissCutout`,由 PersonAvatarTag 傳;2026-09-26 待辦總帳 N49):
        // 此前是 `[box-shadow:0 0 0 2px var(--surface)]` 畫一圈當縫,深色 `--surface` 半透明 → 在頁面 / 卡片 / 滑過列上各是一圈錯色;
        // 挖空露出真正的底,不需要知道底色(同 avatar.tsx 狀態圓點 / 計數徽章 / 頭像堆疊);右邊那一項挖同一個圓(`AVATAR_STACK_PREV_DISMISS_CLASS`)。
        // 聚焦時的藍框由全域 `:focus-visible` 外描邊畫,不再與白環搶同一個 box-shadow 屬性。
        'rounded-full',
        // 配色見上方「Visual canonical」
        'group/dismiss bg-[var(--color-neutral-9-opaque)] text-inverse-fg', // @primitive-color-allow: 反相底的實色版,color.spec.md「`--inverse-*` namespace」有登記這顆移除鈕
        // a11y(codex P1 fix):opacity 而非 display:none — element 在 DOM/tab-order,
        // keyboard 可達。滑過頭像,或鍵盤焦點在頭像群組裡(`:focus-visible`)時出現 ——
        // 用 has-[:focus-visible] 不用 focus-within:滑鼠點過頭像(打開名片)也會讓 focus-within 成立,
        // × 會一直亮到焦點離開(規則同 item-anatomy.tsx `SUFFIX_HOVER_REVEAL_BY_GROUP`;與 avatar.tsx `AVATAR_OWN_CUTOUT_CLASS` 的挖洞成對)。
        // **此行是移除鈕可見性的唯一 gating,刪掉 = 全部恆顯**(2026-08-05 anchor:撤 A 案時
        // 連同本行一起刪除,造成桌機 stack 所有 avatar 的 X 無條件顯示;mechanical guard
        // 見 scripts/tests/test-hover-revealed-affordances.mjs)。
        'opacity-0 group-hover/avatar:opacity-100 group-has-[:focus-visible]/avatar:opacity-100',
        // **不恆顯**(2026-08-05 user 否決前一版 A 案:「一般狀態直接把所有成員 avatar
        // 的 X 都秀出來,這樣看起來超亂」)。
        // 瞬間出現,不寫 transition-opacity(tokens/motion/motion.spec.md「hover 回饋不做過渡」;2026-09-26 延伸到滑過才出現的按鈕,待辦總帳 L9 / N4(3))。
      ].join(' ')}
    >
      <span className="inline-flex size-full items-center justify-center rounded-full group-hover/dismiss:bg-inverse-neutral-hover group-active/dismiss:bg-inverse-neutral-active">
        <X size={10} strokeWidth={3} aria-hidden />
      </span>
    </button>
  )
}

// ── PersonAvatarTag(Combobox tagRenderer SSOT for stack mode)─────────────
// PeoplePicker `multiDisplay='stack'` 模式 wraps Combobox,tagRenderer 不能用 Tag pill
// (那是 pill mode),改 render 此元件 — Avatar overlap 視覺 + AvatarDismissOverlay。
// 對齊 user directive:avatar 與 tag 是同一個概念,差別只在視覺,SSOT 一致(2026-05-07 v15.13)。
//
// **架構**(v15.13 重構):本元件**不自包** `group/avatar` / `-ml-[var(--avatar-stack-overlap)]` overlap wrapper,
// 因 Combobox `tagRenderer` 結果會被內部 `<div shrink-0>` 包成 measurement wrapper
// (useOverflowCount 必要)。把 overlap + group 拉到 Combobox 的 `tagWrapperClassName`
// 上,sibling-level overlap + group selector 才能正確 chain → AvatarDismissOverlay 的
// `group-hover/avatar:opacity-100` 才會通。
//
// **挖空(2026-09-26)**:本元件拿不到自己是第幾顆,但不需要 —— Avatar `stacked` 的挖空由結構決定
//(所在 wrapper 前面有看得見的堆疊項目才挖;Combobox 量寬時 `hidden` 的 wrapper 不算),
// 見 avatar.tsx「頭像堆疊」段、people-picker.spec.md §D row 1。
function PersonAvatarTag({
  person, size = 'md', onRemove,
}: {
  person: PersonData
  size?: 'sm' | 'md' | 'lg'
  onRemove?: () => void
}) {
  return (
    <>
      <PersonAvatar person={person} size={size} stacked dismissCutout={!!onRemove} />
      {onRemove && <AvatarDismissOverlay onRemove={onRemove} label={person.name} />}
    </>
  )
}
PersonAvatarTag.displayName = 'PersonAvatarTag'

export { PersonDisplay, MultiPersonDisplay, PersonAvatarTag, buildPersonProfileCard, resolvePerson }
