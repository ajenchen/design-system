/**
 * Public 元件(2026-07-04 Q8 拍板升 public,原 @internal 標記移除)。
 * 理由:avatar.spec.md「Avatar HoverCard 原則」(「任何 person avatar,hover 必出現 ProfileCard(HoverCard)」)要求 consumer 直接
 * import ProfileCard + ProfileCardDefaultActions 組 HoverCard — 按 ui-development.md
 * 唯一判準(DS 想讓 consumer 直接用 = public)internal 標記是 governance bug;
 * 世界級對照:Atlassian ProfileCard 同為 public standalone。
 */
// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
import * as React from 'react'
import { MessageCircle, Phone } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Avatar, type AvatarData, type AvatarProps } from '@/design-system/components/Avatar/avatar'
import { PresenceDot } from '@/design-system/components/Avatar/avatar-presence-dot'
import { Button, type ButtonProps } from '@/design-system/components/Button/button'
import { DescriptionList, DescriptionItem } from '@/design-system/components/DescriptionList/description-list'
import { ScrollArea } from '@/design-system/components/ScrollArea/scroll-area'
import { ItemContent } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { OVERLAY_AVAILABLE_HEIGHT } from '@/design-system/tokens/elevation/overlay-geometry'
import { useI18n } from '@/design-system/lib/i18n/i18n-context'
import { dsDevWarn } from '@/design-system/lib/dev-warnings'

/**
 * ProfileCardDefaultActions — canonical 預設 action 組合
 *
 * ── 為什麼需要 export ──
 * ProfileCard 的 action 列在世界級 chat/contact app 是「關係型快速動作」的 canonical
 * (看到一個人最常做的下一步就是找他講話):**Chat / Message + Audio call**。
 * 跨 consumer(avatar.principles / profile-card.stories / future product code)應該用
 * 同一組預設,避免每個範例各自發明 action 組合,讓 reader 誤以為 action 會隨情境自動變。
 *
 * ── 使用方式(hover context 必含 onViewMore — canonical owner 見 avatar.spec.md「onViewMore 為 hover context 必含」段;顯示條件見 profile-card.spec.md「View More」節)──
 *   <ProfileCard name="..." actions={<ProfileCardDefaultActions />} onViewMore={...} />
 *
 * ── 何時要換成自訂 action ──
 * - Single-action 情境(只要「傳訊息」)→ consumer 傳 `<Button size="sm">傳訊息</Button>`(與預設動作同為 sm:卡片在 HoverCard 裡,
 *   overlay-chrome-sizing.spec.md「Size canonical」HoverCard 列 = sm,這一格由使用端照表寫)
 * - 特定情境的 action(管理員「撤銷邀請」/ HR「離職管理」)→ consumer 自訂
 * - 非人員關係動作(「訂購此商品」)→ 根本不應該用 ProfileCard
 *
 * 傳訊息 + 語音通話 是 **default**,不是 **only**——consumer 可覆寫,但需有明確理由。
 */
/** 預設動作的文案(Partial 傳入、與 DS 預設合併 —— 同 FileViewer `labels` 先例)。 */
export interface ProfileCardDefaultActionsLabels {
  chat: string
  audioCall: string
}

// i18n-allow: DS 預設文案(中文;lib/i18n/README.md「Fallback chain」3)—— consumer 經 `labels` 覆寫。
// 2026-10-20 前寫死英文 Chat / Audio call、不能覆寫(獨立驗證 OV-10)。
// 用 `satisfies` 不用型別標註:下方 t() 第三個參數 `DEFAULT_ACTION_LABELS.chat` 才解析到這裡的字面值(scripts/lib/i18n-catalog.mjs 跟過去認預設字;
// 標成介面型別時屬性指到介面的宣告,認不到)。
const DEFAULT_ACTION_LABELS = {
  chat: '傳訊息',
  audioCall: '語音通話',
} satisfies ProfileCardDefaultActionsLabels

/** ProfileCardDefaultActions 的兩顆預設動作(`actionStates` 的鍵) */
export type ProfileCardDefaultAction = 'chat' | 'call'

export const ProfileCardDefaultActions = ({
  onChat,
  onCall,
  actionStates,
  labels: labelsOverride,
}: {
  /** 傳訊息按鈕 handler(2026-07-06 user 拍板:預設鈕必可接線,未傳 = dev-warn;PersonData.onChat 自動 forward) */
  onChat?: () => void
  /** 語音通話按鈕 handler(按下直接撥出;不開選單,所以不畫下拉箭頭 —— BL-044) */
  onCall?: () => void
  /**
   * 個別停用某一顆(2026-12-04,BL-185;例:對方離線不能通話、外部來賓不能傳訊息)。欄位同 Button 的 `disabled` + `disabledReason`:
   * 給原因 = Tab 停得到、按了不做事、Tooltip 說原因、讀屏念原因;沒給原因照舊原生停用。PersonData.actionStates 自動 forward。
   */
  actionStates?: Partial<Record<ProfileCardDefaultAction, Pick<ButtonProps, 'disabled' | 'disabledReason'>>>
  /** 文案覆寫(傳訊息 / 語音通話) */
  labels?: Partial<ProfileCardDefaultActionsLabels>
}) => {
  // 文案:prop(`labels`)→ I18nProvider 的 `profile-card` 那一組 → DS 預設中文(lib/i18n/README.md「Fallback chain」;
  // 經 PersonDisplay / PeoplePicker / DataTable 人員格浮出的名片沒有 prop 可傳,靠第 2 層換字 —— user F1「預設語言是中文」、WM 要能傳英文)
  const { t } = useI18n()
  const labels: ProfileCardDefaultActionsLabels = {
    chat: labelsOverride?.chat ?? t('profile-card', 'chat', DEFAULT_ACTION_LABELS.chat),
    audioCall: labelsOverride?.audioCall ?? t('profile-card', 'audioCall', DEFAULT_ACTION_LABELS.audioCall),
  }
  // Dev-mode warning(對齊本檔 defaultFieldValues dev-warn 先例):預設 actions 沒接 handler
  // = 按鈕點了永遠沒反應(2026-07-06 D4 finding);production 必傳 callback 或自組 actions。
  if (process.env.NODE_ENV !== 'production' && !onChat && !onCall) {
    dsDevWarn(
      'profile-card/default-actions-without-handlers',
      '[DS ProfileCard] ProfileCardDefaultActions 未接 onChat/onCall——按鈕點擊無反應。請傳入 callback(PersonData.onChat/onCall 會自動 forward)或自組 actions。'
    )
  }
  return (
    <>
      <Button variant="tertiary" size="sm" startIcon={MessageCircle} onClick={onChat} {...actionStates?.chat}>{labels.chat}</Button>
      {/* 不畫下拉箭頭:按下直接撥出、不開選單(button.spec.md「Icon › 指示按鈕會開啟下一層」;待辦 BL-044,0.1.0-beta.154 拿掉) */}
      <Button variant="tertiary" size="sm" startIcon={Phone} onClick={onCall} {...actionStates?.call}>{labels.audioCall}</Button>
    </>
  )
}

/**
 * ProfileCard — 人員 HoverCard 的內容元件
 *
 * ── Status 對齊 Avatar presence canonical(2026-04-20;2026-12-19 五態,BL-425) ──
 * status type 直接取 Avatar 的 `status`(`online | busy | do-not-disturb | away | offline`)
 * (本 DS 自己的取名;Teams 所用 Fluent 2 的 PresenceBadge 是 available / away / busy / do-not-disturb / offline…,
 * 「在線」叫 available 不叫 online,`do-not-disturb` 照它的寫法:https://github.com/microsoft/fluentui/blob/8830c10bfb2f4c1bdd540287b09713b9679cd1ad/packages/react-components/react-badge/library/src/components/PresenceBadge/PresenceBadge.types.ts#L4-L12 )。
 * 狀態列的點用公開零件 PresenceDot(`../Avatar/avatar-presence-dot.tsx`;畫法與 Avatar 右下角同一份 `../Avatar/avatar-presence.tsx`:
 * 五種形狀、顏色走 `--status-*` semantic token,獨立於 success/error/warning,避免語義衝突),size md = 16 的圖示格、點 14
 *(profile-card.spec.md「Status 區」;10 → 14 出自 BL-426 決策頁,user 回「共用零件 可以」)。
 *
 * ── Avatar 對齊 ──
 * 跟 FileItem rich 統一:右側 text column 用 justify-center + minHeight=avatar(item-anatomy.spec.md「前綴比兩行字高:字對前綴置中」:64 頭像比兩行字高)。
 * 短文字置中於 avatar,長文字(多行名字)自然撐高。
 *
 * ── Info fields ──
 * 狀態訊息 / ID / 員工編號 等唯讀屬性全部用 DescriptionList 家族
 * 承載(不手刻 dt/dd),canonical 由 DS primitive own。
 */

const AVATAR_SIZE = 64

type StatusType = NonNullable<AvatarProps['status']>

/** ProfileCard 自己的文案(狀態 / 狀態訊息 / 兩個預設欄位);Partial 傳入、與 DS 預設合併。「查看更多」沿用既有的 `viewMoreLabel`。 */
export interface ProfileCardLabels {
  status: Record<StatusType, string>
  statusMessage: string
  id: string
  employeeNumber: string
}

// i18n-allow: DS 預設文案(中文;lib/i18n/README.md「Fallback chain」3)—— consumer 經 `labels` 覆寫。
// 狀態五組字與 Avatar 設計規格「Status 形狀(五態)」表同一組(線上 / 忙碌 / 請勿打擾 / 離開 / 離線);「ID」是通用縮寫,不翻。
// 2026-10-20 前寫死英文 Online / Away / Busy / Offline / Status message / Employee number / View more、不能覆寫(獨立驗證 OV-10)。
// `satisfies` 不用型別標註:理由同上方 DEFAULT_ACTION_LABELS
// 請勿打擾的字抽成常數:鍵名有連字號,下面 t() 若寫 DEFAULT_LABELS.status['do-not-disturb'](方括號取值),
// i18n 目錄掃描(scripts/lib/i18n-catalog.mjs)只認點號取值與常數名,會把這個預設字當成寫死的中文;寫常數名兩處共用同一份字
const DO_NOT_DISTURB_LABEL = '請勿打擾'
const DEFAULT_LABELS = {
  status: { online: '線上', away: '離開', busy: '忙碌', 'do-not-disturb': DO_NOT_DISTURB_LABEL, offline: '離線' },
  statusMessage: '狀態訊息',
  id: 'ID',
  employeeNumber: '員工編號',
} satisfies ProfileCardLabels

/**
 * ProfileCard SSOT — 預設 field keys(現行 v15.7:default 只 `id` + `employeeNumber`;
 * v11 always-render 為歷史脈絡,已退役 — 見下方 2026-05-07 註解 + render 處 v12 註解)
 *
 * ── 為什麼 SSOT ──
 * User explicit rule:「所有 namecard 預設顯示的資訊都是要一樣完整的」。前 v10 props
 * 全 optional + body conditional render → consumer 漏傳 fields 視覺缺 section,每個範例
 * 各自不一致(同 person 在 DataTable / PeoplePicker / avatar.principles 看起來不同)。
 *
 * v11 canonical(歷史):ProfileCard 當時 always renders 4 default sections — 缺 data → 顯
 * `EMPTY_PLACEHOLDER`("-")。現行:default fields 縮為 2(v15.7)+ status 條件 render(v12),
 * 「視覺結構 SSOT 在此元件,不依賴 consumer」原則不變。
 *
 * ── 對齊 world-class ──
 * 人員卡是固定欄位表
 * 都是 fixed schema(role / email / location / department / department / pronouns 等),
 * 不會因為某 user 沒填 phone 整個 phone field 不見 — 缺 = 顯 `Not set` 或留白。
 *
 * ── 為什麼 placeholder 不 hide ──
 * Hide → consumer 不知道少傳 → 視覺漂移;Placeholder → 永遠看到「該欄該有」+ dev-warn 提示
 * consumer 補資料,自動防漂移(M19 ensure-canonical 對齊)。
 */
// **2026-05-07 v15.7 user directive**:default render 只 `id` + `employeeNumber` 兩個。
// Email / Phone / Department / Location 等其他 description 一律 opt-in by consumer 透過
// `fields` array prop。對齊 user 明確「應該確保所有都只有這兩個,因為我並沒有要求你要選其他的」。
export const NAMECARD_DEFAULT_FIELD_KEYS = ['id', 'employeeNumber'] as const
type ProfileCardDefaultFieldKey = typeof NAMECARD_DEFAULT_FIELD_KEYS[number]

const FIELD_PLACEHOLDER = '-'

export interface ProfileCardProps extends React.HTMLAttributes<HTMLDivElement> {
  name: string
  avatar?: AvatarData
  subtitle?: string
  status?: StatusType
  statusMessage?: React.ReactNode
  actions?: React.ReactNode
  /**
   * Consumer 傳的 field 資料(partial)。預設 keys 走 `NAMECARD_DEFAULT_FIELD_KEYS` —
   * 只有 id / employeeNumber 兩個 default field 永遠 render(缺資料顯 `-`);email / phone /
   * department / location 等其他欄位一律 opt-in by consumer 透過本 prop 傳入。Consumer 想新增
   * 自訂 field 直接傳入(在 default 之後 append),想 override default key value 也直接傳。
   */
  fields?: { label: string; value: React.ReactNode }[]
  /**
   * Default field 的真實值。Object key = NAMECARD_DEFAULT_FIELD_KEYS 之一。
   * 缺 key(或值是 null / undefined)→ render placeholder `-`。Dev mode **逐 key 檢查值**:值缺(沒給 / null / undefined / 空字串)
   * 而且沒被 `fields` 的同名欄位取代時 console.warn,列出缺的欄名,提醒消費者補資料。
   */
  defaultFieldValues?: Partial<Record<ProfileCardDefaultFieldKey, React.ReactNode>>
  onViewMore?: () => void
  /** 「查看更多」鍵的文字(預設「查看更多」) */
  viewMoreLabel?: string
  /**
   * 停用「查看更多」(2026-12-04,BL-185;例:沒有權限看完整個人頁)。欄位同 Button 的 `disabled` + `disabledReason`:
   * 給原因 = Tab 停得到、按了不做事、Tooltip 說原因、讀屏念原因;沒給原因照舊原生停用。
   */
  viewMoreState?: Pick<ButtonProps, 'disabled' | 'disabledReason'>
  /** 文案覆寫(狀態 / 狀態訊息 / ID / 員工編號);Partial,與 DS 預設合併。`status` 可只給部分狀態 */
  labels?: Partial<Omit<ProfileCardLabels, 'status'>> & { status?: Partial<ProfileCardLabels['status']> }
}

// code-quality-allow: long-function — foundational composite main body — 拆 sub-fn 會複雜化 local state / ref / context binding
const ProfileCard = React.forwardRef<HTMLDivElement, ProfileCardProps>(
  (
    {
      name,
      avatar,
      subtitle,
      status,
      statusMessage,
      actions,
      fields,
      defaultFieldValues,
      onViewMore,
      viewMoreLabel: viewMoreLabelProp,
      viewMoreState,
      labels: labelsOverride,
      className,
      style,
      ...props
    },
    ref,
  ) => {
    // v12 canonical:default fields 永遠 render(缺資料顯 placeholder),consumer 自訂
    // fields 在 default 之後 append。Status section 為條件 render(status undefined →
    // 整 block 隱藏,見下方 render 處)— v11「永遠 render + placeholder」已退役。
    //
    // **Dedup canonical(2026-05-07 v15.8 fix Bug E)**:consumer 的 `fields` array 若含
    // label 撞 default(eg. 「ID」「員工編號」),consumer 值 win — defaults 那一行
    // 跳過(否則 same label 連 render 兩次,如 default placeholder `-` + consumer 真值)。
    // 理由:人員卡「一 label 一 row」+ React `key` 唯一性。預設欄位的值正規寫法是 `defaultFieldValues`,
    // 撞名時 DEV warn 指出來(那一筆應該搬去 defaultFieldValues);2026-11-16 起訊息不再稱它「舊寫法 / 遷移期」。
    // 文案:prop → I18nProvider 的 `profile-card` 那一組 → DS 預設中文(同 ProfileCardDefaultActions;lib/i18n/README.md「Fallback chain」)
    // 鍵逐一寫成字面字串(不經包一層的 pick)—— scripts/gates/static/i18n-label-catalog.mjs 由 t() 呼叫讀出字表的鍵
    const { t } = useI18n()
    const labels: ProfileCardLabels = {
      statusMessage: labelsOverride?.statusMessage ?? t('profile-card', 'statusMessage', DEFAULT_LABELS.statusMessage),
      id: labelsOverride?.id ?? t('profile-card', 'id', DEFAULT_LABELS.id),
      employeeNumber: labelsOverride?.employeeNumber ?? t('profile-card', 'employeeNumber', DEFAULT_LABELS.employeeNumber),
      status: {
        online: labelsOverride?.status?.online ?? t('profile-card', 'statusOnline', DEFAULT_LABELS.status.online),
        away: labelsOverride?.status?.away ?? t('profile-card', 'statusAway', DEFAULT_LABELS.status.away),
        busy: labelsOverride?.status?.busy ?? t('profile-card', 'statusBusy', DEFAULT_LABELS.status.busy),
        'do-not-disturb': labelsOverride?.status?.['do-not-disturb'] ?? t('profile-card', 'statusDoNotDisturb', DO_NOT_DISTURB_LABEL),
        offline: labelsOverride?.status?.offline ?? t('profile-card', 'statusOffline', DEFAULT_LABELS.status.offline),
      },
    }
    const viewMoreLabel = viewMoreLabelProp ?? t('profile-card', 'viewMore', '查看更多') // i18n-allow: DS 預設(中文);prop / I18nProvider 可換
    const idLabel = labels.id
    const employeeNumberLabel = labels.employeeNumber
    const { allFields, missingDefaultKeys } = React.useMemo(() => {
      const fieldLabel: Record<ProfileCardDefaultFieldKey, string> = { id: idLabel, employeeNumber: employeeNumberLabel }
      const consumerLabels = new Set((fields ?? []).map((f) => f.label))
      // 被 consumer `fields` 同名欄位取代的預設欄不畫、也不算缺值(同一份去重集合,下方 dev 警告用)
      const shownKeys = NAMECARD_DEFAULT_FIELD_KEYS.filter((key) => !consumerLabels.has(fieldLabel[key]))
      const defaults = shownKeys.map((key) => ({
        label: fieldLabel[key],
        value: defaultFieldValues?.[key] ?? FIELD_PLACEHOLDER,
      }))
      const missing = shownKeys.filter((key) => {
        const value = defaultFieldValues?.[key]
        return value == null || value === ''
      })
      return { allFields: fields && fields.length > 0 ? [...defaults, ...fields] : defaults, missingDefaultKeys: missing }
    }, [defaultFieldValues, fields, idLabel, employeeNumberLabel])

    // Dev warn:consumer 透過 `fields` 傳了跟預設欄位同名的 label → 指出來(預設欄位的值走 `defaultFieldValues`)
    if (process.env.NODE_ENV !== 'production' && fields) {
      const duplicateEntry = fields.find((f) => f.label === idLabel || f.label === employeeNumberLabel)
      if (duplicateEntry) {
        dsDevWarn(
          'profile-card/field-duplicates-default',
          `[ProfileCard] "${name}":fields[].label="${duplicateEntry.label}" duplicates a default field ` +
          `(it replaces the default row). Pass default field values via defaultFieldValues={{ id, employeeNumber }} ` +
          `(NAMECARD_DEFAULT_FIELD_KEYS).`,
          { subject: name },
        )
      }
    }

    // Dev mode warn:**逐欄檢查值**,有預設欄位缺值就列出缺的欄名(避免漂移成 placeholder-only)。
    // 缺值 = 沒給 key、或值是 null / undefined / 空字串,而且這一欄沒被 consumer `fields` 的同名欄位取代(上方 allFields 同一份去重集合)。
    // 2026-11-26(workspace F 組 F2)前只在「整個 defaultFieldValues 物件沒傳」時警告 —— PersonDisplay / PeoplePicker / DataTable
    // 人員格經 `buildPersonProfileCard` 一律傳 `{ id, employeeNumber }` 物件,兩個值都是 undefined 也不警告。
    if (process.env.NODE_ENV !== 'production' && missingDefaultKeys.length > 0) {
      dsDevWarn(
        'profile-card/default-field-value-missing',
        `[ProfileCard] "${name}":default field value missing for ${missingDefaultKeys.join(', ')} — ` +
        `pass it via defaultFieldValues={{ ${missingDefaultKeys.join(', ')} }} (NAMECARD_DEFAULT_FIELD_KEYS). ` +
        `For other description items (email/phone/department/location etc),use \`fields\` prop array.`,
        { subject: name },
      )
    }

    // Layout canonical(2026-04-23):Header + Actions 固定上,Body(status + fields)可捲動,
    // View more 固定下。**ProfileCard 自己約束高度**,不依賴 consumer HoverCardContent 設 flex:
    //   - `style.maxHeight = OVERLAY_AVAILABLE_HEIGHT`(tokens/elevation/overlay-geometry.ts;2026-11-24 前是 class 裡
    //     hover-card → popover → 100vh 兩層後備值):HoverCard / Popover 裡繼承 Radix popper 寫在外殼上的可用高;standalone 落到 100vh 後備值
    //   - 內部 `flex flex-col + overflow-hidden`:Header(shrink-0)+ Body(flex-1 min-h-0 ScrollArea)
    //     + Footer(shrink-0)三層 chrome
    // 這是 overlay-surface 的 Header / Body / Footer 三層 chrome(內容多時只有 Body 捲動)。
    return (
      <div
        ref={ref}
        className={cn('w-[320px] flex flex-col overflow-hidden', className)}
        style={{ maxHeight: OVERLAY_AVAILABLE_HEIGHT, ...style }}
        {...props}
      >
        {/* ── HEADER(固定): profile + actions ── */}
        <div className="shrink-0 flex flex-col">
          <div className="flex items-start gap-3 px-4 py-3">
            <Avatar
              src={avatar?.src}
              alt={avatar?.alt ?? name}
              color={avatar?.color}
              size={AVATAR_SIZE}
              status={status}
              className="shrink-0"
            />
            {/* ProfileCard typography:label body-lg(16/1.5) + desc body(14/1.5) = reading mode + size="lg"。
                labelClassName escape hatch 加 font-medium(card context 語意)+ labelTruncate=false 允許 wrap。 */}
            <ItemContent
              label={name}
              description={subtitle}
              mode="reading"
              size="lg"
              labelTruncate={false}
              labelClassName="text-body-lg font-medium text-foreground"
              className="justify-center"
              style={{ minHeight: AVATAR_SIZE }}
            />
          </div>

          {/* Action buttons — 均分空間 + 填滿格子(canonical):多個 action 等寬瓜分容器,
              單一 action 也撐滿容器。`grid grid-flow-col auto-cols-fr` + `[&>*]:w-full`。
              世界級對照:iOS contact card / macOS contact / LinkedIn profile card 的 action row。 */}
          {actions && (
            <div className="grid grid-flow-col auto-cols-fr gap-2 px-4 pb-3 [&>*]:w-full">
              {actions}
            </div>
          )}
        </div>

        {/* ── BODY(可捲動,v12 status-conditional 2026-05-14):status + fields ──
            **v12 rule**(記為 user 拍板的轉述,原話查無 = AI 推導「不應該顯示『狀態沒有被設定』,production 每 user 一定有
            presence state,undefined 頂多是 loading transient 還沒讀到」):status undefined →
            隱藏整 status badge + status message block(loading 期間 skip),禁 render「Status not
            set」這種 placeholder(語義錯,user presence 不會「沒設定」)。**ProfileCard-specific 不外推
            至 DS 其他元件**(FileItem / DescriptionList / DataTable cell 各自 placeholder 邏輯
            unrelated)。Fields section 仍 always-render(info schema 性質)。 */}
        <ScrollArea className="flex-1 min-h-0 border-t border-divider">
          {/* Status section:`status` defined 才 render(v12 conditional canonical) */}
          {status && (
            <div className="px-4 py-3 flex flex-col gap-3">
              <div className="flex items-center gap-2 px-3 py-2 bg-muted rounded-md">
                {/* 狀態列的字是 text-body = md 列的字級 → 16 的圖示格、點 14(avatar.spec.md「PresenceDot(公開零件)」)。
                    固定傳 md:名片可能從 lg 列的頭像打開(浮層的 React context 跟著觸發點),不能跟著那一列變 18 */}
                <PresenceDot status={status} size="md" />
                <span className="text-body">{labels.status[status]}</span>
              </div>
              {/* Status message — 只在 status defined 才 render(語意配對:status badge + status
                  message 是一組;沒 status 就沒 status message)。缺 statusMessage 顯 placeholder。 */}
              <DescriptionList>
                <DescriptionItem label={labels.statusMessage}>
                  {statusMessage ?? <span className="text-foreground">{FIELD_PLACEHOLDER}</span>}
                </DescriptionItem>
              </DescriptionList>
            </div>
          )}

          {/* Fields section:status defined 才有 border-t separator;無 status section 時去除 border-t(因 ScrollArea 起點已有上方 border-t,不重疊) */}
          <div className={cn('px-4 py-3', status && 'border-t border-divider')}>
            {/* 欄位值加 break-words:兩欄並排、每欄約 136px(320 − 左右內距 32 − 欄距 16,除以 2)。description-list.spec.md「無障礙」長值換行那條,直式的兩條規則同時要守 ——
                自然流文字依字詞換行(「Engineering / Platform」在空白處斷),沒有空白的長字串(email / URL)由 consumer 讓它能斷、不畫進右邊那一欄。
                ProfileCard 的欄位值兩種都有,所以用 break-words(overflow-wrap: break-word:一個字放不下才在字中斷,同 item-anatomy.tsx / tooltip.tsx / inline-edit.tsx);
                break-all 會讓多字值從字中間斷(「Engineering / Platfor」+「m」)。2026-10-20 前沒加 → 設計規格頁的 ada.chen@example.com 疊在「團隊」那欄上。
                閘:overlay-story-contract R13(不畫進旁欄)+ R14(多字值只在空白處斷) */}
            <DescriptionList cols={2}>
              {allFields.map((f) => (
                <DescriptionItem key={f.label} label={f.label}>
                  {f.value === FIELD_PLACEHOLDER
                    ? <span className="text-foreground">{FIELD_PLACEHOLDER}</span>
                    : <span className="break-words">{f.value}</span>}
                </DescriptionItem>
              ))}
            </DescriptionList>
          </div>
        </ScrollArea>

        {/* ── FOOTER(固定): View more,py-3 canonical(12px,比一般 link 按鈕多呼吸) ── */}
        {onViewMore && (
          <div className="shrink-0 border-t border-divider px-4 py-3">
            <Button variant="link" size="sm" onClick={onViewMore} className="w-full" {...viewMoreState}>{viewMoreLabel}</Button>
          </div>
        )}
      </div>
    )
  },
)
ProfileCard.displayName = 'ProfileCard'

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const nameCardMeta = {
  component: 'ProfileCard',
  family: null, // non-family composite / overlay / layout
  variants: {

  },
  sizes: {

  },
  states: [], // 唯讀 person-info template,無自身互動 state（hover/active/focus/disabled 屬子 Button/Avatar）
  tokens: {
    bg: ['bg-muted'],
    fg: ['text-foreground'],
    ring: [],
  },
} as const

export { ProfileCard }
