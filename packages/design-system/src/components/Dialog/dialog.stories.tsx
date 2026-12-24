import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Archive, ChevronUp, ChevronDown, MoreVertical, Pencil, Plus, User, Bell, BellOff, Palette, Globe, Search, SearchX, Trash2, Users, Webhook, X } from 'lucide-react'
import {
  Dialog, DialogTrigger, DialogContent, DialogHeader, DialogBody, DialogFooter, DialogTitle, DialogClose, DialogPaneHeader, DialogPaneTitle,
} from './dialog'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/design-system/components/Tabs/tabs'
import { Button } from '@/design-system/components/Button/button'
import { Field, FieldLabel, FieldDescription, FieldError, FieldGroup, useFormValidation } from '@/design-system/components/Field/field'
import { Input } from '@/design-system/components/Input/input'
import { Textarea } from '@/design-system/components/Textarea/textarea'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { DescriptionList, DescriptionItem } from '@/design-system/components/DescriptionList/description-list'
import { ItemAvatar, ItemContent, ROW_TEXT_PADDING } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { Empty } from '@/design-system/components/Empty/empty'
import { Switch } from '@/design-system/components/Switch/switch'
import { Command, CommandList, CommandGroup, CommandItem } from '@/design-system/components/Command/command'
import { DataTable, DataTableCellContent, type DataTableColumnDef } from '@/design-system/components/DataTable/data-table'
import { ScrollArea } from '@/design-system/components/ScrollArea/scroll-area'
import { Select } from '@/design-system/components/Select/select'
import { SidebarProvider, SidebarGroup, SidebarGroupContent, SidebarMenu, SidebarMenuItem, SidebarMenuButton } from '@/design-system/components/Sidebar/sidebar'
import { PeoplePicker } from '@/design-system/components/PeoplePicker/people-picker'
import type { PersonData } from '@/design-system/components/PeoplePicker/person-display'
import { demoPersonData, samplePersonCard, demoPersonPhoto, type DemoPersonName } from '@/design-system/stories-helpers/scene/person-card'
import { MEMBER_ACCESS_OPTIONS, PROJECT_MEMBERS, RemoveMemberConfirm, type MemberAccess, type ProjectMember } from '@/design-system/stories-helpers/scene/project-members'
import { DataToolbar } from '@/design-system/stories-helpers/scene/data-toolbar'
import { SaveButtons, SaveFooter } from '@/design-system/stories-helpers/scene/save-buttons'

/**
 * 通知設定 —— 對話框裡直接改的設定列
 *
 * 一列一個開關 = 自帶標題的 `<Switch label description>`(switch.spec.md「設定列 vs 水平 Field」,2026-10-21 S1 甲):
 * 標題 + 說明在左、開關在列尾對齊標題第一行、整列可點、讀屏名稱只念標題;單行列高 = 欄位高(2026-10-27 Q6 甲),
 * 列與列之間 = loose(layoutSpace.spec.md 規則 3 跨範疇 + parallel:每列各管一件事,不是同一組選項)。
 * 外框走 DialogBody 預設(頂 tight、底 bottom = A-S7:最後一個元素是一般元素);字級由 Switch 自帶(reading:標題 text-body、說明 14px)。
 */
function NotificationSettings() {
  const [email, setEmail] = useState(true)
  const [push, setPush] = useState(false)
  const [slack, setSlack] = useState(true)
  const items = [
    { key: 'email', title: '電子郵件通知', desc: '接收每日摘要到信箱', checked: email, onChange: setEmail },
    { key: 'push', title: '推播通知', desc: '即時推送到桌面通知', checked: push, onChange: setPush },
    { key: 'slack', title: 'Slack 整合', desc: '提及時自動發送到 #notifications', checked: slack, onChange: setSlack },
  ]
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="tertiary">通知設定</Button>
      </DialogTrigger>
      {/* 三列設定疊成一欄 → 預設 md(dialog.spec.md「寬度檔位」) */}
      <DialogContent height="hug">
        <DialogHeader>
          <DialogTitle>通知設定</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <div className="flex flex-col gap-[var(--layout-space-loose)]">
            {items.map((n) => (
              <Switch key={n.key} label={n.title} description={n.desc} checked={n.checked} onCheckedChange={n.onChange} />
            ))}
          </div>
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="tertiary">關閉</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/**
 * 成員列 demo 共用 data + row —「長內容」與「主體放清單」大 item 共用同一 anatomy,
 * 避免兩份重複 markup(EXAMPLE_REDUNDANT 收斂,2026-06-11)。
 * - item-anatomy Family 2 快速找:[ItemAvatar 查表 32] [ItemContent scanning:名字 medium + 說明 12px];上下 = ROW_TEXT_PADDING.scanning
 * - list-as-region canonical:item 自帶 `px-loose` → 前緣對齊 header 標題;成員列不可點 → 無 hover 底色
 *   (overlay-surface.spec.md「底色有無不是 List-as-region 的判定條件」;hover 只給「再點會發生什麼」有答案的列)
 * - Person avatar canonical:hover 必出現 ProfileCard(DS-wide rule,見 avatar.spec.md)
 * - description = 「職稱｜ID｜員工編號」(full-width 「｜」separator;世界級成員卡以職稱辨識工作身份)
 */
const MEMBER_ROLES = ['Design', 'Engineering', 'Product', 'Research'] as const
// 照片走照片名冊(stories-helpers/data/people.ts):這份清單 25 人,一人一張臉,合格的臉只有 26 張;「設定」對話框的四人來自 scene/project-members.tsx,各跟這份清單裡一人同臉(閘 demo-people-roster-invariant 看不到從別的模組來的名字),還沒換。
// 2026-11-15 前 30 人;名冊重篩後合格的臉只剩 29 張,拿掉 Peggy Qin;2026-11-17 再剔除 3 張 → 剩 26 張,拿掉 Mark Tseng / Sophia Fei / Tom Liang;2026-12-24「設定」對話框當時的一位候選人用了同一張臉 → 拿掉 Elena Xu(候選人後來換了,清單維持 25 人)
// (理由見 people.ts DEMO_FACE_UNUSABLE 檔頭;清單只需「長到要捲」,不讓人改顯示縮寫)
const MEMBERS: { name: DemoPersonName; empId: string; empNum: string }[] = [
  { name: 'Alan Chen', empId: 'D-0042', empNum: 'EMP-1001' },
  { name: 'Betty Wu', empId: 'E-0183', empNum: 'EMP-1002' },
  { name: 'Charlie Lee', empId: 'D-0127', empNum: 'EMP-1003' },
  { name: 'Diana Kim', empId: 'M-0055', empNum: 'EMP-1004' },
  { name: 'Ethan Park', empId: 'E-0210', empNum: 'EMP-1005' },
  { name: 'Fiona Lin', empId: 'D-0098', empNum: 'EMP-1006' },
  { name: 'George Ho', empId: 'E-0271', empNum: 'EMP-1007' },
  { name: 'Hana Yu', empId: 'M-0019', empNum: 'EMP-1008' },
  { name: 'Ivan Sun', empId: 'D-0145', empNum: 'EMP-1009' },
  { name: 'Julia Shen', empId: 'E-0302', empNum: 'EMP-1010' },
  { name: 'Kevin Hsu', empId: 'D-0076', empNum: 'EMP-1011' },
  { name: 'Lydia Cao', empId: 'M-0088', empNum: 'EMP-1012' },
  { name: 'Nina Pan', empId: 'D-0031', empNum: 'EMP-1014' },
  { name: 'Oscar Lo', empId: 'E-0249', empNum: 'EMP-1015' },
  { name: 'Ray Tang', empId: 'D-0192', empNum: 'EMP-1017' },
  { name: 'Uma Jiang', empId: 'M-0043', empNum: 'EMP-1020' },
  { name: 'Victor Ren', empId: 'E-0168', empNum: 'EMP-1021' },
  { name: 'Wendy Xia', empId: 'D-0059', empNum: 'EMP-1022' },
  { name: 'Xavier Ma', empId: 'E-0296', empNum: 'EMP-1023' },
  { name: 'Yuki Du', empId: 'D-0081', empNum: 'EMP-1024' },
  { name: 'Zach Feng', empId: 'M-0024', empNum: 'EMP-1025' },
  { name: 'Amy Zhao', empId: 'D-0163', empNum: 'EMP-1026' },
  { name: 'Brad Fan', empId: 'E-0207', empNum: 'EMP-1027' },
  { name: 'Cathy Miao', empId: 'M-0102', empNum: 'EMP-1028' },
  { name: 'Derek Qu', empId: 'D-0140', empNum: 'EMP-1029' },
]

// 名片的狀態與狀態訊息成對(線上卻寫「休假中」是自相矛盾,profile-card.spec.md「Status 區」;2026-10-20 前四種狀態全用同一句 OOO,獨立驗證 OV-V01)
const MEMBER_PRESENCE = [
  { status: 'online', message: '今天在台北辦公室' },
  { status: 'busy', message: '會議中,15:00 後回覆' },
  { status: 'away', message: '休假中,週一回來' },
  { status: 'offline', message: '已下線,明早 9:00 上線' },
] as const

function MemberRow({ member, index }: { member: (typeof MEMBERS)[number]; index: number }) {
  const role = MEMBER_ROLES[index % MEMBER_ROLES.length]
  const presence = MEMBER_PRESENCE[index % MEMBER_PRESENCE.length]
  const avatarSrc = demoPersonPhoto(member.name, 80)
  return (
    // 成員列不能被點(listitem、無 onClick)→ 不給 hover 底色:hover 回饋要誠實回答「再點會發生什麼」
    // (item-anatomy.spec.md「選中 × 互動疊加」表;overlay-surface.spec.md「不適用」那條:成員名單這種展示列,走 Family 2 手組)
    // 成員名單 = 快速找(說明是職稱 | ID | 員工編號這類辨認用的短資料):上下 = 快速找那一排的共用寫法、頭像查表 32、名字 medium
    // (item-anatomy.spec.md「兩種閱讀模式」「列的上下留白」「Avatar 尺寸選擇」);左右 = 清單列自帶 loose(overlay-surface.spec.md「List-as-region in overlay body」)
    <div
      role="listitem"
      // @layout-space-magic-ok: 頭像 ↔ 姓名 12px = 頁面列表的頭像到文字(item-anatomy.spec.md「消費元件預設」頁面列表 gap-3)
      className={`flex items-start gap-3 px-[var(--layout-space-loose)] ${ROW_TEXT_PADDING.scanning.md}`}
    >
      {/* 名片走全 DS 同一支建構器(buildPersonProfileCard,經 stories-helpers/scene/person-card.tsx):副標 = 列上的「職稱｜ID｜員工編號」,
          預設欄位 ID / 員工編號與副標同值;傳訊息 / 語音通話 / 查看更多接 demoPersonActions(2026-10-28 前接空函式,點了沒反應) */}
      <ItemAvatar
        mode="block"
        src={avatarSrc}
        alt={member.name}
        hoverCard={samplePersonCard({
          name: member.name,
          avatarSrc,
          subtitle: `${role}｜${member.empId}｜${member.empNum}`,
          id: member.empId,
          employeeNumber: member.empNum,
          status: presence.status,
          statusMessage: presence.message,
        })}
      />
      <ItemContent
        mode="scanning"
        className="flex-1"
        label={member.name}
        labelClassName="font-medium"
        description={`${role}｜${member.empId}｜${member.empNum}`}
      />
    </div>
  )
}

type Story = StoryObj

const meta: Meta = {
  title: 'Design System/Components/Dialog/展示',
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
    docs: { description: { component: '需要先確認一件事或填完短表單才能回到原頁時，用 Dialog。需要對照原頁內容時，用 Sheet。' } },
  },
}
export default meta

/**
 * 對話框裡的表單走 `useFormValidation`(2026-10-01;form-validation.spec.md 可執行層):改過的欄位第一下 Esc 回復、第二下才關對話框
 * (keyboard-model-canonical.md「焦點所在的控件自己那一層也算一層」);沒有表單引擎的 `<Input>` 沒有「原值」可回復,Esc 直接關 ——
 * DS 自己的表單範例因此一律接 hook,預覽看到的就是裁示的行為。沒有 `<form>`:footer 鈕 `onClick={() => void form.handleSubmit()}`(規則 8b 的寫法)。
 * 送出成功 → Toast 再關閉(form-validation.spec.md「Submit 成功宣告」;user 2026-10-01 逐字「…然後送出成功跳提示」,文案是 AI 依 toast.spec 句型擬的)。
 * 建立表單每次打開都是空白的:打開那一刻 `reset()`(AI 推導)—— 取消、Esc、送出成功關閉都會經過下一次打開;關閉當下不清,收起動畫期間欄位不會先閃成空白。
 */
function CreateProjectDialogForm() {
  const [open, setOpen] = useState(false)
  const form = useFormValidation({
    initialValues: { name: '', description: '' },
    validate: { name: (v) => (String(v).trim() ? undefined : '專案名稱必填') },
    onSubmit: () => {
      toast({ variant: 'success', title: '專案已建立' })
      setOpen(false)
    },
  })
  const handleOpenChange = (next: boolean) => {
    if (next) form.reset()
    setOpen(next)
  }
  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button>建立專案</Button>
      </DialogTrigger>
      {/* 建立專案:兩個欄位的短表單,開啟期間內容高度不會變 → hug(spec「高度軸」判準);幾個欄位疊成一欄 → 預設 md(spec「寬度檔位」) */}
      <DialogContent height="hug">
        <DialogHeader>
          <DialogTitle>建立專案</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <div className="flex flex-col gap-[var(--layout-space-loose)]">
            <Field required invalid={!!form.errors.name}>
              <FieldLabel>專案名稱</FieldLabel>
              <Input placeholder="例:Q3 設計改版" {...form.getInputProps('name')} />
              <FieldError>{form.errors.name}</FieldError>
            </Field>
            <Field>
              <FieldLabel>描述</FieldLabel>
              <Input placeholder="一句話介紹專案目標..." {...form.getInputProps('description')} />
              <FieldDescription>選填，簡述專案用途</FieldDescription>
            </Field>
          </div>
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="tertiary">取消</Button>
          </DialogClose>
          <Button variant="primary" loading={form.isSubmitting} onClick={() => void form.handleSubmit()}>建立</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export const WithForm = {
  name: '表單',
  parameters: {
    docs: {
      description: { story: '名稱留白時，離開欄位或按「建立」都會在下方說明原因。改過的欄位按一次 Esc 先還原，再按一次才關閉。建立成功後對話框關閉，並跳出提示。' },
    },
  },
  // Toast 的 Toaster:每個獨立 story root 掛一個(toast.spec.md「app-level-one 是強制合約」允許 Storybook 各 story root 一個)
  render: () => (
    <>
      <Toaster />
      <CreateProjectDialogForm />
    </>
  ),
}

// 「長內容」的「查看成員」。名單打開後不會增減 → hug(spec「高度軸」判準);25 人比畫面高,外框停在上限、由主體捲動。
// initiallyOpen 只給 test-only「長內容:開啟狀態」用:視覺基準 dialog-long-content 驗的是撐滿 + 主體捲動,所以那一則維持 fill。
// 讀者看的「長內容」不傳 = 按了才開(D2 甲)。同一支元件兩處共用,寫法同 stories-helpers/scene/status-filter-popover.tsx 的 StatusFilterPopover。
// 參數不叫 defaultOpen:dialog-coexistence-invariant 的靜態段會把 `defaultOpen={defaultOpen}` 右邊那個字讀成「預設開著」,
// 誤判讀者版「長內容」(它不傳,是關著的);讀者版真的開著與否由同一支閘的瀏覽器段量 docs 頁 [role=dialog] 可見數
function LongMemberListDialog({ initiallyOpen = false }: { initiallyOpen?: boolean }) {
  return (
    <Dialog defaultOpen={initiallyOpen}>
      <DialogTrigger asChild>
        <Button variant="tertiary">查看成員</Button>
      </DialogTrigger>
      <DialogContent height={initiallyOpen ? 'fill' : 'hug'}>
        <DialogHeader>
          <DialogTitle>成員列表</DialogTitle>
        </DialogHeader>
        {/* Body 放 list canonical(2026-05-01):body 撤左右 chrome padding(`!px-0`)+ list outer
            wrapper 自帶 `py-2`(menu group 8px breathing)+ item 自帶 `px-loose`(前緣對齊 header 標題)。
            上下:清單外框標 data-layout-region="unbounded",body 頂與底由容器自己判成 0(layoutSpace.css;2026-11-27 起頂部也自判,不再寫 !pt-0 / !pb-0)。
            成員列不可點,沒有 hover 底色(overlay-surface.spec.md:底色有無不是 List-as-region 的判定條件)。
            25 筆(MEMBERS 全名冊)超出 viewport → body 區捲動,標題列與頁尾留在原位。 */}
        <DialogBody className="!px-0">
          {/* List-as-region 清單外框上下 8px 由清單自己帶(overlay-surface.spec.md「List-as-region in overlay body」判定條件「list outer wrapper 自帶 `py-2`」;規格登記的寫法 overlay-list-region,間距分類器認得,不需豁免) */}
          <div role="list" data-layout-region="unbounded" className="flex flex-col py-2">
            {MEMBERS.map((m, i) => (
              <MemberRow key={m.empNum} member={m} index={i} />
            ))}
          </div>
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="tertiary">關閉</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export const LongContent = {
  name: '長內容',
  parameters: {
    docs: {
      description: { story: '「查看成員」只能看，名單比畫面高時只捲中間，標題和頁尾留在原位。「選擇標籤」勾選後按「套用」才生效，按「取消」或直接關閉都會保留原本的標籤。' },
    },
  },
  // 按了才開(D2 甲:不要一進頁就開著);開著的畫面由 test-only「長內容:開啟狀態」那則給截圖與閘
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-loose)] items-start">
      <LongMemberListDialog />
      <TagPickerDialog />
    </div>
  ),
}

// 觸發鈕後面還有一層確認 → 預設樣式、不加 danger,紅色留給確認框最後那一顆(button.spec.md「danger prop — 語意意圖」;user 2026-12-23 改,之前是登記簿 E14 的 secondary + danger);
// 標題一行寫出動作(登記簿 E17「header 只需要寫"是否刪除任務"之類的文案就好了吧?」)、內文寫出對象;確認後跳 Toast 再關閉
export const Destructive = {
  name: '危險操作',
  parameters: {
    docs: {
      description: { story: '按下「刪除專案」後還會再確認，所以入口鈕不用紅色。確認框寫出要刪哪個專案、刪除後無法復原，紅色只給真的會刪除的那一顆。按 Esc、點遮罩或按「取消」都不會刪除。' },
    },
  },
  render: () => (
    <>
      <Toaster />
      <Dialog>
        <DialogTrigger asChild>
          <Button variant="tertiary">刪除專案</Button>
        </DialogTrigger>
        {/* 確認刪除:單一決策的確認框,開啟期間內容高度不會變 → hug(spec「高度軸」判準);只有一件事 → sm(spec「寬度檔位」);
            後果句綁成說明(aria-describedby,讀屏開啟時連同標題念出;dialog.spec.md「A11y 預設」確認框的後果句) */}
        <DialogContent height="hug" width="sm" aria-describedby="destructive-delete-project-consequence">
          <DialogHeader>
            <DialogTitle>是否刪除專案</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <p id="destructive-delete-project-consequence" className="text-body">確定要刪除「Q3 設計改版」?刪除後無法復原。</p>
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="tertiary">取消</Button>
            </DialogClose>
            <DialogClose asChild>
              <Button variant="primary" danger onClick={() => toast({ variant: 'success', title: '專案已刪除' })}>刪除</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  ),
}

const TAG_OPTIONS = ['Bug', 'Feature', 'Improvement', 'Research', 'Documentation', 'Refactor', 'Test'] as const

// 選擇標籤:勾選只改暫存、按「套用」才寫回並關閉,觸發鈕顯示已套用的標籤(同 popover.stories.tsx 篩選面板的「暫存 → 套用」);
// 2026-10-28 前只有「關閉」,列可以點卻選不了(稽核 M097)。footer 只有取消與套用:沒有全選 / 重設的需求就不放(選取類 footer 順序〔UD-H15〕)
function TagPickerDialog() {
  const [open, setOpen] = useState(false)
  const [applied, setApplied] = useState<string[]>(['Bug'])
  const [staged, setStaged] = useState<string[]>(applied)
  const handleOpenChange = (next: boolean) => {
    if (next) setStaged(applied)
    setOpen(next)
  }
  const toggle = (tag: string) => setStaged((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]))
  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="tertiary">{applied.length ? `標籤:${applied.join('、')}` : '選擇標籤'}</Button>
      </DialogTrigger>
      {/* 一份勾選清單 = 一個控制項 → sm(spec「寬度檔位」) */}
      <DialogContent height="hug" width="sm">
        <DialogHeader>
          <DialogTitle>選擇標籤</DialogTitle>
        </DialogHeader>
        <DialogBody className="!px-0">
          {/* 上下:CommandList 自帶邊緣標記 unbounded,body 頂與底由容器自己判成 0(layoutSpace.css;頂部判法略過 cmdk 的讀屏標籤),只撤左右。
              小 item 純文字 label → 選單列(menu-like 內容在 dialog 內用 menu primitive)。
              容器用 Command(cmdk)而不是裸 MenuItem + `role="list"`:
              menu-item.spec.md「何時用 / 何時不用」禁止裸用 MenuItem(會失去鍵盤與焦點管理),而且 MenuItem 帶
              `role="option"`,外層若是 `role="list"` 是壞掉的無障礙父子關係(option 的合法父層是 listbox)。
              Command 自帶方向鍵導覽與 role="listbox",CommandGroup 自帶 py-2 = menu group 的 8px 呼吸。
              列的水平內距在 **Command 根**設一次:`gutter="surface"`(= `--item-px: var(--layout-space-loose)`,16px;2026-11-15 前手寫 style),
              整份清單一起換 → 列的最前緣對齊 dialog header / footer。禁止寫在單列 className:
              CommandItem 是兩層,會跟內層相加(2026-09-17 實測 16+12=28px)。
              token owner: item-anatomy.spec.md「Token: --item-px」(預設 var(--field-px) 12px)。 */}
          <Command label="標籤選項" gutter="surface">
            <CommandList>
              <CommandGroup>
                {TAG_OPTIONS.map((t) => (
                  <CommandItem key={t} value={t} checkbox checked={staged.includes(t)} onSelect={() => toggle(t)}>
                    {t}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="tertiary">取消</Button>
          </DialogClose>
          <Button variant="primary" onClick={() => { setApplied(staged); setOpen(false) }}>套用</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ListBody —— body 放清單(overlay-surface.spec.md「List-as-region in overlay body」):body 撤 chrome padding、
// list wrapper 自帶 py-2、item 自帶 px-loose(可點的列另帶 hover 底色;成員列不可點,不帶)。三則對應三種清單密度(item-anatomy Family 2 / 選單列)。
// (2026-10-28 前這段寫在 JSDoc,Autodocs 會把它當說明顯示給讀者;稽核 L136)
// membersOpen 只給 test-only「主體放清單:開啟狀態」用(視覺基準 dialog-list-body 拍它:「查看成員」那一則開著);
// 「主體放清單」不傳 = 三則都按了才開(D2 甲)。寫法同 stories-helpers/scene/status-filter-popover.tsx 的 StatusFilterPopover
function ListBodyDialogs({ membersOpen = false }: { membersOpen?: boolean }) {
  return (
    <div className="flex flex-col gap-[var(--layout-space-loose)] items-start">
      {/* 大 item:頭像 32 + title + description(頭像大小照 item-anatomy.spec.md「Avatar 尺寸選擇」快速找 md;對齊 user 期望 + FileItem rich) */}
      <Dialog defaultOpen={membersOpen}>
        <DialogTrigger asChild>
          <Button variant="tertiary">查看成員</Button>
        </DialogTrigger>
        {/* 成員清單 → 預設 md(spec「寬度檔位」) */}
        <DialogContent height="hug">
          <DialogHeader>
            <DialogTitle>成員列表</DialogTitle>
          </DialogHeader>
          {/* 清單外框標 data-layout-region="unbounded":body 頂與底由容器自己判成 0(layoutSpace.css),只撤左右(列自帶 px-loose) */}
          <DialogBody className="!px-0">
            {/* List-as-region 清單外框上下 8px 由清單自己帶(overlay-surface.spec.md「List-as-region in overlay body」判定條件「list outer wrapper 自帶 `py-2`」;規格登記的寫法 overlay-list-region,間距分類器認得,不需豁免) */}
            <div role="list" data-layout-region="unbounded" className="flex flex-col py-2">
              {MEMBERS.slice(0, 6).map((m, i) => (
                <MemberRow key={m.empNum} member={m} index={i} />
              ))}
            </div>
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="tertiary">關閉</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 開啟快照只放開著的那一則:另外兩個觸發鈕會被開著的對話框蓋住,點不到也拍不到(layout-body-edges 把它們判成「點了沒開」= 儀器失效,e017c41c CI) */}
      {!membersOpen && (
        <>
          {/* 中 item:title+desc + 右側直接 Switch 設定(in-modal 操作,不 navigate)
              user Image 9 指出 modal 內 list item 通常可直接被設定 */}
          <NotificationSettings />

          {/* 小 item:純文字 label(密集);勾選暫存、按「套用」才寫回(overlay-surface.spec.md「暫存選擇 + Save CTA 才 commit → Dialog + MenuItem」) */}
          <TagPickerDialog />
        </>
      )}
    </div>
  )
}

// 量測依據:scripts/gates/browser/layout-body-edges-invariant.mjs(「通知設定」三列開關)、scripts/gates/browser/overlay-story-contract-invariant.mjs(成員名片、讀屏描述);讀者看「長內容」。
export const ListBody = {
  name: '主體放清單',
  tags: ['test-only'],
  // 三則範例對應三種清單密度(觸發鈕寫使用者會按的動作,密度註記住這裡 —— 2026-10-20 前寫在觸發鈕上,獨立驗證 OV-14);
  // 三則都是按了才開(D2 甲:不要一進頁就開著)
  parameters: {
    docs: {
      description: { story: '比較三種清單。用「查看成員」辨認人員，在「通知設定」直接切換開關，或在「選擇標籤」勾選多項後按「套用」。' },
    },
  },
  render: () => <ListBodyDialogs />,
}

// 主體只有空狀態(2026-11-27,產品 canary 回報 H10):從分享連結打開一筆已經不存在的任務。
// 主體只放一個 Empty、不寫任何 class:DialogBody 內層撐滿主體可視高(ScrollArea fillY + 內層 min-h-full),由 layoutSpace.css 讓它在可視區正中、上下同值
// (empty.spec.md「垂直定位」有框 → 垂直置中;垂直置中的狀態不套規則 4 的結論留白)。高度用預設 fill:同一個對話框找得到時換成任務內容(dialog.spec.md「高度軸」)。
// 沒有可做的事 → 頁尾只有「關閉」;開啟時焦點落在它(dialog.spec.md「A11y 預設」開啟落點)。閘:header-first-gap 的 dialog-empty-centered。
function TaskNotFoundDialog() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="tertiary">開啟分享連結 WM-208</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>WM-208</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <Empty icon={SearchX} title="找不到這個任務" description="它可能已被刪除,或你沒有這個專案的存取權限" />
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="tertiary">關閉</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// 量測依據:scripts/gates/browser/header-first-gap-invariant.mjs、scripts/data/layout-body-edges-exceptions.json;讀者看設計規格「狀態行為」。
export const EmptyBody = {
  name: '主體只有空狀態',
  tags: ['test-only'],
  parameters: {
    docs: {
      description: { story: '開啟一筆已不存在的任務。對話框裡只有空狀態時，訊息會自動置中。' },
    },
  },
  render: () => <TaskNotFoundDialog />,
}

// 大檔位 lg —— 有一件東西本身就寬:這裡是一張表格(dialog.spec.md「寬度檔位」選檔規則「有一件很寬 → lg」)。
// 真實場景:匯入 CSV 之前的預覽(「確認要匯入哪些」那一步):表格列出解析出來的任務,按「匯入」才寫進專案。
// 只有文字的對話框不用 lg;表格在 lg 放不下、又不能橫向捲動時才往上一檔 xl。開啟期間內容不變 → hug(spec「高度軸」)。
type ImportPreviewRow = { id: string; title: string; assignee: string; status: string; due: string }
const IMPORT_PREVIEW_ROWS: ImportPreviewRow[] = [
  { id: 'r1', title: '結帳頁加入 Apple Pay', assignee: 'Alan Chen', status: '待處理', due: '2026-07-18' },
  { id: 'r2', title: '發票資訊欄位驗證', assignee: 'Betty Wu', status: '待處理', due: '2026-07-22' },
  { id: 'r3', title: '付款失敗重試流程', assignee: 'Charlie Lee', status: '進行中', due: '2026-07-29' },
  { id: 'r4', title: '訂單確認信改版', assignee: 'Diana Kim', status: '待處理', due: '2026-08-05' },
  { id: 'r5', title: '購物車數量上限提示', assignee: 'Ethan Park', status: '待處理', due: '2026-08-08' },
  { id: 'r6', title: '結帳流程漏斗埋點', assignee: 'Fiona Lin', status: '待處理', due: '2026-08-12' },
]
// 欄位型別 string:純文字格走 DataTable 的單行截斷(data-table.spec.md「Cell 單行截斷原則」);每欄給保留寬(meta.width,同 data-table.stories 的 Product 欄),
// 合計 576 放得進 lg 的內容寬(md 密度 608、lg 密度 592)—— 選檔規則「內容不得橫向捲動」(dialog.spec.md「寬度檔位」);多出來的寬由欄自己長滿
const IMPORT_PREVIEW_COLUMNS: DataTableColumnDef<ImportPreviewRow>[] = [
  { accessorKey: 'title', header: '標題', meta: { type: 'string', width: 232 } },
  { accessorKey: 'assignee', header: '指派人', meta: { type: 'string', width: 128 } },
  { accessorKey: 'status', header: '狀態', meta: { type: 'string', width: 96 } },
  { accessorKey: 'due', header: '截止日', meta: { type: 'string', width: 120 } },
]

function ImportPreviewDialog() {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="tertiary">預覽匯入的任務</Button>
      </DialogTrigger>
      <DialogContent height="hug" width="lg">
        <DialogHeader>
          <DialogTitle>匯入預覽 · q3-tasks.csv</DialogTitle>
        </DialogHeader>
        <DialogBody>
          {/* 說明 ↔ 表格 = tight(說明替下面這張表命名 = labeling,layoutSpace.spec.md「親疏 3 級」functional 交互;同 ProgressBar「匯入客戶名單」) */}
          <div className="flex flex-col gap-[var(--layout-space-tight)]">
            <p className="text-body">以下 {IMPORT_PREVIEW_ROWS.length} 筆任務會加入「Q3 設計改版」,欄位依檔案第一列的名稱對應。</p>
            <DataTable columns={IMPORT_PREVIEW_COLUMNS} data={IMPORT_PREVIEW_ROWS} getRowId={(r) => r.id} maxHeight="none" aria-label="即將匯入的任務" />
          </div>
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="tertiary">取消</Button>
          </DialogClose>
          <Button variant="primary" onClick={() => { setOpen(false); toast({ variant: 'success', title: `已匯入 ${IMPORT_PREVIEW_ROWS.length} 筆任務` }) }}>
            匯入 {IMPORT_PREVIEW_ROWS.length} 筆任務
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// 量測依據:scripts/gates/browser/layout-body-edges-invariant.mjs 的對照組;讀者看設計規格「尺寸對照表」。
export const LargeWithTable = {
  name: '大檔位:對話框裡放表格',
  tags: ['test-only'],
  parameters: {
    docs: {
      description: { story: '匯入前先預覽表格。欄位要能同時看清楚，放不下時再加寬對話框。' },
    },
  },
  render: () => (
    <>
      <Toaster />
      <ImportPreviewDialog />
    </>
  ),
}

// 超大檔位 xl —— 兩欄並排:主內容 + 一欄資訊(dialog.spec.md「寬度檔位」選檔規則「兩欄 → xl」)。xl 是建議上限;比它更大的內容先考慮改成頁面或側板。
// 組合照 overlay-surface.spec.md「兩欄 dialog 組合」四條(2026-07-10 user 拍板:組合,不做元件):① 各欄自帶 ScrollArea 獨立捲動(padding 進內層 div,
// 左右 px-loose、上下同 DialogBody 由容器自己給 —— 內層 div 宣告 data-layout-body="fill",底依最後一個東西照 layoutSpace.spec.md 規則 4);② 右欄 <aside> 自帶 border-l border-divider,從 body 頂貫到底;③ 欄底 footer(留言框)釘在左欄內,
// 消費 DialogFooter(= SurfaceFooter chrome);④ header 全寬,分欄從 body 才開始。Archetype:WM WorkItemDetailDialog / file-viewer.tsx InfoPanel(spec 同段)。
// 右欄寬 288(w-72)= WM 工作項詳情同一欄寬。留言會增加 → 預設高度 fill(spec「高度軸」判準)。
// 送出鈕在留言空白時停用:同 FileViewer 展示「評論側欄」的送出鈕(file-viewer.stories.tsx)。
// 標題列的操作(actions slot,dialog.spec.md「Header actions slot」):操作對象是對話框承載的這筆任務本身 —— 上一筆 / 下一筆 / ⋮。
// DS 自動在操作與內建 × 之間放分隔線(action-bar.spec.md「五、分隔線規則」第 3 條);按鈕 = `variant="text" iconOnly`(action-bar.spec.md「六、溢出選單」)。
// 換筆時標題、兩欄內容與留言一起換,兩欄捲回頂端(key);留言草稿跟著各自那一筆,切走再回來還在。到頭到尾時停用。
const DETAIL_TASKS = [
  {
    key: 'WM-142',
    title: '結帳流程改版',
    desc: '重新設計結帳步驟，將付款方式與發票資訊合併為單一步驟，預期提升轉換率。',
    acceptance: [
      '付款方式與發票資訊在同一步填完',
      '統一編號與載具條碼送出前先驗格式，錯誤貼在欄位下方',
      '行動版單手可完成付款（主要按鈕在拇指可及範圍）',
    ],
    properties: [
      { label: '狀態', value: '進行中' },
      { label: '指派人', value: 'Alan Chen' },
      { label: '優先度', value: '高' },
      { label: 'Sprint', value: 'Sprint 42' },
      { label: '截止日', value: '2026-07-18' },
      { label: '標籤', value: '結帳、付款' },
    ],
    comments: [
      'Betty Wu：發票欄位的驗證文案我週三前補上。',
      'Charlie Lee：Apple Pay 的沙盒帳號已申請好，測試卡號放在團隊雲端。',
    ],
  },
  {
    key: 'WM-143',
    title: '發票資訊欄位驗證',
    desc: '統一編號與載具條碼在送出前先驗格式，錯誤訊息貼在欄位下方。',
    acceptance: [
      '統一編號不是 8 碼時，說明正確的碼數',
      '載具條碼開頭不是斜線時，提示正確格式',
    ],
    properties: [
      { label: '狀態', value: '待處理' },
      { label: '指派人', value: 'Betty Wu' },
      { label: '優先度', value: '中' },
      { label: 'Sprint', value: 'Sprint 42' },
      { label: '截止日', value: '2026-07-22' },
      { label: '標籤', value: '結帳、發票' },
    ],
    comments: ['Alan Chen：結帳頁和訂單明細頁要用同一份錯誤文案。'],
  },
  {
    key: 'WM-144',
    title: '付款失敗重試流程',
    desc: '付款被拒時保留購物車內容，提供換卡重試，不必重新填寫收件資料。',
    acceptance: [
      '換卡重試時，收件資料與發票資訊都還在',
      '連續失敗三次，改為提供其他付款方式',
    ],
    properties: [
      { label: '狀態', value: '待處理' },
      { label: '指派人', value: 'Charlie Lee' },
      { label: '優先度', value: '高' },
      { label: 'Sprint', value: 'Sprint 43' },
      { label: '截止日', value: '2026-07-29' },
      { label: '標籤', value: '付款' },
    ],
    comments: ['Diana Kim：銀行回傳的錯誤代碼已整理成對照表，放在團隊雲端。'],
  },
]

function TaskDetailTwoColumnDialog() {
  const [index, setIndex] = useState(0)
  const [sent, setSent] = useState<Record<string, string[]>>({})
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const task = DETAIL_TASKS[index]
  const comments = [...task.comments, ...(sent[task.key] ?? [])]
  const draft = drafts[task.key] ?? ''
  const setDraft = (text: string) => setDrafts((all) => ({ ...all, [task.key]: text }))
  const send = () => {
    const text = draft.trim()
    if (!text) return
    setSent((all) => ({ ...all, [task.key]: [...(all[task.key] ?? []), `你：${text}`] }))
    setDraft('')
  }
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="tertiary">開啟任務詳情</Button>
      </DialogTrigger>
      <DialogContent width="xl">
        <DialogHeader
          actions={
            <>
              <Button variant="text" iconOnly size="sm" startIcon={ChevronUp} aria-label="上一筆任務" disabled={index === 0} onClick={() => setIndex((i) => i - 1)} />
              <Button variant="text" iconOnly size="sm" startIcon={ChevronDown} aria-label="下一筆任務" disabled={index === DETAIL_TASKS.length - 1} onClick={() => setIndex((i) => i + 1)} />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="text" iconOnly size="sm" startIcon={MoreVertical} aria-label="更多操作" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => toast({ title: '已複製任務連結' })}>複製任務連結</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => toast({ title: `已複製編號 ${task.key}` })}>複製任務編號</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          }
        >
          <DialogTitle>{task.key} {task.title}</DialogTitle>
        </DialogHeader>
        {/* data-dialog-body:開啟時焦點落在兩欄區第一個互動元素(dialog.tsx onOpenAutoFocus 只認這個標記);DialogBody 自帶單一 ScrollArea,兩欄要各自捲動,所以兩欄區自己組 */}
        <div data-dialog-body className="flex min-h-0 flex-1">
          <div className="flex min-w-0 flex-1 flex-col">
            <ScrollArea key={task.key} fillX fillY className="min-h-0 flex-1">
              <div data-layout-body="fill" className="min-h-full px-[var(--layout-space-loose)]">
                <DescriptionList>
                  <DescriptionItem label="描述">{task.desc}</DescriptionItem>
                  <DescriptionItem label="驗收條件">
                    <ul className="list-disc ps-[var(--layout-space-loose)]">
                      {task.acceptance.map((item) => <li key={item}>{item}</li>)}
                    </ul>
                  </DescriptionItem>
                  <DescriptionItem label={`留言（${comments.length}）`}>
                    <ul className="flex flex-col gap-[var(--layout-space-tight)]">
                      {comments.map((c, i) => <li key={i}>{c}</li>)}
                    </ul>
                  </DescriptionItem>
                </DescriptionList>
              </div>
            </ScrollArea>
            <DialogFooter>
              <div className="min-w-0 flex-1">
                <Input aria-label="留言" placeholder="寫下留言，按送出" value={draft} onChange={(e) => setDraft(e.target.value)} />
              </div>
              {/* @submit-intent: composer — 這是留言輸入盒,不是建立表單;沒寫字時送出沒有東西可送,停用與 AgentPanel 對話輸入同一種做法 */}
              <Button variant="primary" disabled={!draft.trim()} onClick={send}>送出</Button>
            </DialogFooter>
          </div>
          <aside aria-label="任務屬性" className="flex w-72 shrink-0 flex-col border-l border-divider">
            <ScrollArea key={task.key} fillX fillY className="min-h-0 flex-1">
              <div data-layout-body="fill" className="min-h-full px-[var(--layout-space-loose)]">
                <DescriptionList>
                  {task.properties.map((p) => <DescriptionItem key={p.label} label={p.label}>{p.value}</DescriptionItem>)}
                </DescriptionList>
              </div>
            </ScrollArea>
          </aside>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export const ExtraLargeTwoColumn = {
  name: '超大檔位:兩欄記錄詳情',
  parameters: {
    docs: {
      description: { story: '左側讀任務、寫留言，右側查看屬性，兩欄各自捲動。標題右側放對整筆任務的操作：上一筆、下一筆和更多。留言會一直增加，所以高度固定，不跟著內容長高。' },
    },
  },
  render: () => (
    <>
      <Toaster />
      <TaskDetailTwoColumnDialog />
    </>
  ),
}

// 超大檔位 xl —— 左導覽 + 右內容(設定類):從帳號選單打開的「個人設定」(sidebar.spec.md「A 和 C 並用」的路徑 C:只影響自己、低頻的偏好)。
// 版面 = 2026-11-26 第六輪決策卡 C14,user 選「A:頂部全寬標題列 + 左分類 + 右內容(右欄頂端可選標題 = 選中分類)」;
// 組合照 overlay-surface.spec.md「兩欄 dialog 組合 canonical」的「左導覽 + 右內容」:
//   ① 標題列 = DialogHeader(標題 + ×,dialog.spec.md「關閉按鈕」),跨全寬,分欄從 body 才開始(同段第 4 條);
//   ② 左欄 = List-as-region(overlay-surface.spec.md「List-as-region in overlay body」):從 body 頂起,上下留白由 SidebarGroup 自己的 py 給;
//      列直接用 Sidebar 的列元件(外觀同 Sidebar;同一段「左欄的程式寫法」,2026-12-01 BL-002 定);
//      SidebarProvider 只為了列元件要的 context(作用中項目 / 列尺寸;沒有 <Sidebar> 登記的 Provider 不接 ⌘B、不寫 cookie),
//      min-h-0、捲動區不當 Tab 停靠點;不放 <Sidebar> 外框 —— 它是版面上的 Menu,對話框在 AppShell 裡打開時仍在 AppShell 的元件樹裡,外框會去登記成 Menu;
//      欄寬 = Sidebar 預設寬(--sidebar-width,DS 內可讀)、分隔線由左欄畫(border-r border-divider);
//   ③ 右欄自帶 ScrollArea 獨立捲動(同段第 1 條);頂端標題 = 選中分類的字,讀同一份資料(同 sidebar.spec.md「選中項的字 = 那一頁標頭的字」)【AI 推導】,
//      用文字樣式、隨內容捲動,不做第二條標題列(header-canonical.spec.md「何時不用」);字級 text-h5 照 dialog.anatomy.stories.tsx 對話框內 h3 的現有寫法;
//      標題 → 第一列 = 列與列之間 = loose(layoutSpace.spec.md「標題區 → 內容」第 1、3 題:同一種版型每頁同一距離);切分類時捲動區重掛、回到頂端;
//   ④ 寬 xl(兩欄)、高 fill(切分類時內容高度會變,dialog.spec.md「高度軸」)。開關與選單改了就生效、沒有要儲存的東西 → 不放頁腳,關閉走標題列的 ×【AI 推導】。
const SETTINGS_SECTIONS = [
  { id: 'account', label: '帳號', icon: User },
  { id: 'notifications', label: '通知', icon: Bell },
  { id: 'appearance', label: '外觀', icon: Palette },
  { id: 'locale', label: '語言與地區', icon: Globe },
] as const
type SettingsSectionId = (typeof SETTINGS_SECTIONS)[number]['id']

const NOTIFICATION_PREFS = [
  { key: 'assigned', title: '有人指派任務給我', desc: '桌面通知與信件同時送出', on: true },
  { key: 'mention', title: '有人在留言中提到我', desc: '只通知 @我 的留言,不含整個團隊的提及', on: true },
  { key: 'status', title: '我追蹤的任務狀態有變', desc: '例:WM-142 從「進行中」改成「待驗收」', on: false },
  { key: 'digest', title: '每日摘要', desc: '每天早上 9:00 寄一封今天到期的任務清單到信箱', on: true },
] as const
const APPEARANCE_PREFS = [
  { key: 'system-theme', title: '跟隨系統深淺色', desc: '電腦切換深色模式時一起切換', on: true },
  { key: 'reduce-motion', title: '減少動態效果', desc: '關掉面板展開與頁面切換的動畫', on: false },
] as const
const LANGUAGE_OPTIONS = [
  { value: 'zh-TW', label: '繁體中文(台灣)' },
  { value: 'en-US', label: 'English (US)' },
  { value: 'ja-JP', label: '日本語' },
]
const TIME_ZONE_OPTIONS = [
  { value: 'Asia/Taipei', label: '台北(GMT+8)' },
  { value: 'Asia/Tokyo', label: '東京(GMT+9)' },
  { value: 'America/Los_Angeles', label: '洛杉磯(GMT-8)' },
]

const INITIAL_SWITCHES: Record<string, boolean> = Object.fromEntries([...NOTIFICATION_PREFS, ...APPEARANCE_PREFS].map((p) => [p.key, p.on]))

type PersonalSettingsValues = { switches: Record<string, boolean>; language: string; timeZone: string }

/** 右欄內容:只示範「改了就生效」的設定(開關、選單),沒有要另外儲存的欄位。值住在對話框那一層:切分類時右欄重掛,改過的值不會被重設 */
function PersonalSettingsSection({ section, values, onChange }: {
  section: SettingsSectionId
  values: PersonalSettingsValues
  onChange: (next: PersonalSettingsValues) => void
}) {
  if (section === 'account') {
    return (
      <DescriptionList orientation="horizontal">
        <DescriptionItem label="姓名">Alan Chen</DescriptionItem>
        <DescriptionItem label="電子郵件">alan.chen@acme.io</DescriptionItem>
        <DescriptionItem label="角色">工作區管理員</DescriptionItem>
        <DescriptionItem label="所屬團隊">Design</DescriptionItem>
      </DescriptionList>
    )
  }
  if (section === 'locale') {
    return (
      <>
        <Field>
          <FieldLabel>介面語言</FieldLabel>
          <Select options={LANGUAGE_OPTIONS} value={values.language} onChange={(language) => onChange({ ...values, language })} />
        </Field>
        <Field>
          <FieldLabel>時區</FieldLabel>
          <FieldDescription>截止日與每日摘要的寄送時間照這個時區算</FieldDescription>
          <Select options={TIME_ZONE_OPTIONS} value={values.timeZone} onChange={(timeZone) => onChange({ ...values, timeZone })} />
        </Field>
      </>
    )
  }
  // 設定列 = 自帶標題的 <Switch label description>(與本檔「通知設定」同一個寫法,switch.spec.md「設定列 vs 水平 Field」)
  const prefs = section === 'notifications' ? NOTIFICATION_PREFS : APPEARANCE_PREFS
  return (
    <>
      {prefs.map((p) => (
        <Switch
          key={p.key}
          label={p.title}
          description={p.desc}
          checked={values.switches[p.key]}
          onCheckedChange={(on) => onChange({ ...values, switches: { ...values.switches, [p.key]: on } })}
        />
      ))}
    </>
  )
}

/** 左欄分類導覽:本則與「個人設定」共用(列 = Sidebar 的列元件,寫法與理由見上方 ②) */
function SettingsSectionNav({ section, onSectionChange }: { section: SettingsSectionId; onSectionChange: (next: SettingsSectionId) => void }) {
  return (
    <nav aria-label="設定分類" className="flex w-[var(--sidebar-width)] shrink-0 flex-col border-r border-divider">
      <SidebarProvider activeId={section} onActiveChange={(id) => onSectionChange(id as SettingsSectionId)} className="min-h-0 flex-1 flex-col">
        <ScrollArea fillX className="min-h-0 flex-1" viewportTabIndex={-1}>
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {SETTINGS_SECTIONS.map((s) => (
                  <SidebarMenuItem key={s.id}>
                    <SidebarMenuButton id={s.id} startIcon={s.icon}>{s.label}</SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </ScrollArea>
      </SidebarProvider>
    </nav>
  )
}

const INITIAL_PERSONAL_SETTINGS: PersonalSettingsValues = { switches: INITIAL_SWITCHES, language: 'zh-TW', timeZone: 'Asia/Taipei' }

function PersonalSettingsDialog() {
  const [section, setSection] = useState<SettingsSectionId>('notifications')
  const [values, setValues] = useState<PersonalSettingsValues>(INITIAL_PERSONAL_SETTINGS)
  const current = SETTINGS_SECTIONS.find((s) => s.id === section) ?? SETTINGS_SECTIONS[0]
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="tertiary">個人設定</Button>
      </DialogTrigger>
      <DialogContent width="xl">
        <DialogHeader>
          <DialogTitle>個人設定</DialogTitle>
        </DialogHeader>
        {/* data-dialog-body:開啟時焦點落在兩欄區第一個互動元素(dialog.tsx onOpenAutoFocus 只認這個標記);兩欄各自捲動,所以兩欄區自己組 */}
        <div data-dialog-body className="flex min-h-0 flex-1">
          <SettingsSectionNav section={section} onSectionChange={setSection} />
          <div className="flex min-w-0 flex-1 flex-col">
            <ScrollArea key={section} fillX fillY className="min-h-0 flex-1">
              <div data-layout-body="fill" className="flex min-h-full flex-col gap-[var(--layout-space-loose)] px-[var(--layout-space-loose)]">
                <h3 className="text-h5 text-foreground">{current.label}</h3>
                <PersonalSettingsSection section={section} values={values} onChange={setValues} />
              </div>
            </ScrollArea>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// 量測依據:scripts/gates/browser/overlay-story-contract-invariant.mjs R21–R25(右欄用文字標題的寫法);讀者看「個人設定」。
export const ExtraLargeSettings = {
  name: '超大檔位:兩欄個人設定',
  tags: ['test-only'],
  parameters: {
    docs: {
      description: { story: '在左欄切換設定分類，右欄標題跟著更新。兩欄各自捲動，頂端的標題列和關閉鈕保持可見。' },
    },
  },
  render: () => <PersonalSettingsDialog />,
}

/** 程式搬焦點的落點:列上的開啟鈕。記下的那一顆還在這一列就用它,不在(預設打開、沒點過;或那一格重畫過)就到這一列那一格裡找 */
function focusRowOpener(scope: HTMLElement | null, recorded: HTMLElement | null, rowId: string, columnId: string) {
  const cell = scope?.querySelector<HTMLElement>(`[data-cell-id="${CSS.escape(`${rowId}:${columnId}`)}"]`)
  const target = recorded?.isConnected && cell?.contains(recorded) ? recorded : (cell?.querySelector<HTMLElement>('button') ?? cell)
  target?.focus()
}

// 並排編輯面板 —— 對話框裡能單獨關掉的一欄(dialog.spec.md「欄內標頭(DialogPaneHeader)」的「能單獨關掉的並排面板 → closable」,待辦 BL-065)。
// 真實場景:專案設定裡的「任務類型設定」,打開「功能開發」這一類(這類任務會經過哪幾個狀態):左欄是狀態的表格,列尾的筆在右側打開編輯面板;
// 按下的筆 = 正在編輯的那一列,再按一次關掉(button.spec.md「pressed(toggle)」)。表格的欄與面板的欄位同名、同順序,面板改得到的在表格都看得到。
// 面板佔一個欄位、不是浮層,可以單獨關掉。對話框自己的 × 照留在全寬標題列(同段「每個能被單獨關掉的容器各有一顆」)。
// 組合照 overlay-surface.spec.md「兩欄 dialog 組合 canonical」第 1–4 條:① 兩欄各自的 ScrollArea(內距放進內層 data-layout-body="fill");
// ② 面板 <aside> 自持 border-l border-divider,從 body 頂貫到底;面板自己掛標頭,所以本身照 SurfaceBody 的父層契約 flex-col + min-h-0 + overflow-hidden(overlay-surface.tsx#SurfaceBody;dialog.spec.md「父層契約」、閘 dialog-height-invariant H5);
// ③ 整塊面板就是一張表單 →「還原」「儲存」放面板自己的頁尾;存完不關,接著改下一個(dialog.spec.md「Footer 按鈕」)。
// 面板寬 320(w-80)= 同構先例 FileViewer InfoPanel(dialog.spec.md 同段「寬度照內容定」);寬 xl(兩欄)、高 fill(開關面板會改變內容,「高度軸」)。
// 面板標頭 = DialogPaneHeader closable:標題 + 右側「刪除狀態」+ 分隔線 + ×,分隔線與 × 由 DS 畫(header 內控件一律 sm,header-canonical.spec.md)。
// 刪除走疊在上面的確認框(sm、hug;dialog.spec.md「疊層」):刪掉就沒有草稿可以反悔(row-suffix.spec.md「列尾移除:要不要先確認」同一條理由)。這個狀態的任務移到第一個狀態,確認框寫出後果。
// 未儲存的修改(2026-12-11,待辦 BL-133):面板裡改了還沒儲存,按另一列的筆、再按同一列的筆、按面板的 ×、或關掉整個對話框(× / Esc / 點外面)都會丟掉修改 →
// 先停下來問,同一個 sm 確認框疊在上面(dialog.spec.md「何時用」破壞性動作確認的「離開不儲存」)。
// 寫法照 AgentPanel 展示的 ConfirmLeaveDialog(header 一行問句、body 說是哪一筆與後果、footer 取消(tertiary)+ 不儲存並…(primary danger))。
type StatusCategory = 'todo' | 'doing' | 'done'
const STATUS_CATEGORY_OPTIONS: { value: StatusCategory; label: string }[] = [
  { value: 'todo', label: '未開始' },
  { value: 'doing', label: '進行中' },
  { value: 'done', label: '已完成' },
]
/** tasks = 這個狀態底下有幾筆任務:只有刪除前的確認要說,表格與面板都不列 */
type WorkflowStatus = { id: string; name: string; category: StatusCategory; note: string; tasks: number }
const WORKFLOW_STATUSES: WorkflowStatus[] = [
  { id: 'st-todo', name: '待排入', category: 'todo', note: '還沒決定哪個衝刺做', tasks: 24 },
  { id: 'st-doing', name: '開發中', category: 'doing', note: '工程師已經開始寫', tasks: 9 },
  { id: 'st-review', name: '待驗收', category: 'doing', note: '功能做好了，等產品經理確認', tasks: 4 },
  { id: 'st-done', name: '已上線', category: 'done', note: '使用者已經用得到', tasks: 132 },
]
// 三欄與面板的三個欄位同名、同順序;保留寬加列尾操作放得進主欄內容寬(xl 960 − 面板 320 − 左右內距)
const WORKFLOW_STATUS_COLUMNS: DataTableColumnDef<WorkflowStatus>[] = [
  { accessorKey: 'name', header: '狀態名稱', meta: { type: 'title', width: 140 } },
  { id: 'category', accessorFn: (row) => STATUS_CATEGORY_OPTIONS.find((o) => o.value === row.category)?.label ?? '', header: '類別', meta: { type: 'string', width: 110 } },
  { accessorKey: 'note', header: '說明', meta: { type: 'string', width: 270 } },
]

/** 右側編輯面板。換一列 = 換一個 key 重掛,表單回到那一列存下的值;儲存後比對基準換成剛存的值(useFormValidation intent 'update') */
function WorkflowStatusPanel({ status, statuses, titleRef, deleteConsequence, onSave, onDelete, onClose, onDirtyChange }: {
  status: WorkflowStatus
  statuses: WorkflowStatus[]
  titleRef: RefObject<HTMLHeadingElement>
  /** 刪除的後果句;null = 只剩這一個狀態,不能刪 */
  deleteConsequence: string | null
  onSave: (next: WorkflowStatus) => void
  onDelete: () => void
  onClose: () => void
  /** 有沒有還沒儲存的修改(切列 / 關面板 / 關對話框前要不要先問,由外層判) */
  onDirtyChange: (dirty: boolean) => void
}) {
  const [confirmOpen, setConfirmOpen] = useState(false)
  const confirmed = useRef(false)
  const consequenceId = useId()
  const formId = useId()
  const form = useFormValidation({
    initialValues: { name: status.name, category: status.category, note: status.note },
    intent: 'update',
    validate: { name: (v) => (String(v).trim() ? undefined : '狀態名稱必填') },
    onSubmit: (values) => {
      const name = String(values.name).trim()
      // 同名檢查是業務驗證 → 放 onSubmit 回傳(use-form-validation 規則 9)
      if (statuses.some((s) => s.id !== status.id && s.name === name)) return { name: `已經有「${name}」這個狀態` }
      onSave({ ...status, name, category: values.category, note: String(values.note).trim() })
      toast({ variant: 'success', title: `已儲存「${name}」` })
    },
  })
  // 面板收掉(關面板 / 換一列重掛)時這一份修改跟著消失 → 回報「沒有未儲存的修改」
  useEffect(() => {
    onDirtyChange(form.isDirty)
    return () => onDirtyChange(false)
  }, [form.isDirty, onDirtyChange])
  return (
    <aside aria-label="狀態設定" className="flex min-h-0 w-80 shrink-0 flex-col overflow-hidden border-l border-divider">
      <DialogPaneHeader
        closable
        onClose={onClose}
        closeAriaLabel="關閉狀態設定"
        actions={<Button variant="text" iconOnly size="sm" startIcon={Trash2} aria-label="刪除狀態" disabled={deleteConsequence == null} onClick={() => setConfirmOpen(true)} />}
      >
        {/* 打開面板時焦點搬到這個標題(dialog.spec.md「焦點交接」);可程式聚焦、不畫框都由 DialogPaneTitle 自己處理 */}
        <DialogPaneTitle ref={titleRef}>{status.name}</DialogPaneTitle>
      </DialogPaneHeader>
      <ScrollArea fillX fillY className="min-h-0 flex-1">
        <form id={formId} aria-label="狀態設定" onSubmit={form.handleSubmit} data-layout-body="fill" className="min-h-full px-[var(--layout-space-loose)]">
          <FieldGroup>
            <Field required invalid={!!form.errors.name}>
              <FieldLabel>狀態名稱</FieldLabel>
              <Input {...form.getInputProps('name')} />
              <FieldError>{form.errors.name}</FieldError>
            </Field>
            <Field>
              <FieldLabel>類別</FieldLabel>
              <Select options={STATUS_CATEGORY_OPTIONS} {...form.getInputProps('category')} />
            </Field>
            <Field>
              <FieldLabel>說明</FieldLabel>
              <Textarea rows={3} {...form.getInputProps('note')} />
            </Field>
          </FieldGroup>
        </form>
      </ScrollArea>
      {/* 整塊面板就是這張表單 → 面板自己的頁尾(dialog.spec.md「Footer 按鈕」) */}
      <SaveFooter form={form} formId={formId} />
      {/* 確認框:按「取消」焦點回垃圾桶鈕(DialogContent 預設還給開啟者);按「刪除」改在它收起時交給 onDelete ——
          確認框開著時焦點鎖在它裡面,要等它收起才能把焦點放回列上,再拿掉這一列(見 WorkflowStatusesDialog remove) */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent
          height="hug"
          width="sm"
          aria-describedby={consequenceId}
          onCloseAutoFocus={(e) => {
            if (!confirmed.current) return
            confirmed.current = false
            e.preventDefault()
            onDelete()
          }}
        >
          <DialogHeader>
            <DialogTitle>是否刪除狀態</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <p id={consequenceId} className="text-body">{deleteConsequence}</p>
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="tertiary">取消</Button>
            </DialogClose>
            <Button variant="primary" danger onClick={() => { confirmed.current = true; setConfirmOpen(false) }}>刪除</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </aside>
  )
}

/**
 * 放棄修改的確認框(「離開不儲存」;疊在正在編輯的對話框上,「並排編輯面板」與「標頭內含分頁」共用一份)。
 * 按「取消」焦點回到剛才按的那一顆(DialogContent 預設還給開啟者),修改原樣留著;按「不儲存並…」等它收起(焦點不再鎖在它裡面)才呼叫 onConfirm
 * 做原本那件事,焦點照那件事原本的去處走。children = 後果句,綁成說明(dialog.spec.md「A11y 預設」)。
 */
function DiscardChangesDialog({ open, onOpenChange, confirmLabel = '不儲存並關閉', onConfirm, children }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  confirmLabel?: string
  onConfirm: () => void
  children: ReactNode
}) {
  const confirmed = useRef(false)
  const consequenceId = useId()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        height="hug"
        width="sm"
        aria-describedby={consequenceId}
        onCloseAutoFocus={(e) => {
          if (!confirmed.current) return
          confirmed.current = false
          e.preventDefault()
          onConfirm()
        }}
      >
        <DialogHeader>
          <DialogTitle>要放棄未儲存的修改?</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <p id={consequenceId} className="text-body">{children}</p>
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="tertiary">取消</Button>
          </DialogClose>
          <Button variant="primary" danger onClick={() => { confirmed.current = true; onOpenChange(false) }}>{confirmLabel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** 會丟掉面板裡未儲存修改的三種動作;from = 正在編輯的那個狀態(確認框的 body 要寫出是哪一筆) */
type PendingDiscard =
  | { kind: 'switch'; from: string; to: WorkflowStatus }
  | { kind: 'close-pane'; from: string }
  | { kind: 'close-dialog'; from: string }

function WorkflowStatusesDialog() {
  const [open, setOpen] = useState(false)
  const [statuses, setStatuses] = useState<WorkflowStatus[]>(WORKFLOW_STATUSES)
  const [openId, setOpenId] = useState<string | null>('st-review')
  const [focusRequest, setFocusRequest] = useState(0)
  const mainRef = useRef<HTMLDivElement>(null)
  const paneTitleRef = useRef<HTMLHeadingElement>(null)
  // 面板回報有沒有未儲存的修改(只在點擊 / 關閉當下讀,不需要重畫)
  const dirtyRef = useRef(false)
  const reportDirty = useCallback((dirty: boolean) => { dirtyRef.current = dirty }, [])
  // 確認框的內容在它收起的淡出期間也要留著 → 內容與開關分兩個 state
  const [discard, setDiscard] = useState<PendingDiscard | null>(null)
  const [discardOpen, setDiscardOpen] = useState(false)
  const askDiscard = (pending: PendingDiscard) => { setDiscard(pending); setDiscardOpen(true) }
  const status = statuses.find((s) => s.id === openId) ?? null
  // 刪掉的狀態裡的任務移到剩下的第一個狀態(新建的任務也從它開始);只剩一個狀態時不能刪
  const fallback = status ? statuses.find((s) => s.id !== status.id) ?? null : null
  // 打開 → 焦點到面板標題;預設打開那一次不搬(開對話框的焦點由 Dialog 管)
  useEffect(() => { if (focusRequest) paneTitleRef.current?.focus() }, [focusRequest])
  const openRow = (row: WorkflowStatus) => {
    setOpenId(row.id)
    setFocusRequest((n) => n + 1)
  }
  // 面板關掉、這一列要刪掉之前,焦點先回到這一列的筆。DataTable 在表頭另畫一份隱形的 rowActions 量寬,同一個 data-edit-status 有兩顆 → 找看得見的那一顆
  const focusPencil = (id: string) => {
    const pencils = Array.from(mainRef.current?.querySelectorAll<HTMLElement>(`[data-edit-status="${CSS.escape(id)}"]`) ?? [])
    pencils.find((el) => getComputedStyle(el).visibility === 'visible')?.focus()
  }
  const close = () => {
    if (status) focusPencil(status.id)
    setOpenId(null)
  }
  const requestClose = () => {
    if (status && dirtyRef.current) askDiscard({ kind: 'close-pane', from: status.name })
    else close()
  }
  // 列尾的筆:按下的樣子 = 正在右邊編輯的那一列,再按一次關掉面板;換到另一列又有沒存的修改 → 先問
  const togglePencil = (row: WorkflowStatus) => {
    if (row.id === openId) requestClose()
    else if (status && dirtyRef.current) askDiscard({ kind: 'switch', from: status.name, to: row })
    else openRow(row)
  }
  // 確認放棄:等確認框收起(焦點不再鎖在它裡面)才做原本要做的事,焦點照那件事原本的去處走 ——
  // 關掉整個對話框時焦點由 DS 還給「任務類型設定」(dialog.spec.md「A11y 預設」Focus return 的「從疊在上面的確認框關掉整個對話框」那一格)
  const runDiscarded = () => {
    if (!discard) return
    if (discard.kind === 'switch') openRow(discard.to)
    else if (discard.kind === 'close-pane') close()
    else setOpen(false)
  }
  const remove = () => {
    if (!status || !fallback) return
    // 焦點先回這一列,再拿掉這一列 → DataTable 內建接力交給下一列同一顆(沒有下一列 → 上一列)
    focusPencil(status.id)
    setStatuses((prev) => prev.filter((s) => s.id !== status.id).map((s) => (s.id === fallback.id ? { ...s, tasks: s.tasks + status.tasks } : s)))
    setOpenId(null)
    toast({ variant: 'success', title: `已刪除「${status.name}」`, description: status.tasks ? `${status.tasks} 筆任務已移到「${fallback.name}」` : undefined })
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // 關整個對話框(× / Esc / 點外面)也會丟掉面板裡的修改 → 先問
        if (!next && status && dirtyRef.current) askDiscard({ kind: 'close-dialog', from: status.name })
        else setOpen(next)
      }}
    >
      <DialogTrigger asChild>
        <Button variant="tertiary">任務類型設定</Button>
      </DialogTrigger>
      <DialogContent width="xl" height="fill">
        <DialogHeader>
          <DialogTitle>功能開發的狀態</DialogTitle>
        </DialogHeader>
        {/* data-dialog-body:開啟時焦點落在兩欄區第一個互動元素(dialog.tsx onOpenAutoFocus 只認這個標記);兩欄各自捲動,所以兩欄區自己組 */}
        <div data-dialog-body className="flex min-h-0 flex-1">
          <div ref={mainRef} className="flex min-w-0 flex-1 flex-col">
            <ScrollArea fillX fillY className="min-h-0 flex-1">
              <div data-layout-body="fill" className="min-h-full px-[var(--layout-space-loose)]">
                <DataTable
                  columns={WORKFLOW_STATUS_COLUMNS}
                  data={statuses}
                  getRowId={(r) => r.id}
                  maxHeight="none"
                  aria-label="任務的狀態"
                  rowActions={(row) => (
                    <Button variant="text" size="xs" iconOnly startIcon={Pencil} aria-label={`編輯「${row.name}」`} pressed={row.id === openId} data-edit-status={row.id} onClick={() => togglePencil(row)} />
                  )}
                />
              </div>
            </ScrollArea>
          </div>
          {status && (
            <WorkflowStatusPanel
              key={status.id}
              status={status}
              statuses={statuses}
              titleRef={paneTitleRef}
              deleteConsequence={fallback && (status.tasks
                ? `確定要刪除「${status.name}」?這個狀態的 ${status.tasks} 筆任務會移到「${fallback.name}」。`
                : `確定要刪除「${status.name}」?`)}
              onSave={(next) => setStatuses((prev) => prev.map((s) => (s.id === next.id ? next : s)))}
              onDelete={remove}
              onClose={requestClose}
              onDirtyChange={reportDirty}
            />
          )}
        </div>
        <DiscardChangesDialog
          open={discardOpen}
          onOpenChange={setDiscardOpen}
          confirmLabel={discard?.kind === 'switch' ? '不儲存並切換' : undefined}
          onConfirm={runDiscarded}
        >
          {discard && `「${discard.from}」的修改還沒儲存,${
            discard.kind === 'switch' ? `改看「${discard.to.name}」` : discard.kind === 'close-pane' ? '關閉面板' : '關閉「功能開發的狀態」'
          }會遺失這些修改。`}
        </DiscardChangesDialog>
      </DialogContent>
    </Dialog>
  )
}

export const SidePanelInDialog = {
  name: '並排編輯面板:任務類型設定',
  parameters: {
    docs: {
      description: {
        story:
          '列尾的筆打開右側面板，按下的樣子就是正在編輯的那一列，再按一次關掉。整塊面板是一張表單，所以「還原」和「儲存」放在面板的頁尾，存好後面板留著。面板的欄位跟表格同名、同順序。' +
          '面板的 × 只關面板，最上方的 × 關閉整個對話框。還沒儲存就換一列或關閉，會先問。刪除狀態前，會先說它的任務移到哪裡。',
      },
    },
  },
  render: () => (
    <>
      <Toaster />
      <WorkflowStatusesDialog />
    </>
  ),
}

// 個人設定 —— 左欄分類、右欄內容,欄裡換成下一層時的返回鈕(dialog.spec.md「欄內標頭(DialogPaneHeader)」的「子頁的返回鈕 → onBack」,待辦 BL-038;
// overlay-surface.spec.md「左導覽 + 右內容」最後一條)。真實場景:個人設定的「通知」可以依專案另外選通知管道,
// 點專案名稱進那個專案的子頁。版面 = 上一則「超大檔位:兩欄個人設定」(同一個 SettingsSectionNav、
// 同一份 PersonalSettingsSection),右欄差在用欄內標頭(overlay-surface.spec.md「左導覽 + 右內容」右欄寫法 (a)):這一欄有子頁,
// 上一層也用欄內標頭,標題位置才不會在進出子頁時跳(dialog.spec.md 同段);換分類時標題同一個位置,所以四個分類都用它。
// 子頁:返回鈕在標題同一列最前面(onBack,不讓標頭變高);上一層保持掛載、只隱藏,返回時才找得回進來的那一格(同段「焦點交接」)。
// 開關改了就生效 → 沒有頁腳,同上一則。
type ProjectChannel = 'desktop' | 'email' | 'mobile'
const PROJECT_CHANNELS: { key: ProjectChannel; title: string; desc: string }[] = [
  { key: 'desktop', title: '桌面通知', desc: '在瀏覽器或桌面 App 跳出通知' },
  { key: 'email', title: '電子郵件', desc: '寄到 alan.chen@acme.io' },
  { key: 'mobile', title: '手機推播', desc: '推播到已登入的手機 App' },
]
type ProjectNotification = { id: string; name: string; channels: Record<ProjectChannel, boolean> }
const PROJECT_NOTIFICATIONS: ProjectNotification[] = [
  { id: 'apollo', name: 'Apollo', channels: { desktop: true, email: true, mobile: false } },
  { id: 'hermes', name: 'Hermes', channels: { desktop: false, email: true, mobile: true } },
  { id: 'atlas', name: 'Atlas', channels: { desktop: false, email: false, mobile: false } },
]
const channelSummary = (p: ProjectNotification) => PROJECT_CHANNELS.filter((c) => p.channels[c.key]).map((c) => c.title).join('、') || '不通知'
const projectNotificationColumns = (onRowOpen: (row: ProjectNotification) => void): DataTableColumnDef<ProjectNotification>[] => [
  { accessorKey: 'name', header: '專案', meta: { type: 'title', onRowOpen, width: 160 } },
  { id: 'channels', accessorFn: channelSummary, header: '通知方式', meta: { type: 'string', width: 240 } },
]

/** 「通知」那一欄:上一層(總開關 + 依專案設定)與專案子頁。子頁開著時上一層隱藏(不卸載);換分類時整欄卸載,回來是上一層 */
function NotificationSettingsPane({ values, onValuesChange, projects, onProjectsChange }: {
  values: PersonalSettingsValues
  onValuesChange: (next: PersonalSettingsValues) => void
  projects: ProjectNotification[]
  onProjectsChange: (next: ProjectNotification[]) => void
}) {
  const [projectId, setProjectId] = useState<string | null>(null)
  const parentRef = useRef<HTMLDivElement>(null)
  const openerRef = useRef<HTMLElement | null>(null)
  const subTitleRef = useRef<HTMLHeadingElement>(null)
  const returnTo = useRef<string | null>(null)
  const project = projects.find((p) => p.id === projectId) ?? null
  // 進子頁 → 子頁標題;返回 → 上一層顯示出來之後回到進來的那一格(dialog.spec.md「焦點交接」)
  useEffect(() => {
    if (projectId) { subTitleRef.current?.focus(); return }
    if (returnTo.current) focusRowOpener(parentRef.current, openerRef.current, returnTo.current, 'name')
    returnTo.current = null
  }, [projectId])
  const columns = useMemo(() => projectNotificationColumns((row) => {
    openerRef.current = document.activeElement as HTMLElement | null
    setProjectId(row.id)
  }), [])
  const back = () => { returnTo.current = projectId; setProjectId(null) }
  return (
    <>
      <div ref={parentRef} className={project ? 'hidden' : 'flex min-h-0 flex-1 flex-col'}>
        <DialogPaneHeader>
          <DialogPaneTitle>通知</DialogPaneTitle>
        </DialogPaneHeader>
        <ScrollArea fillX fillY className="min-h-0 flex-1">
          <div data-layout-body="fill" className="flex min-h-full flex-col gap-[var(--layout-space-loose)] px-[var(--layout-space-loose)]">
            <PersonalSettingsSection section="notifications" values={values} onChange={onValuesChange} />
            {/* 表格上方的字當它的標籤;放進 Field 的表格自己撐滿控件列、跟上面的設定列同寬,不用寫 w-full(data-table.spec.md「十之一、放進 Field」) */}
            <Field>
              <FieldLabel>依專案設定</FieldLabel>
              <FieldDescription>每個專案可以另外選用哪些方式通知你</FieldDescription>
              <DataTable columns={columns} data={projects} getRowId={(r) => r.id} maxHeight="none" aria-label="依專案設定" />
            </Field>
          </div>
        </ScrollArea>
      </div>
      {project && (
        <div className="flex min-h-0 flex-1 flex-col">
          <DialogPaneHeader onBack={back} backAriaLabel="返回通知">
            {/* 進子頁時焦點搬到這個標題(dialog.spec.md「焦點交接」);可程式聚焦、不畫框都由 DialogPaneTitle 自己處理 */}
            <DialogPaneTitle ref={subTitleRef}>專案 {project.name}</DialogPaneTitle>
          </DialogPaneHeader>
          <ScrollArea fillX fillY className="min-h-0 flex-1">
            <div data-layout-body="fill" className="flex min-h-full flex-col gap-[var(--layout-space-loose)] px-[var(--layout-space-loose)]">
              {PROJECT_CHANNELS.map((c) => (
                <Switch
                  key={c.key}
                  label={c.title}
                  description={c.desc}
                  checked={project.channels[c.key]}
                  onCheckedChange={(on) => onProjectsChange(projects.map((p) => (p.id === project.id ? { ...p, channels: { ...p.channels, [c.key]: on } } : p)))}
                />
              ))}
            </div>
          </ScrollArea>
        </div>
      )}
    </>
  )
}

function ProjectNotificationSettingsDialog() {
  const [section, setSection] = useState<SettingsSectionId>('notifications')
  const [values, setValues] = useState<PersonalSettingsValues>(INITIAL_PERSONAL_SETTINGS)
  const [projects, setProjects] = useState<ProjectNotification[]>(PROJECT_NOTIFICATIONS)
  const current = SETTINGS_SECTIONS.find((s) => s.id === section) ?? SETTINGS_SECTIONS[0]
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="tertiary">個人設定</Button>
      </DialogTrigger>
      <DialogContent width="xl">
        <DialogHeader>
          <DialogTitle>個人設定</DialogTitle>
        </DialogHeader>
        {/* data-dialog-body:同上一則 */}
        <div data-dialog-body className="flex min-h-0 flex-1">
          <SettingsSectionNav section={section} onSectionChange={setSection} />
          <div className="flex min-w-0 flex-1 flex-col">
            {section === 'notifications' ? (
              <NotificationSettingsPane values={values} onValuesChange={setValues} projects={projects} onProjectsChange={setProjects} />
            ) : (
              <>
                <DialogPaneHeader>
                  <DialogPaneTitle>{current.label}</DialogPaneTitle>
                </DialogPaneHeader>
                <ScrollArea key={section} fillX fillY className="min-h-0 flex-1">
                  <div data-layout-body="fill" className="flex min-h-full flex-col gap-[var(--layout-space-loose)] px-[var(--layout-space-loose)]">
                    <PersonalSettingsSection section={section} values={values} onChange={setValues} />
                  </div>
                </ScrollArea>
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export const SettingsSubPage = {
  name: '個人設定',
  parameters: {
    docs: {
      description: {
        story:
          '左欄切換設定分類，右欄標題跟著更新，兩欄各自捲動。在「通知」點專案名稱會進入子頁，按標題旁的返回箭頭，焦點會回到原本的專案。' +
          '開關一按就生效，所以沒有頁尾，按右上角的 × 關閉。',
      },
    },
  },
  render: () => <ProjectNotificationSettingsDialog />,
}

// 標頭內含分頁(2026-05-18 從 patterns/header-canonical/header-canonical.stories.tsx 整合過來;user 當時要求整合進 Dialog、不另開 header canonical 資料夾)
// 對應 `header-canonical.spec.md` W1-W4:W1 Tabs 自畫 full-width border-divider 接管 chrome separator;W2 TabsList 全 dialog 寬 + 內 px-loose padding 對齊 title left;
//   W4 header content row + tabs row flush stack(gap = 0)。
// Anatomy(consumer 寫法):`<Tabs>` wrap 整 DialogContent → `<DialogHeader tabsSlot={<TabsList>}>` → `<DialogBody><TabsContent className="mt-0">...</TabsContent></DialogBody>`。
// TabsContent 必放 DialogBody 內(scroll + chrome padding 由 DialogBody 自管),不要自加 padding。一軸單一 spacing owner(item-anatomy.spec.md「垂直 padding 歸屬」):
//   DialogBody 內層已用 `pt-[var(--layout-space-tight)]` 擁有 header→content 的 chrome gap;TabsContent 預設帶 `mt-[var(--layout-space-tight)]`(為「緊接 tab bar 下方」而設),
//   tabsSlot 把 tab bar 抬進 header 後兩者疊加 = 雙重 tight(md 24 / lg 32,user 2026-07-01 抓)→ chrome body 內的 TabsContent 必 `className="mt-0"`
//   (對齊 AppShell 前例 app-shell.stories.tsx#PrimarySidebarWithTabs + tabs.spec.md「出現在 Dialog」段;Hook `check_tabs_content_chrome_body_double_gap.sh` 機械強制)。
// 每一頁各自存,沒有一顆按鈕管整個對話框 → 沒有頁尾(dialog.spec.md「Footer 按鈕」):
//   一般 = 按了才存:「儲存」「還原」緊接在欄位下方靠左,存完 Toast、對話框留著;成員 = 一改就生效,沒有儲存。
// 成員那一頁是整張資料表:上方是它的工具列,左邊搜尋(姓名、Email、職稱)、右邊「新增成員」;按了從這個對話框再開一個(dialog.spec.md「疊層」),一次加好幾個人。
//   分享名單那種只有幾列、每列兩行字的名單 → stories-helpers/scene/project-members.tsx 的 ProjectMembers。
// 寬:「一般」md、「成員」xl,切頁時外框滑過去(「動畫」的「開著換寬」)= 換寬的範例。
// 更新既有資料 → useFormValidation 的 intent: 'update'(form-validation.spec.md「Submit Button 狀態」):沒改過時「儲存」「還原」停用。
// 表單狀態放在對話框這一層:切到別頁再回來,打到一半的字還在,所以切頁不問;關閉(× / Esc / 點外面)才會丟掉 → 有沒存的修改先問。
type MemberRow = ProjectMember & { person: PersonData }
// 還沒加入這個專案的同事(新增成員的候選名單)
const COLLEAGUES: { name: DemoPersonName; role: string; email: string }[] = [
  { name: 'Ethan Park', role: '產品經理', email: 'ethan.park@acme.com' },
  { name: 'Hana Yu', role: '前端工程師', email: 'hana.yu@acme.com' },
  { name: 'Ivan Sun', role: '資料分析師', email: 'ivan.sun@acme.com' },
  { name: 'Julia Shen', role: '行銷企劃', email: 'julia.shen@acme.com' },
  { name: 'Kevin Hsu', role: '客服主管', email: 'kevin.hsu@acme.com' },
  { name: 'Lydia Cao', role: '法務專員', email: 'lydia.cao@acme.com' },
  { name: 'Nina Pan', role: '內容編輯', email: 'nina.pan@acme.com' },
  { name: 'Oscar Lo', role: '後端工程師', email: 'oscar.lo@acme.com' },
]
const MEMBERS_ADDED_ON = '2026-10-05'
// 六欄加列尾操作要 900 多 px,md 與 lg 都放不下 → xl(dialog.spec.md「寬度檔位」:內容不得橫向捲動,放不下往上一檔)
const MEMBER_COLUMNS: DataTableColumnDef<MemberRow>[] = [
  // 這一列代表那個人 → 名字 medium(item-anatomy.spec.md「名字粗細」)
  { id: 'member', accessorKey: 'name', header: '成員', meta: { width: 164 }, cell: ({ row }) => (
    <DataTableCellContent avatar={{ src: row.original.person.avatarUrl, alt: row.original.name }}>
      <span className="font-medium">{row.original.name}</span>
    </DataTableCellContent>
  ) },
  { accessorKey: 'email', header: 'Email', meta: { type: 'string', width: 216 } },
  { accessorKey: 'role', header: '職稱', meta: { type: 'string', width: 124 } },
  { accessorKey: 'access', header: '角色', meta: { type: 'select', options: MEMBER_ACCESS_OPTIONS, editable: true, width: 120 } },
  { accessorKey: 'joined', header: '加入日期', meta: { type: 'date', width: 118 } },
  { accessorKey: 'expires', header: '到期日', meta: { type: 'date', width: 118 } },
]

/** 新增成員:從設定對話框再疊一層(dialog.spec.md「疊層(對話框再開對話框)」)。做完就關 → 頁尾;一定要填的只有「成員」,沒選人時「新增」停用 */
function AddMembersDialog({ members, onAdd }: { members: ProjectMember[]; onAdd: (added: ProjectMember[]) => void }) {
  const [open, setOpen] = useState(false)
  const formId = useId()
  const candidates = COLLEAGUES.filter((c) => !members.some((m) => m.name === c.name))
  const form = useFormValidation({
    initialValues: { people: [] as PersonData[], access: 'viewer' as MemberAccess },
    soleRequiredField: 'people',
    onSubmit: ({ people, access }) => {
      onAdd(candidates.filter((c) => people.some((p) => p.name === c.name)).map((c) => ({ ...c, id: c.email, access, joined: MEMBERS_ADDED_ON })))
      toast({ variant: 'success', title: `已新增 ${people.length} 位成員` })
      setOpen(false)
    },
  })
  return (
    <Dialog open={open} onOpenChange={(next) => { if (next) form.reset(); setOpen(next) }}>
      <DialogTrigger asChild>
        <Button variant="primary" size="sm" startIcon={Plus}>新增成員</Button>
      </DialogTrigger>
      {/* 固定高:選越多人,欄位裡的標籤換行越多,跟著內容長高的外框會跳(dialog.spec.md「高度軸」判準)。360 = 選滿 8 個人、欄位長到三行也放得下 */}
      <DialogContent maxHeight={360}>
        <DialogHeader>
          <DialogTitle>新增成員</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <form id={formId} aria-label="新增成員" onSubmit={form.handleSubmit}>
            <FieldGroup>
              <Field required>
                <FieldLabel>成員</FieldLabel>
                <PeoplePicker
                  multiDisplay="pill"
                  placeholder="選擇要加入的同事"
                  people={candidates.map((c) => demoPersonData(c.name, 64, { description: c.role }))}
                  value={form.values.people}
                  onChange={(people) => form.setFieldValue('people', people as PersonData[])}
                />
              </Field>
              <Field>
                <FieldLabel>角色</FieldLabel>
                <Select options={MEMBER_ACCESS_OPTIONS} {...form.getInputProps('access')} />
              </Field>
            </FieldGroup>
          </form>
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="tertiary">取消</Button>
          </DialogClose>
          <Button type="submit" form={formId} variant="primary" disabled={form.submitDisabled} loading={form.isSubmitting}>新增</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** 「成員」那一頁:整張成員表格。角色在格子裡改、改了就生效;移除在列尾,先確認(沒有草稿可以反悔);焦點由表格交給下一列的移除鈕 */
function ProjectMembersTable({ project, members, onMembersChange }: { project: string; members: ProjectMember[]; onMembersChange: (update: (prev: ProjectMember[]) => ProjectMember[]) => void }) {
  const [pending, setPending] = useState<ProjectMember | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [query, setQuery] = useState('')
  const keyword = query.trim().toLowerCase()
  const rows = useMemo<MemberRow[]>(() => members
    .filter((m) => [m.name, m.email, m.role].some((text) => text.toLowerCase().includes(keyword)))
    .map((m) => ({ ...m, person: demoPersonData(m.name, 64) })), [members, keyword])
  // 一個人都沒有 ≠ 搜不到:清除搜尋也不會有人,文案指向上方的「新增成員」
  const noMembers = members.length === 0
  const emptyTitle = noMembers ? '還沒有成員' : `找不到符合「${query.trim()}」的成員`
  return (
    <div className="flex flex-col gap-[var(--layout-space-tight)]">
      {/* 表格工具列:左搜尋、右操作(action-bar.spec.md 七「搜尋框」)。p-0:內距由 DialogBody 給;flex-wrap:窄到兩個排不下時按鈕換到下一行(同 Tabs 原則頁) */}
      <DataToolbar
        className="flex-wrap p-0"
        search={
          <Input
            size="sm"
            aria-label="搜尋成員"
            placeholder="搜尋成員"
            startIcon={Search}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            endAction={query ? { icon: X, label: '清除搜尋', onClick: () => setQuery('') } : undefined}
          />
        }
      >
        {/* 加完清掉搜尋詞:不清的話,新加的人可能不符合搜尋詞、看起來像沒加進來 */}
        <AddMembersDialog members={members} onAdd={(added) => { onMembersChange((prev) => [...prev, ...added]); setQuery('') }} />
      </DataToolbar>
      {/* 沒有列可看時讀屏念得出來(empty.spec.md「A11y 預設」);不包整張表:格子裡改角色也會被念 */}
      <span role="status" className="sr-only">{rows.length === 0 ? emptyTitle : ''}</span>
      <DataTable
        columns={MEMBER_COLUMNS}
        data={rows}
        getRowId={(m) => m.id}
        maxHeight="none"
        inlineEdit
        aria-label={`「${project}」的成員`}
        emptyState={<Empty icon={noMembers ? Users : SearchX} title={emptyTitle} description={noMembers ? '點上方「新增成員」，把同事加進這個專案。' : '換個姓名、Email 或職稱，或清除搜尋查看全部成員。'} />}
        onCellCommit={(rowId, _columnId, value) => onMembersChange((prev) => prev.map((m) => (m.id === rowId ? { ...m, access: value as MemberAccess } : m)))}
        rowActions={(m) => <Button variant="text" size="xs" iconOnly startIcon={Trash2} aria-label={`移除 ${m.name}`} onClick={() => { setPending(m); setConfirmOpen(true) }} />}
      />
      <RemoveMemberConfirm
        project={project}
        member={pending}
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        onConfirm={() => {
          onMembersChange((prev) => prev.filter((m) => m.id !== pending?.id))
          setConfirmOpen(false)
          toast({ variant: 'neutral', title: `已將 ${pending?.name} 移出「${project}」` })
        }}
      />
    </div>
  )
}

function ProjectSettingsDialog() {
  const [open, setOpen] = useState(false)
  const [discardOpen, setDiscardOpen] = useState(false)
  const [page, setPage] = useState('general')
  const isMembers = page === 'members'
  // 成員一改就生效 → 不進表單,關掉再打開還在
  const [members, setMembers] = useState<ProjectMember[]>(PROJECT_MEMBERS)
  const [savedName, setSavedName] = useState('官網改版')
  const form = useFormValidation({
    initialValues: { name: savedName, summary: '讓訪客更快找到方案與報價，十月底前上線' },
    intent: 'update',
    validate: { name: (v) => (String(v).trim() ? undefined : '專案名稱必填') },
    onSubmit: (values) => {
      setSavedName(String(values.name).trim())
      toast({ variant: 'success', title: '專案設定已儲存' })
    },
  })
  return (
    <Dialog open={open} onOpenChange={(next) => (!next && form.isDirty ? setDiscardOpen(true) : setOpen(next))}>
      <DialogTrigger asChild>
        <Button variant="tertiary">專案設定</Button>
      </DialogTrigger>
      {/* 寬 = 目前那一頁的檔:「一般」幾個欄位 → md;「成員」是整張表格 → xl,切頁時外框滑過去。高 = 預設 fill(切頁時上下不跳),最大高 560:只有幾列,撐到視窗高會空一大片 */}
      <DialogContent width={isMembers ? 'xl' : 'md'} maxHeight={560}>
        <Tabs value={page} onValueChange={setPage}>
          <DialogHeader
            tabsSlot={
              <TabsList>
                <TabsTrigger value="general">一般</TabsTrigger>
                <TabsTrigger value="members">成員</TabsTrigger>
              </TabsList>
            }
          >
            <DialogTitle>專案設定</DialogTitle>
          </DialogHeader>
          <DialogBody>
            {/* mt-0:DialogBody pt-tight 已擁有 header→content gap,TabsContent 預設 mt-tight 會雙重(見上方說明)*/}
            <TabsContent value="general" className="mt-0">
              <form aria-label="一般" onSubmit={form.handleSubmit}>
                <FieldGroup>
                  <Field required invalid={!!form.errors.name}>
                    <FieldLabel>專案名稱</FieldLabel>
                    <Input {...form.getInputProps('name')} />
                    <FieldError>{form.errors.name}</FieldError>
                  </Field>
                  <Field>
                    <FieldLabel>專案簡介</FieldLabel>
                    <Textarea rows={3} {...form.getInputProps('summary')} />
                  </Field>
                </FieldGroup>
                <SaveButtons form={form} />
              </form>
            </TabsContent>
            <TabsContent value="members" className="mt-0">
              <ProjectMembersTable project={savedName} members={members} onMembersChange={setMembers} />
            </TabsContent>
          </DialogBody>
        </Tabs>
        <DiscardChangesDialog open={discardOpen} onOpenChange={setDiscardOpen} onConfirm={() => { form.reset(); setOpen(false) }}>
          「一般」的修改還沒儲存,關閉專案設定會遺失這些修改。
        </DiscardChangesDialog>
      </DialogContent>
    </Dialog>
  )
}

export const WithTabsInHeader = {
  name: '標頭內含分頁:專案設定',
  parameters: {
    docs: {
      description: { story: '設定只有兩類，一排放得下，就把分頁放在標題下方。「一般」按「儲存」才生效，按鈕只管這一頁，所以接在欄位下方，存好後對話框留著。「成員」是整張表格，上方左邊搜尋、右邊新增成員，角色改了就生效。切過去時對話框會滑到放得下表格的寬度。按「新增成員」會再開一個對話框，一次加入好幾個人，選再多人，對話框的大小也不變。「一般」還有沒存的修改時，關閉前會先問。切到別頁不會問，改到一半的字也會留著。' },
    },
  },
  render: () => (
    <>
      <Toaster />
      <ProjectSettingsDialog />
    </>
  ),
}

// 邀請成員:說明寫「輸入 Email 即可邀請」就要真的有 Email 欄(2026-10-28 前只有一段字,「寄出邀請」點了沒反應;稽核 M096)。
// 表單接 useFormValidation、送出成功 → Toast 再關閉、每次打開回到空白(同「表單」的寫法與理由)。
// 需要填的只有 Email → 空白時「寄出邀請」停用;格式不對照樣可按,按下在欄位下方報錯(form-validation.spec.md「Submit Button 狀態」第三列)。
function InviteMemberDialog() {
  const [open, setOpen] = useState(false)
  const form = useFormValidation({
    initialValues: { email: '' },
    soleRequiredField: 'email',
    validate: {
      email: (v) => (!String(v).trim() ? 'Email 必填' : /^\S+@\S+\.\S+$/.test(String(v)) ? undefined : 'Email 格式不正確'),
    },
    onSubmit: (values) => {
      toast({ variant: 'success', title: '邀請已寄出', description: `已寄給 ${String(values.email).trim()}` })
      setOpen(false)
    },
  })
  const handleOpenChange = (next: boolean) => {
    if (next) form.reset()
    setOpen(next)
  }
  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button>邀請成員加入專案</Button>
      </DialogTrigger>
      {/* 邀請成員:一個欄位的短表單,開啟期間內容高度不會變 → hug(spec「高度軸」判準);只有一個控制項 → sm(spec「寬度檔位」) */}
      <DialogContent height="hug" width="sm">
        <DialogHeader>
          <DialogTitle>邀請成員到「Q3 設計改版」</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <Field required invalid={!!form.errors.email}>
            <FieldLabel>Email</FieldLabel>
            <Input type="email" placeholder="name@company.com" {...form.getInputProps('email')} />
            <FieldDescription>被邀請者會收到通知信,接受後加入專案</FieldDescription>
            <FieldError>{form.errors.email}</FieldError>
          </Field>
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="tertiary">取消</Button>
          </DialogClose>
          <Button variant="primary" disabled={form.submitDisabled} loading={form.isSubmitting} onClick={() => void form.handleSubmit()}>寄出邀請</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// 量測依據:scripts/data/visual-assertions.json、scripts/gates/browser/dialog-coexistence-invariant.mjs、scripts/tools/open-close-motion-invariant.mjs;讀者看「表單」。
export const Default = {
  name: '基本',
  tags: ['test-only'],
  render: () => (
    <>
      <Toaster />
      <InviteMemberDialog />
    </>
  ),
}

// 開啟狀態 —— 只給截圖 / 閘看(test-only,不進文件頁):defaultOpen 讓對話框一掛上就開著,截得到 Header / Body / Footer。
// 讀者看的展示 story 一律按了才開(D2 甲),開著的畫面集中在這一則。情境「確認刪除專案」涵蓋 title + body + footer 雙 action。
export const OpenSnapshot = {
  name: '開啟狀態',
  tags: ['test-only'],
  render: () => (
    <Dialog defaultOpen>
      <DialogTrigger asChild>
        <Button>打開 Dialog</Button>
      </DialogTrigger>
      <DialogContent height="hug" width="sm" aria-describedby="open-snapshot-delete-consequence">
        <DialogHeader>
          <DialogTitle>確認刪除專案</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <p id="open-snapshot-delete-consequence" className="text-body">這個操作無法復原。專案內的所有 task、討論與附件都會被永久刪除。</p>
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="tertiary">取消</Button>
          </DialogClose>
          <Button variant="primary" danger>確認刪除</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
}

// 「長內容」「主體放清單」開著的樣子 —— 只給視覺基準拍(scripts/data/visual-assertions.json 的 dialog-long-content / dialog-list-body)。
// 8eb473c7(#169)讓這兩則讀者 story 按了才開(D2 甲)之後,兩個場景仍指著讀者 story,只拍得到觸發鈕(main 每週比對 82% / 70% 超標)。
// 開著的畫面依 story-rules.md「預設開啟的模態浮層 story」放 test-only;用的是讀者 story 同一支元件,內容不會分岔。
export const LongContentOpen = {
  name: '長內容:開啟狀態',
  tags: ['test-only'],
  render: () => <LongMemberListDialog initiallyOpen />,
}

export const ListBodyOpen = {
  name: '主體放清單:開啟狀態',
  tags: ['test-only'],
  render: () => <ListBodyDialogs membersOpen />,
}

/* ── G1 POC:Modal Dialog 開著時,舞台上另一個浮層掛載會不會廢掉 Dialog 的焦點鎖 ──
   為什麼需要這個 probe:`@radix-ui/react-focus-scope/dist/index.mjs:71-73` 的
   `focusScopesStack.add(focusScope)` 寫在 `if (container)` 裡,**完全不看 `trapped`**;
   而 `add` 會對前一個 scope 呼叫 `pause()`(`:184-190`)。
   推論是「掛載任何 FocusScope(含 modal={false} 的)都會暫停正在生效的 Dialog 焦點鎖」——
   這是 agent 面板要與有 URL 的 Modal 並存(A 條)時的硬約束,**不能只憑讀原始碼下結論**。

   讀法:Dialog 開著、Popover 也開著時,連按 Tab 應該**永遠停在 Dialog 內**。
   若焦點跑到 Dialog 外(例如背景那顆按鈕),就證實焦點鎖被廢掉了。
   現在由兩支 PR 檢查守著:背景被隔離 = `scripts/gates/browser/dialog-coexistence-invariant.mjs`,
   焦點放到外面會被拉回 = `scripts/gates/browser/agent-url-registry-demo-invariant.mjs` 的 S5。 */
export const FocusTrapWithConcurrentOverlay: Story = {
  name: '焦點鎖 × 並存浮層',
  // @example-basis: packages/design-system/src/components/Dialog/dialog.spec.md「A11y 預設」Focus trap:焦點鎖在 Dialog 內，Tab 循環不逃出
  parameters: { demoFocus: 'keep' },
  tags: ['test-only'],
  render: () => (
    <div className="flex flex-col gap-3 p-6">
      <Button variant="tertiary" id="poc-outside-before">背景鈕(前)</Button>
      <Dialog defaultOpen>
        <DialogContent>
          <DialogHeader><DialogTitle>並存浮層測試</DialogTitle></DialogHeader>
          <DialogBody>
            <div className="flex flex-col gap-2">
              <Button variant="tertiary" id="poc-inside-1">Dialog 內鈕 1</Button>
              <Button variant="tertiary" id="poc-inside-2">Dialog 內鈕 2</Button>
            </div>
          </DialogBody>
          <DialogFooter><DialogClose asChild><Button variant="tertiary">關閉</Button></DialogClose></DialogFooter>
        </DialogContent>
      </Dialog>
      {/* 舞台上的另一個浮層 —— 模擬 agent 面板內開了一個選單。
          **用 DropdownMenu 不用 Popover**:Radix 的 PopoverContent 自己就帶 `role="dialog"`,
          會讓「焦點在不在 Dialog 內」的判定變模糊;而且非 modal Popover 的內容不進自然 Tab 順序,
          對照組因此建立不起來(2026-09-07 兩次都踩到)。 */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="tertiary" id="poc-popover-trigger">舞台浮層</Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem id="poc-popover-inner">浮層內項</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Button variant="tertiary" id="poc-outside-after">背景鈕(後)</Button>
    </div>
  ),
}

/* 上面那個 POC 的**對照組**:同樣的浮層,但沒有 Dialog。
   沒有這一組的話,「Tab 沒跑出 Dialog」也可能只是因為那顆鈕本來就走不到 —— 那樣就什麼都沒證明。 */
export const FocusTrapControlNoDialog: Story = {
  name: '同一版面沒有對話框時的焦點順序',
  // 上一則的對照組(同一版面拿掉 Dialog,Tab 走得到背景鈕),示範的是同一句焦點規格:
  // @example-basis: packages/design-system/src/components/Dialog/dialog.spec.md「A11y 預設」Focus trap:焦點鎖在 Dialog 內，Tab 循環不逃出
  parameters: { demoFocus: 'keep' },
  tags: ['test-only'],
  render: () => (
    <div className="flex flex-col gap-3 p-6">
      <Button variant="tertiary" id="poc-outside-before">背景鈕(前)</Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="tertiary" id="poc-popover-trigger">舞台浮層</Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem id="poc-popover-inner">浮層內項</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Button variant="tertiary" id="poc-outside-after">背景鈕(後)</Button>
    </div>
  ),
}

// 空狀態在兩種設定對話框裡也自動置中(2026-12-01,BL-151;empty.spec.md「垂直定位」有框)—— 只給閘量(test-only,不進文件頁;開著的畫面依
// story-rules.md「預設開啟的模態浮層 story」放 test-only)。閘:header-first-gap 的 dialog-tab-empty-centered / dialog-column-empty-centered
// 與姊妹閘 header-content-sides。兩則都不寫置中的 class:置中由 layoutSpace.css 認出形狀。
// ① 標頭內含分頁(同「標頭內含分頁」的寫法):專案設定的「Webhook」分頁還沒有任何 Webhook。撐滿層裡唯一看得見的是這一頁的分頁面板、面板裡只有 Empty
//    (另外兩頁的面板是 Radix 畫的 hidden 空 div);分頁設定沒有頁尾(dialog.spec.md「Footer 按鈕」),主體一路到對話框底。
export const EmptyTabPanel: Story = {
  name: '分頁裡只有空狀態',
  tags: ['test-only'],
  render: () => (
    <Dialog defaultOpen>
      <DialogTrigger asChild>
        <Button variant="tertiary">專案設定</Button>
      </DialogTrigger>
      <DialogContent>
        <Tabs defaultValue="webhooks">
          <DialogHeader
            tabsSlot={
              <TabsList>
                <TabsTrigger value="general">一般</TabsTrigger>
                <TabsTrigger value="members">成員</TabsTrigger>
                <TabsTrigger value="webhooks">Webhook</TabsTrigger>
              </TabsList>
            }
          >
            <DialogTitle>專案設定</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <TabsContent value="general" className="mt-0">
              <Field>
                <FieldLabel>專案名稱</FieldLabel>
                <Input defaultValue="Q3 設計改版" />
              </Field>
            </TabsContent>
            <TabsContent value="members" className="mt-0">
              <DescriptionList orientation="horizontal">
                <DescriptionItem label="Alan Chen">管理員</DescriptionItem>
                <DescriptionItem label="Betty Wu">編輯者</DescriptionItem>
              </DescriptionList>
            </TabsContent>
            <TabsContent value="webhooks" className="mt-0">
              <Empty icon={Webhook} title="還沒有 Webhook" description="任務狀態變更時通知你指定的網址,例:同步到內部系統" />
            </TabsContent>
          </DialogBody>
        </Tabs>
      </DialogContent>
    </Dialog>
  ),
}

// ② 左導覽 + 右內容(右欄寫法同「個人設定」:欄內標頭 + 自己的 ScrollArea fillY、內層 min-h-full):「通知」這一類還沒有追蹤任何專案,右欄只有一個 Empty。
//    換到其他分類時右欄照「超大檔位:兩欄個人設定」的內容。
function EmptySettingsColumnDialog() {
  const [section, setSection] = useState<SettingsSectionId>('notifications')
  const [values, setValues] = useState<PersonalSettingsValues>(INITIAL_PERSONAL_SETTINGS)
  const current = SETTINGS_SECTIONS.find((s) => s.id === section) ?? SETTINGS_SECTIONS[0]
  return (
    <Dialog defaultOpen>
      <DialogTrigger asChild>
        <Button variant="tertiary">個人設定</Button>
      </DialogTrigger>
      <DialogContent width="xl">
        <DialogHeader>
          <DialogTitle>個人設定</DialogTitle>
        </DialogHeader>
        <div data-dialog-body className="flex min-h-0 flex-1">
          <SettingsSectionNav section={section} onSectionChange={setSection} />
          <div className="flex min-w-0 flex-1 flex-col">
            <DialogPaneHeader>
              <DialogPaneTitle>{current.label}</DialogPaneTitle>
            </DialogPaneHeader>
            <ScrollArea key={section} fillX fillY className="min-h-0 flex-1">
              <div data-layout-body="fill" className="flex min-h-full flex-col gap-[var(--layout-space-loose)] px-[var(--layout-space-loose)]">
                {section === 'notifications'
                  ? <Empty icon={BellOff} title="還沒有追蹤任何專案" description="追蹤專案之後,可以在這裡設定每個專案的通知方式" />
                  : <PersonalSettingsSection section={section} values={values} onChange={setValues} />}
              </div>
            </ScrollArea>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export const EmptySettingsColumn: Story = {
  name: '左導覽右欄只有空狀態',
  tags: ['test-only'],
  render: () => <EmptySettingsColumnDialog />,
}

// 跟著內容高的對話框(height="hug")主體只有空狀態(2026-12-12,BL-392;empty.spec.md「垂直定位」判準第 1 條):專案「Q3 設計改版」還沒有封存的任務。
// 高度跟著內容 → 空狀態自己撐出高度,上下各 --layout-space-bottom(48),由 layoutSpace.css 依 DialogContent 的 data-dialog-height 給,這裡不寫任何 class。
// 只給閘量(test-only):header-first-gap 的 dialog-hug-empty(標頭底 → 空狀態頂)、layout-body-edges(空狀態底 → 主體底)。
export const EmptyBodyHug: Story = {
  name: '跟著內容高:主體只有空狀態',
  tags: ['test-only'],
  render: () => (
    <Dialog defaultOpen>
      <DialogTrigger asChild>
        <Button variant="tertiary">封存的任務</Button>
      </DialogTrigger>
      <DialogContent height="hug">
        <DialogHeader>
          <DialogTitle>封存的任務</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <Empty icon={Archive} title="Q3 設計改版沒有封存的任務" description="任務封存後會出現在這裡,可以從這裡還原" />
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="tertiary">關閉</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
}
