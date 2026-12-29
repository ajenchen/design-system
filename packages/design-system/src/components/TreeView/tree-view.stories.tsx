// @story-history: hasInteractiveStates trait — TreeView interactive states(hover / focus / selected / disabled)由 TreeItem 內部處理(spec.md state machine + anatomy StateBehavior story 已 cover),showcase 層 manual Disabled/States story retired per F migration(2026-05-15)— anatomy.stories.tsx auto-compile owns StateBehavior 6-canonical。AllSizes 同理 retired(SizeMatrix anatomy auto-compile owns)。
import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import {
  Folder, FileText, FileCode, Image, Settings,
  MoreVertical, Plus, Trash2, Link2, Copy,
  type LucideIcon,
  RefreshCw,
} from 'lucide-react'
import { TreeView, TreeItem, TreeItemMoveItems } from './tree-view'
import type { StepResult } from './tree-step-navigation'
import { Button } from '@/design-system/components/Button/button'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { WideFigure } from '@/design-system/stories-helpers/examples/document'
import { ExampleSection } from '@/design-system/stories-helpers/examples/tutorial-page'
import { SpecLabel } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { CheckboxGroup } from '@/design-system/components/Checkbox/checkbox-group'
import { Field, FieldError, FieldGroup, FieldLabel, useFormValidation } from '@/design-system/components/Field/field'
import { Input } from '@/design-system/components/Input/input'
import { applySelectAll } from '@/design-system/lib/multi-select-ordering'
import { Select } from '@/design-system/components/Select/select'
import { RadioGroup, RadioGroupItem } from '@/design-system/components/RadioGroup/radio-group'
import { DescriptionList, DescriptionItem } from '@/design-system/components/DescriptionList/description-list'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { ScrollArea } from '@/design-system/components/ScrollArea/scroll-area'
import { SurfaceFooter } from '@/design-system/patterns/overlay-surface/overlay-surface'
import { ItemInlineAction, ItemInlineActionButton } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/design-system/components/Tooltip/tooltip'

const meta: Meta = {
  title: 'Design System/Components/TreeView/展示',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: { description: { component: '逐層展開資料夾、文件或分類。可選取項目，也可以用鍵盤或拖曳重新排列。資料只有一層、以後也不會再分時用清單，要比較金額、日期等欄位時用 DataTable。' } },
  },
}
export default meta

type Story = StoryObj

// ── File Browser ────────────────────────────────────────────────────────

export const FileBrowser: Story = {
  name: '檔案瀏覽',
  parameters: { docs: { description: { story: '用左右鍵展開或收起資料夾。滑過截短的檔名可查看全名。' } } },
  render: () => (
    // @layout-space-magic-ok: 有框容器裡的樹列集合:外框只給上下 8px,左右 0 讓滑過 / 選中底色貼齊框邊 = tree-view.spec.md「使用脈絡(Context)與水平 Padding」的「垂直 padding 的歸屬」(story wrapper 自己加 `py-2`;已發布版規格同一句)
    <div className="w-[300px] border border-divider rounded-md bg-surface overflow-hidden py-2">
      <TreeView aria-label="檔案瀏覽" defaultExpandedIds={['src', 'components']}>
        <TreeItem id="src" icon={Folder} label="src">
          <TreeItem id="components" icon={Folder} label="components">
            <TreeItem id="button" icon={FileCode} label="Button.tsx" />
            <TreeItem id="input" icon={FileCode} label="Input.tsx" />
            <TreeItem id="dialog" icon={FileCode} label="ProjectNotificationSettingsDialog.tsx" />
          </TreeItem>
          <TreeItem id="utils" icon={Folder} label="utils">
            <TreeItem id="cn" icon={FileCode} label="cn.ts" />
          </TreeItem>
          <TreeItem id="app" icon={FileCode} label="App.tsx" />
          <TreeItem id="main" icon={FileCode} label="main.tsx" />
        </TreeItem>
        <TreeItem id="public" icon={Folder} label="public">
          <TreeItem id="favicon" icon={Image} label="favicon.svg" />
        </TreeItem>
        <TreeItem id="pkg" icon={FileText} label="package.json" />
        <TreeItem id="readme" icon={FileText} label="README.md" />
      </TreeView>
    </div>
  ),
}

// beta.97 直接修改的 TreeItem expand/collapse chevron hover 證據。
// Chevron 是 tabIndex=-1 的視覺件(不在 Tab 路上,也不在方向鍵路上;鍵盤展開收合走 → / ←),因此以 node data id 精準取真實 button。
export const ActionHoverState: Story = {
  name: '展開動作懸停狀態',
  tags: ['test-only'],
  render: () => (
    <div className="w-[300px] overflow-hidden rounded-md border border-divider bg-surface py-2">
      <TreeView aria-label="專案檔案">
        <TreeItem id="product-roadmap" icon={Folder} label="產品路線圖">
          <TreeItem id="q3-plan" icon={FileText} label="Q3-plan.pdf" />
        </TreeItem>
      </TreeView>
    </div>
  ),
  play: async ({ canvasElement }) => {
    // 展開箭頭 2026-09-29 起保留名字(aria-label 展開 / 收合)、不再 aria-hidden(tree-view.spec.md「Chevron 的特殊性」;待辦總帳 N46)
    const action = canvasElement.querySelector<HTMLElement>(
      '[data-tree-row="product-roadmap"] button[aria-label="展開"]',
    )
    if (!action) throw new Error('TreeView 展開動作不存在')
    action.setAttribute('data-visual-hover-target', '')
  },
}

// ── 步驟導覽樹:商家收款帳戶啟用(tree-view.spec.md「步驟導覽樹」「步驟結果」)──────────────
// 真實情境:商家在金流後台開通收款帳戶。左邊是步驟樹(三個大步驟都**沒有自己的頁面**,只把子步驟分組 → selectable={false}),
// 右邊是目前那一步的整頁內容(user 2026-10-01:「…點擊左側菜單選項右側body就會有對應內容」)。按「下一步」先驗證這一頁:
// 過了 → 這一步列尾畫成功、前往下一步;沒過 → 列尾畫失敗、停在這一頁。「上一步」不驗證。
// 有自己頁面的大步驟很少見,依 user 2026-10-07「2. …此情境若確認真的少之又少就不要展示範例…」**不做範例**(規格只寫規則)。
type OnboardingStepId = 'company' | 'owner' | 'bank' | 'payout' | 'review' | 'agree'
const ONBOARDING_GROUPS: { id: string; label: string; steps: { id: OnboardingStepId; label: string }[] }[] = [
  { id: 'merchant', label: '1. 商家資料', steps: [{ id: 'company', label: '公司基本資料' }, { id: 'owner', label: '負責人身分驗證' }] },
  { id: 'settlement', label: '2. 收款設定', steps: [{ id: 'bank', label: '收款銀行帳戶' }, { id: 'payout', label: '撥款週期' }] },
  { id: 'confirm', label: '3. 確認送出', steps: [{ id: 'review', label: '核對資料' }, { id: 'agree', label: '同意條款並送出' }] },
]
const ONBOARDING_ORDER = ONBOARDING_GROUPS.flatMap((g) => g.steps)
const BANK_OPTIONS = [
  { value: '004', label: '004 臺灣銀行' },
  { value: '012', label: '012 台北富邦銀行' },
  { value: '013', label: '013 國泰世華銀行' },
  { value: '822', label: '822 中國信託商業銀行' },
]
const PAYOUT_LABEL: Record<string, string> = { daily: '每個營業日撥款', weekly: '每週一撥款', monthly: '每月 1 日撥款' }
interface MerchantDraft {
  companyName: string; taxId: string; address: string
  ownerName: string; ownerIdNo: string
  bankCode: string; accountNo: string; accountName: string
  payoutCycle: string; agreed: boolean
}
const INITIAL_DRAFT: MerchantDraft = {
  companyName: '晨光咖啡有限公司', taxId: '24536806', address: '台北市大安區復興南路一段 390 號',
  ownerName: '林雅婷', ownerIdNo: 'A223456789',
  bankCode: '', accountNo: '', accountName: '',
  payoutCycle: 'weekly', agreed: false,
}
const required = (label: string) => (v: unknown) => (String(v ?? '').trim() ? undefined : `${label}必填`)
/** 中華民國身分證字號:1 個大寫英文字母 + 9 個數字,而且檢查碼要對(字母換成兩位數代碼後加權總和 % 10 === 0)。
 *  2026-10-21(r1b TV-01):原本只驗格式,範例預設的 A223456789 格式正確、頁上沒有任何錯誤,樹上卻掛著「上一次送出沒過」的紅叉;
 *  這個號碼的檢查碼其實不對(加權總和 138),補上檢查碼這一關,紅叉才有頁上看得到的理由(tree-view.spec.md「步驟結果」判斷法)。 */
const TW_ID_LETTERS = 'ABCDEFGHJKLMNPQRSTUVXYWZIO' // 索引 + 10 = 字母代碼(A=10 … H=17、J=18 … V=29、X=30、Y=31、W=32、Z=33、I=34、O=35)
const validateTaiwanId = (v: unknown) => {
  const id = String(v ?? '')
  if (!/^[A-Z][12]\d{8}$/.test(id)) return '身分證字號格式是 1 個大寫英文字母加 9 個數字'
  const code = TW_ID_LETTERS.indexOf(id[0]) + 10
  const digits = [Math.floor(code / 10), code % 10, ...id.slice(1).split('').map(Number)]
  const weights = [1, 9, 8, 7, 6, 5, 4, 3, 2, 1, 1]
  return digits.reduce((sum, d, i) => sum + d * weights[i], 0) % 10 === 0 ? undefined : '身分證字號檢查碼不正確'
}

/** 一頁的版面:內容區(標題、說明、欄位,內容長就在這一區裡捲)+ 右半邊置底的 footer(上一步 / 下一步)。
 *  user 2026-10-20「Q1照建議」= 採 AI 建議甲「右半邊置底 footer」(連同當時附的逐段值表;r1b OTH-03 的結論):
 *  - footer = SurfaceFooter(overlay-surface.spec.md「底部區域:按鈕列 vs 列式」的按鈕列;justify-end 靠右、按鈕間 8、上分隔線、上下 tight、左右 loose)。
 *    靠右 → 全局排序 primary 在最右:[上一步 tertiary][下一步 primary](action-bar.spec.md「全局排序」);第一步不渲染上一步。
 *    footer 只在右半邊,左邊的樹全高(overlay-surface.spec.md「欄底 footer(如 comment composer)釘在所屬欄內」);「下一步」每一步都在同一個位置。
 *  - 內容區 = 沒有標題列的 Surface body:上 tight(overlay-surface.spec.md 的 SurfaceBody `py-tight`)、左右 loose、
 *    下 bottom(內容區宣告 data-layout-body="fill",同 dialog.tsx DialogBody:上下由容器自己給、底依最後一個東西照 layoutSpace.spec.md 規則 4);長內容在內容區裡捲(ScrollArea,
 *    overlay-surface.spec.md「Body overflow canonical」)。
 *  - 標題 ↔ 說明 = `--item-gap-label-desc-reading-lg`(2px,同 DialogTitle / DialogDescription,dialog.spec.md「Header 可成長」;
 *    2026-10-21 前用 tight 12 / 16,標題與它自己的說明被當成兩個區塊);說明 → 內容 = loose,6 步同一個距離:標題 + 說明是這一頁整組內容的標題,
 *    不是第一個欄位的小標(user 2026-10-21 A4 甲);每一步的內容是這一步要填 / 要核對的欄位,數量依步驟而變(前 3 步各有好幾個欄位,
 *    撥款週期、同意條款各只有一個),同一個精靈每一步同一個距離,不因某一步剛好只有一個欄位改成 tight(同 Steps:steps.tsx 這一段寫死 loose)
 *    = layoutSpace.spec.md 規則 3「標題區 → 內容」第 1 題(user 2026-11-17 對 r12 第 1 題回「都照你建議，你的理由合理」= 選乙;原話與出處見該段)。
 *    2026-11-17 A67 曾把後 3 步改成 tight,同日退回。
 *  - 標題字級同 DialogTitle(dialog.tsx `text-body-lg font-medium`) */
function OnboardingPage({ title, description, children, onSubmit, onBack, submitLabel = '下一步', submitting }: {
  title: string; description: string; children: React.ReactNode; onSubmit: (e?: React.FormEvent) => void
  onBack?: () => void; submitLabel?: string; submitting?: boolean
}) {
  return (
    <form onSubmit={onSubmit} aria-label={title} className="flex flex-col flex-1 min-h-0">
      <ScrollArea fillX className="flex-1 min-h-0">
        <div data-layout-body="fill" className="px-[var(--layout-space-loose)]">
          <h3 className="text-body-lg font-medium text-foreground">{title}</h3>
          <p className="mt-[var(--item-gap-label-desc-reading-lg)] text-body text-fg-secondary">{description}</p>
          <div className="mt-[var(--layout-space-loose)]">{children}</div>
        </div>
      </ScrollArea>
      <SurfaceFooter>
        {onBack && <Button type="button" variant="tertiary" onClick={onBack}>上一步</Button>}
        <Button type="submit" variant="primary" loading={submitting}>{submitLabel}</Button>
      </SurfaceFooter>
    </form>
  )
}

interface OnboardingStepProps {
  draft: MerchantDraft
  /** 這一頁驗證通過:存值、列尾畫成功、前往下一步 */
  onPass: (patch: Partial<MerchantDraft>) => void
  /** 這一頁驗證沒過:列尾畫失敗、停在這一頁 */
  onFail: () => void
  onBack?: () => void
  /** 範例開始前就已經送出過、沒過的那一頁(useOnboardingForm 的 failedBefore) */
  failedBefore?: boolean
}
/** 送出一頁:useFormValidation 驗過才會呼叫 onSubmit;沒呼叫 = 沒過。
 *  `failedBefore`:這一頁在範例開始之前就送出過、沒過(樹上已經是紅叉)→ 掛上時把每一欄照「離開欄位」那一條驗一次,
 *  錯誤與 aria-invalid 跟著出現 —— 點開這一步,頁上看得到它為什麼失敗(tree-view.spec.md「步驟結果」判斷法;r1b TV-01)。
 *  範例開始之後的失敗不需要這一步:每一頁都一直掛著(見 MerchantOnboarding),上一次送出的值與錯誤原封不動留著。 */
function useOnboardingForm<T extends Record<string, unknown>>(initialValues: T, validate: Partial<Record<keyof T, (v: T[keyof T]) => string | undefined>>, onPass: (v: T) => void, onFail: () => void, failedBefore = false) {
  const passed = React.useRef(false)
  const form = useFormValidation<T>({ initialValues, validate, onSubmit: (v) => { passed.current = true; onPass(v) } })
  React.useEffect(() => {
    if (!failedBefore) return
    for (const name of Object.keys(validate)) form.getInputProps(name as keyof T & string).onBlur()
    // 只在掛上時跑一次:之後的錯誤由使用者自己的離開欄位 / 送出決定
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault()
    passed.current = false
    await form.handleSubmit()
    if (!passed.current) onFail()
  }
  return { form, submit }
}

function CompanyStep({ draft, onPass, onFail }: OnboardingStepProps) {
  const { form, submit } = useOnboardingForm(
    { companyName: draft.companyName, taxId: draft.taxId, address: draft.address },
    { companyName: required('公司名稱'), taxId: (v) => (/^\d{8}$/.test(String(v)) ? undefined : '統一編號是 8 位數字'), address: required('營業地址') },
    onPass, onFail,
  )
  return (
    <OnboardingPage title="公司基本資料" description="與經濟部商工登記資料相同,撥款與發票都會用到。" onSubmit={submit} submitting={form.isSubmitting}>
      <FieldGroup>
        <Field required invalid={!!form.errors.companyName}><FieldLabel>公司名稱</FieldLabel><Input {...form.getInputProps('companyName')} /><FieldError>{form.errors.companyName}</FieldError></Field>
        <Field required invalid={!!form.errors.taxId}><FieldLabel>統一編號</FieldLabel><Input inputMode="numeric" {...form.getInputProps('taxId')} /><FieldError>{form.errors.taxId}</FieldError></Field>
        <Field required invalid={!!form.errors.address}><FieldLabel>營業地址</FieldLabel><Input {...form.getInputProps('address')} /><FieldError>{form.errors.address}</FieldError></Field>
      </FieldGroup>
    </OnboardingPage>
  )
}

function OwnerStep({ draft, onPass, onFail, onBack, failedBefore }: OnboardingStepProps) {
  const { form, submit } = useOnboardingForm(
    { ownerName: draft.ownerName, ownerIdNo: draft.ownerIdNo },
    { ownerName: required('負責人姓名'), ownerIdNo: validateTaiwanId },
    onPass, onFail, failedBefore,
  )
  return (
    <OnboardingPage title="負責人身分驗證" description="依洗錢防制法需核對公司負責人身分,資料只用於這次審核。" onSubmit={submit} onBack={onBack} submitting={form.isSubmitting}>
      <FieldGroup>
        <Field required invalid={!!form.errors.ownerName}><FieldLabel>負責人姓名</FieldLabel><Input {...form.getInputProps('ownerName')} /><FieldError>{form.errors.ownerName}</FieldError></Field>
        <Field required invalid={!!form.errors.ownerIdNo}><FieldLabel>身分證字號</FieldLabel><Input {...form.getInputProps('ownerIdNo')} /><FieldError>{form.errors.ownerIdNo}</FieldError></Field>
      </FieldGroup>
    </OnboardingPage>
  )
}

function BankStep({ draft, onPass, onFail, onBack }: OnboardingStepProps) {
  const { form, submit } = useOnboardingForm(
    { bankCode: draft.bankCode, accountNo: draft.accountNo, accountName: draft.accountName },
    { bankCode: required('收款銀行'), accountNo: (v) => (/^\d{10,14}$/.test(String(v)) ? undefined : '帳號是 10 到 14 位數字'), accountName: required('戶名') },
    onPass, onFail,
  )
  return (
    <OnboardingPage title="收款銀行帳戶" description="戶名必須與公司名稱相同,撥款才不會被退回。" onSubmit={submit} onBack={onBack} submitting={form.isSubmitting}>
      <FieldGroup>
        <Field required invalid={!!form.errors.bankCode}><FieldLabel>收款銀行</FieldLabel><Select aria-label="收款銀行" placeholder="選擇銀行" options={BANK_OPTIONS} {...form.getInputProps('bankCode')} /><FieldError>{form.errors.bankCode}</FieldError></Field>
        <Field required invalid={!!form.errors.accountNo}><FieldLabel>帳號</FieldLabel><Input inputMode="numeric" {...form.getInputProps('accountNo')} /><FieldError>{form.errors.accountNo}</FieldError></Field>
        <Field required invalid={!!form.errors.accountName}><FieldLabel>戶名</FieldLabel><Input {...form.getInputProps('accountName')} /><FieldError>{form.errors.accountName}</FieldError></Field>
      </FieldGroup>
    </OnboardingPage>
  )
}

function PayoutStep({ draft, onPass, onFail, onBack }: OnboardingStepProps) {
  const { form, submit } = useOnboardingForm({ payoutCycle: draft.payoutCycle }, {}, onPass, onFail)
  return (
    <OnboardingPage title="撥款週期" description="款項扣除手續費後,依你選的週期撥入收款帳戶。之後可在設定裡更改。" onSubmit={submit} onBack={onBack} submitting={form.isSubmitting}>
      <Field>
        <FieldLabel>撥款週期</FieldLabel>
        <RadioGroup value={form.values.payoutCycle} onValueChange={(v) => form.setFieldValue('payoutCycle', v)}>
          {Object.entries(PAYOUT_LABEL).map(([value, label]) => <RadioGroupItem key={value} value={value} label={label} />)}
        </RadioGroup>
      </Field>
    </OnboardingPage>
  )
}

function ReviewStep({ draft, onPass, onFail, onBack }: OnboardingStepProps) {
  const { form, submit } = useOnboardingForm({}, {}, onPass, onFail)
  const bank = BANK_OPTIONS.find((b) => b.value === draft.bankCode)?.label ?? '(尚未填寫)'
  return (
    <OnboardingPage title="核對資料" description="送出後由審核團隊在 2 個工作天內完成,期間無法修改。" onSubmit={submit} onBack={onBack} submitting={form.isSubmitting}>
      <DescriptionList cols={1}>
        <DescriptionItem label="公司名稱">{draft.companyName}</DescriptionItem>
        <DescriptionItem label="統一編號">{draft.taxId}</DescriptionItem>
        <DescriptionItem label="負責人">{draft.ownerName}</DescriptionItem>
        <DescriptionItem label="收款帳戶">{draft.accountNo ? `${bank} ${draft.accountNo}` : bank}</DescriptionItem>
        <DescriptionItem label="撥款週期">{PAYOUT_LABEL[draft.payoutCycle]}</DescriptionItem>
      </DescriptionList>
    </OnboardingPage>
  )
}

function AgreeStep({ draft, onPass, onFail, onBack }: OnboardingStepProps) {
  const { form, submit } = useOnboardingForm(
    { agreed: draft.agreed },
    { agreed: (v) => (v === true ? undefined : '請先閱讀並同意收款服務條款') },
    (v) => { onPass(v); toast({ variant: 'success', title: '已送出審核,結果會寄到負責人信箱' }) }, onFail,
  )
  return (
    <OnboardingPage title="同意條款並送出" description="《收款服務條款》說明手續費、撥款時程與爭議款處理方式。" onSubmit={submit} onBack={onBack} submitLabel="送出審核" submitting={form.isSubmitting}>
      {/* 單一同意勾選框放在 Field 裡要包 CheckboxGroup,選項文字才不會被 FieldLabel 接管(checkbox.spec.md「insideGroup && insideField → 保留 label」);
          值走 setFieldValue(checkbox.spec.md「表單驗證接線」v1 邊界) */}
      <Field required invalid={!!form.errors.agreed}>
        <FieldLabel>收款服務條款</FieldLabel>
        <CheckboxGroup>
          <Checkbox name="agreed" label="我已閱讀並同意《收款服務條款》" checked={form.values.agreed} onCheckedChange={(c) => form.setFieldValue('agreed', c === true)} />
        </CheckboxGroup>
        <FieldError>{form.errors.agreed}</FieldError>
      </Field>
    </OnboardingPage>
  )
}

const ONBOARDING_PAGES: Record<OnboardingStepId, (p: OnboardingStepProps) => React.ReactElement> = {
  company: CompanyStep, owner: OwnerStep, bank: BankStep, payout: PayoutStep, review: ReviewStep, agree: AgreeStep,
}

// 範例開始時的進度:「公司基本資料」已完成;「負責人身分驗證」上一次送出沒過(身分證字號檢查碼不對,頁上看得到)。
// 「1. 商家資料」收著 → 替它代顯「其中有錯誤」
const SEEDED_RESULTS: Partial<Record<OnboardingStepId, StepResult>> = { company: 'completed', owner: 'error' }

function MerchantOnboarding() {
  const [current, setCurrent] = React.useState<OnboardingStepId>('bank')
  const [results, setResults] = React.useState<Partial<Record<OnboardingStepId, StepResult>>>(SEEDED_RESULTS)
  const [expanded, setExpanded] = React.useState(() => new Set(['settlement']))
  const [draft, setDraft] = React.useState(INITIAL_DRAFT)
  const selectedIds = React.useMemo(() => new Set([current]), [current])
  // 用頁面上的「下一步 / 上一步」換頁後,焦點交給樹上「你在哪」那一列(aria-current="step",收起時是代顯的大步驟)——
  // 按下去的那顆按鈕跟著原頁一起藏起來,焦點不能掉到 <body>(keyboard-model-canonical.md「焦點不可因 DOM unmount 掉到 body」)。
  // 落點選樹上目前那一步:跟「在樹上按 Enter 換頁」時焦點停的位置相同,讀屏念得出現在到哪一步,下一個 Tab 進到這一頁的第一欄(r1b TV-02)。
  const treeRef = React.useRef<HTMLDivElement>(null)
  const focusTreeAfterNav = React.useRef(false)
  const goTo = (id: OnboardingStepId) => { focusTreeAfterNav.current = true; setCurrent(id) }
  React.useEffect(() => {
    if (!focusTreeAfterNav.current) return
    focusTreeAfterNav.current = false
    treeRef.current?.querySelector<HTMLElement>('[aria-current="step"]')?.focus()
  }, [current])
  return (
    <>
      <Toaster />
      {/* 固定高度(沿用原本的 460px 當高度):內容區才會在自己裡面捲、footer 才釘得住(原本 min-h 讓外框跟著內容長,footer 位置每頁不同) */}
      <div className="flex w-full min-w-md max-w-[760px] h-[460px] overflow-hidden rounded-md border border-divider bg-surface">
        {/* @layout-space-magic-ok: 有框容器裡的樹列集合:外框只給上下 8px,左右 0 讓滑過 / 選中底色貼齊框邊 = tree-view.spec.md「使用脈絡(Context)與水平 Padding」的「垂直 padding 的歸屬」(story wrapper 自己加 `py-2`;已發布版規格同一句) */}
        <nav aria-label="開通進度" className="w-[240px] shrink-0 border-r border-divider py-2">
          <TreeView
            ref={treeRef}
            aria-label="收款帳戶開通步驟"
            stepNavigation
            selectedIds={selectedIds}
            onSelectedChange={(ids) => { const id = [...ids][0] as OnboardingStepId | undefined; if (id) setCurrent(id) }}
            expandedIds={expanded}
            onExpandedChange={setExpanded}
          >
            {ONBOARDING_GROUPS.map((group) => (
              <TreeItem key={group.id} id={group.id} label={group.label} selectable={false}>
                {group.steps.map((step) => <TreeItem key={step.id} id={step.id} label={step.label} status={results[step.id]} />)}
              </TreeItem>
            ))}
          </TreeView>
        </nav>
        {/* 每一頁都一直掛著,只露出目前那一頁(2026-10-21,r1b TV-01):換頁不再卸載上一頁,頁上打的字、上一次送出的錯誤
            回來時都還在 —— 修前以 key={current} 換頁,回到送出失敗的那一頁時頁上 0 個錯誤,樹上卻還是紅叉。 */}
        <section aria-label="目前步驟" className="w-0 flex-1 min-w-0 min-h-0 flex flex-col">
          {ONBOARDING_ORDER.map((step, index) => {
            const Page = ONBOARDING_PAGES[step.id]
            const next = ONBOARDING_ORDER[index + 1]
            return (
              <div key={step.id} className={step.id === current ? 'flex flex-col flex-1 min-h-0' : 'hidden'}>
                <Page
                  draft={draft}
                  failedBefore={SEEDED_RESULTS[step.id] === 'error'}
                  onPass={(patch) => {
                    setDraft((d) => ({ ...d, ...patch }))
                    setResults((r) => ({ ...r, [step.id]: 'completed' }))
                    if (next) goTo(next.id)
                  }}
                  onFail={() => setResults((r) => ({ ...r, [step.id]: 'error' }))}
                  onBack={index > 0 ? () => goTo(ONBOARDING_ORDER[index - 1].id) : undefined}
                />
              </div>
            )
          })}
        </section>
      </div>
    </>
  )
}

export const Stepper: Story = {
  name: '步驟引導',
  parameters: {
    docs: {
      description: {
        story:
          '開通商家帳戶時，按「下一步」驗證本頁。留空必填欄位，再收起所屬步驟，紅叉會移到群組名稱旁。重新展開後，已填內容和錯誤提示都還在。',
      },
    },
  },
  render: () => <WideFigure aria-label="開通商家帳戶"><MerchantOnboarding /></WideFigure>,
}

// ── 步驟導覽樹契約夾具(test-only;scripts/gates/browser/tree-view-step-navigation-invariant.mjs 量的就是這三棵樹)──────────
// 不給讀者看(test-only 不進側欄與文件頁):有自己頁面的大步驟依 user 2026-10-07 不做範例,它的規則只由這個夾具與閘守住。
// 夾具:沒有自己頁面的大步驟(含巢狀)/ 有自己頁面的大步驟 / 停用的列 / 沒開 stepNavigation 的一般樹兩棵(沒開 expandOnSelect、開了 expandOnSelect;對照:不得變成步驟導覽)。
// 每棵樹的選取與展開由這裡持有(受控),外層 data-selected / data-expanded 給閘讀;window.__treeStepFixture[name] 讓閘把狀態重設成指定的起點。
interface StepFixtureState { selected: string | null; expanded: string[] }
function StepFixtureTree({ name, label, initial, stepNavigation = true, expandOnSelect = false, children }: {
  name: string; label: string; initial: StepFixtureState; stepNavigation?: boolean; expandOnSelect?: boolean; children: React.ReactNode
}) {
  const [selected, setSelected] = React.useState(initial.selected)
  const [expanded, setExpanded] = React.useState(() => new Set(initial.expanded))
  React.useEffect(() => {
    // 閘用的掛鉤:scripts/gates/browser/tree-view-step-navigation-invariant.mjs 經 window.__treeStepFixture 把狀態重設成起點(f0dbaf5a 加,2026-10-14 複查)
    const w = window as unknown as { __treeStepFixture?: Record<string, (s: StepFixtureState) => void> }
    w.__treeStepFixture = { ...w.__treeStepFixture, [name]: (s) => { setSelected(s.selected); setExpanded(new Set(s.expanded)) } }
  }, [name])
  const selectedIds = React.useMemo(() => new Set(selected ? [selected] : []), [selected])
  return (
    // @layout-space-magic-ok: 有框容器裡的樹列集合:外框只給上下 8px,左右 0 讓滑過 / 選中底色貼齊框邊 = tree-view.spec.md「使用脈絡(Context)與水平 Padding」的「垂直 padding 的歸屬」(story wrapper 自己加 `py-2`;已發布版規格同一句)
    <div
      data-step-fixture={name}
      data-selected={selected ?? ''}
      data-expanded={[...expanded].sort().join(',')}
      className="w-[300px] rounded-md border border-divider bg-surface py-2"
    >
      <TreeView
        aria-label={label}
        stepNavigation={stepNavigation}
        expandOnSelect={expandOnSelect}
        selectedIds={selectedIds}
        onSelectedChange={(ids) => setSelected([...ids][0] ?? null)}
        expandedIds={expanded}
        onExpandedChange={setExpanded}
      >
        {children}
      </TreeView>
    </div>
  )
}

const fixtureMore = { icon: MoreVertical, label: '更多操作', onClick: () => {} }

export const StepNavigationContract: Story = {
  name: '步驟導覽契約夾具',
  tags: ['test-only'],
  render: () => (
    <div className="flex flex-wrap items-start gap-[var(--layout-space-loose)]">
      <StepFixtureTree name="pageless" label="門市開通步驟" initial={{ selected: 'p2a', expanded: ['p2'] }}>
        <TreeItem id="p1" label="1. 商家資料" selectable={false}>
          <TreeItem id="p1a" label="公司基本資料" status="completed" inlineActions={[fixtureMore]} />
          <TreeItem id="p1b" label="負責人身分驗證" status="completed" />
        </TreeItem>
        <TreeItem id="p2" label="2. 收款設定" selectable={false}>
          <TreeItem id="p2a" label="收款銀行帳戶" status="error" />
          <TreeItem id="p2b" label="撥款週期" />
        </TreeItem>
        <TreeItem id="p3" label="3. 門市設定" selectable={false}>
          <TreeItem id="p3n" label="收銀機" selectable={false}>
            <TreeItem id="p3n1" label="連線設定" status="completed" />
            <TreeItem id="p3n2" label="發票機" />
          </TreeItem>
          <TreeItem id="p3c" label="營業時間" status="completed" />
        </TreeItem>
      </StepFixtureTree>
      <StepFixtureTree name="page" label="建置執行紀錄" initial={{ selected: 'h3', expanded: [] }}>
        <TreeItem id="h1" label="建置" status="error">
          <TreeItem id="h1a" label="安裝相依套件" status="completed" />
          <TreeItem id="h1b" label="執行單元測試" status="error" />
        </TreeItem>
        <TreeItem id="h2" label="部署" status="completed">
          <TreeItem id="h2a" label="上傳映像檔" status="completed" />
        </TreeItem>
        <TreeItem id="h3" label="通知" />
      </StepFixtureTree>
      {/* 停用 × 步驟結果(2026-10-21,r1b TV-04):送出後鎖住、不能再改的步驟 —— 列尾的勾 / 叉一律停用色,靠形狀分辨
          (tree-view.spec.md「步驟結果」的「停用的列」,M24 disabled > 其他)。修前沒有任何 story 畫出這一格,閘量不到 */}
      {/* 列名不與同頁其他夾具樹重複:閘用無障礙樹的列名對照說明(S1 / S2) */}
      <StepFixtureTree name="locked" label="已送出的開通申請" initial={{ selected: null, expanded: ['lk'] }}>
        <TreeItem id="lk" label="1. 申請資料(審核中)" selectable={false}>
          <TreeItem id="lk1" label="營業登記資料" status="completed" disabled />
          <TreeItem id="lk2" label="代表人證件(退件)" status="error" disabled />
        </TreeItem>
      </StepFixtureTree>
      <StepFixtureTree name="plain" label="專案檔案" initial={{ selected: 'f2', expanded: [] }} stepNavigation={false}>
        <TreeItem id="f1" icon={Folder} label="設計稿">
          <TreeItem id="f1a" icon={FileText} label="首頁.fig" />
        </TreeItem>
        <TreeItem id="f2" icon={FileText} label="需求.md" />
      </StepFixtureTree>
      {/* 單選 + expandOnSelect 的一般樹(2026-10-27,NJ-12):步驟導覽改成明確的 stepNavigation 之後,這種樹不再被連帶改成步驟導覽 ——
          點資料夾文字選取並展開,但沒有 aria-current="step"、沒有列尾結果槽(閘 F2) */}
      <StepFixtureTree name="plainExpand" label="團隊資料夾" initial={{ selected: 'e2', expanded: [] }} stepNavigation={false} expandOnSelect>
        <TreeItem id="e1" icon={Folder} label="行銷素材">
          <TreeItem id="e1a" icon={FileText} label="春季活動企劃.docx" />
        </TreeItem>
        <TreeItem id="e2" icon={FileText} label="年度預算.xlsx" />
      </StepFixtureTree>
    </div>
  ),
}

// ── Multi-select with Checkbox ───────────────────────────────────────────

const PERMISSION_GROUPS: Record<string, readonly string[]> = {
  read: ['read-docs', 'read-media'],
  write: ['write-docs', 'write-media'],
}

/** `sentinels`:樹的前後各放一顆看不見的按鈕,只給 test-only「多選 — 鍵盤路線」量「Tab 一下離開整棵樹」;讀者看的「多選」不放 */
const CheckboxTree = ({ sentinels = false }: { sentinels?: boolean }) => {
  const [selectedIds, setSelectedIds] = React.useState(
    () => new Set(['read', 'read-docs', 'read-media', 'write-docs'])
  )

  const handleSelectedChange = React.useCallback((proposedIds: Set<string>) => {
    setSelectedIds((previousIds) => {
      const nextIds = new Set(proposedIds)
      const changedId = [...new Set([...previousIds, ...proposedIds])]
        .find((id) => previousIds.has(id) !== proposedIds.has(id))

      // 點 parent 時整組 cascade；點 child 時再由 children 真實狀態推導 parent。
      const changedChildren = changedId ? PERMISSION_GROUPS[changedId] : undefined
      if (changedId && changedChildren) {
        for (const childId of changedChildren) {
          if (proposedIds.has(changedId)) nextIds.add(childId)
          else nextIds.delete(childId)
        }
      }

      for (const [parentId, childIds] of Object.entries(PERMISSION_GROUPS)) {
        if (childIds.every((childId) => nextIds.has(childId))) nextIds.add(parentId)
        else nextIds.delete(parentId)
      }
      return nextIds
    })
  }, [])

  // parent 的 indeterminate 邏輯
  const readAll = PERMISSION_GROUPS.read.every((id) => selectedIds.has(id))
  const readSome = PERMISSION_GROUPS.read.some((id) => selectedIds.has(id))
  const writeAll = PERMISSION_GROUPS.write.every((id) => selectedIds.has(id))
  const writeSome = PERMISSION_GROUPS.write.some((id) => selectedIds.has(id))

  return (
    <div>
      {sentinels && <button type="button" className="sr-only">樹狀清單之前</button>}
      {/* @layout-space-magic-ok: 有框容器裡的樹列集合:外框只給上下 8px,左右 0 讓滑過 / 選中底色貼齊框邊 = tree-view.spec.md「使用脈絡(Context)與水平 Padding」的「垂直 padding 的歸屬」(story wrapper 自己加 `py-2`;已發布版規格同一句) */}
      <div className="w-[300px] border border-divider rounded-md bg-surface overflow-hidden py-2">
        <TreeView
          selectionMode="multiple"
          aria-label="權限選擇"
          selectedIds={selectedIds}
          onSelectedChange={handleSelectedChange}
          defaultExpandedIds={['read', 'write']}
        >
          <TreeItem
            id="read"
            icon={Folder}
            label="讀取權限"
            checkbox={
              <Checkbox
                size="md"
                checked={readAll ? true : readSome ? 'indeterminate' : false}
                aria-label="讀取權限"
              />
            }
          >
            <TreeItem id="read-docs" icon={FileText} label="文件" />
            <TreeItem id="read-media" icon={Image} label="媒體檔案" />
          </TreeItem>
          <TreeItem
            id="write"
            icon={Folder}
            label="寫入權限"
            checkbox={
              <Checkbox
                size="md"
                checked={writeAll ? true : writeSome ? 'indeterminate' : false}
                aria-label="寫入權限"
              />
            }
          >
            <TreeItem id="write-docs" icon={FileText} label="文件" />
            <TreeItem id="write-media" icon={Image} label="媒體檔案" />
          </TreeItem>
        </TreeView>
      </div>
      {sentinels && <button type="button" className="sr-only">樹狀清單之後</button>}
    </div>
  )
}

export const WithCheckbox: Story = {
  name: '多選',
  parameters: { docs: { description: { story: '取消「讀取權限」，底下兩項會一起取消。「寫入權限」只勾了其中一項，所以顯示半選。這個連動由產品算好，元件預設每一列各自勾選。' } } },
  render: () => <CheckboxTree />,
}

// 多選的鍵盤路線(test-only,只給閘與 play 量;讀者看的「多選」不帶 play、不留鍵盤焦點 —— 稽核 M033)
export const WithCheckboxKeyboardContract: Story = {
  name: '多選 — 鍵盤路線',
  tags: ['test-only'],
  // play 造出的鍵盤焦點就是本則要驗的東西(story-rules.md「示範時的焦點」:留著焦點的 story 必須標 keep)
  // @example-basis: packages/design-system/ds-canonical/rules/story-rules.md「示範時的焦點」段:「滑鼠移過 / 鍵盤聚焦、焦點鎖、焦點接力、play 裡明寫 `.focus()` 或 `userEvent.keyboard`」
  parameters: { demoFocus: 'keep' },
  render: () => <CheckboxTree sentinels />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const before = canvas.getByRole('button', { name: '樹狀清單之前' })
    // 2026-09-25 總帳 B9:tree → treegrid,焦點由容器上的虛擬焦點改為列上的 roving tabindex(真焦點)
    const tree = canvas.getByRole('treegrid', { name: '權限選擇' })
    const after = canvas.getByRole('button', { name: '樹狀清單之後' })
    const visualCheckboxes = canvasElement.querySelectorAll('[role="checkbox"]')

    await expect(visualCheckboxes).toHaveLength(6)
    for (const checkbox of visualCheckboxes) {
      await expect(checkbox).toHaveAttribute('aria-hidden', 'true')
      await expect(checkbox).toHaveAttribute('tabindex', '-1')
    }
    // 容器本身不可聚焦 —— 唯一的 Tab 停靠點在列上
    await expect(tree).not.toHaveAttribute('tabindex')

    const readRow = canvasElement.querySelector<HTMLElement>('[data-tree-row="read"]')
    const readDocsRow = canvasElement.querySelector<HTMLElement>('[data-tree-row="read-docs"]')
    if (!readRow || !readDocsRow) throw new Error('TreeView 多選測試節點不存在')

    await userEvent.click(readRow)
    await expect(readRow).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}')
    await expect(readDocsRow).toHaveFocus()

    // 離開再回來:落在上次停的那一列;再按一下 Tab 就離開整棵樹
    before.focus()
    await userEvent.tab()
    await expect(readDocsRow).toHaveFocus()
    await userEvent.tab()
    await expect(after).toHaveFocus()
  },
}

// ── Row actions + keyboard route(2026-09-25 總帳 B9)──────────────────
// 列上的「更多操作」「新增頁面」:平常隱藏、滑過或鍵盤焦點在這一列時出現;
// 鍵盤走法 = ↑↓ 換列、→ 進這一列的按鈕、← 回列、Tab 一下離開整棵樹(SSOT:tree-view.spec.md「鍵盤導覽」)。

/** 鍵盤路線夾具用的樹:按鈕執行後把動作寫在下方讀數,play 用它驗證「Enter 執行按鈕自己的動作、焦點留在按鈕」。只在 test-only 那一則用 */
const RowActionsContractTree = () => {
  const [lastAction, setLastAction] = React.useState<string | null>(null)
  // 每一列都是 ⋯ + ＋(row-suffix.spec.md「滑過才出現的列尾後綴」第一段:同一區塊每列滑過出現的操作一樣;BL-272)
  const more = (name: string) => ({ icon: MoreVertical, label: '更多操作', onClick: () => setLastAction(`更多操作 —「${name}」`) })
  const add = (name: string) => ({ icon: Plus, label: '新增頁面', onClick: () => setLastAction(`新增頁面 —「${name}」`) })
  return (
    // 樹 ↔ 它下方的動作讀數 = tight(控件 → 它的讀數,layoutSpace.spec.md 規則 3);前後兩顆 sr-only 鈕絕對定位、不佔版位
    <ExampleGroup>
      <button type="button" className="sr-only">樹狀清單之前</button>
      {/* @layout-space-magic-ok: 有框容器裡的樹列集合:外框只給上下 8px,左右 0 讓滑過 / 選中底色貼齊框邊 = tree-view.spec.md「使用脈絡(Context)與水平 Padding」的「垂直 padding 的歸屬」(story wrapper 自己加 `py-2`;已發布版規格同一句) */}
      <div className="w-[320px] border border-divider rounded-md bg-surface overflow-hidden py-2">
        <TreeView aria-label="產品文件" defaultExpandedIds={['requirements']} defaultSelectedIds={['checkout-prd']}>
          <TreeItem id="requirements" icon={Folder} label="產品需求" inlineActions={[more('產品需求'), add('產品需求')]}>
            <TreeItem id="roadmap" icon={FileText} label="2026 Q4 路線圖" inlineActions={[more('2026 Q4 路線圖'), add('2026 Q4 路線圖')]} />
            <TreeItem id="checkout-prd" icon={FileText} label="付款流程改版 PRD" inlineActions={[more('付款流程改版 PRD'), add('付款流程改版 PRD')]} />
          </TreeItem>
          <TreeItem id="design" icon={Folder} label="設計交付" inlineActions={[more('設計交付'), add('設計交付')]}>
            <TreeItem id="component-spec" icon={FileText} label="元件規格" inlineActions={[more('元件規格'), add('元件規格')]} />
          </TreeItem>
          <TreeItem id="meeting-notes" icon={FileText} label="週會紀錄" inlineActions={[more('週會紀錄'), add('週會紀錄')]} />
        </TreeView>
      </div>
      <SpecLabel as="p" aria-live="polite">
        {lastAction ? `最近一次動作:${lastAction}` : '尚未執行任何動作'}
      </SpecLabel>
      <button type="button" className="sr-only">樹狀清單之後</button>
    </ExampleGroup>
  )
}

// 列上動作的鍵盤路線(test-only;讀者看的「列上的動作」不帶 play、不留鍵盤焦點,「更多操作」是真的選單 —— 稽核 M033)
export const RowActionsKeyboardContract: Story = {
  name: '列上的動作 — 鍵盤路線',
  tags: ['test-only'],
  parameters: {
    // play 用鍵盤走完整條路線(story-rules.md「示範時的焦點」:示範焦點的 story 必須標 keep)
    // @example-basis: packages/design-system/ds-canonical/rules/story-rules.md「示範時的焦點」段:「滑鼠移過 / 鍵盤聚焦、焦點鎖、焦點接力、play 裡明寫 `.focus()` 或 `userEvent.keyboard`」
    demoFocus: 'keep',
    docs: {
      description: {
        story:
          '每一列的「更多操作」「新增頁面」平常隱藏,滑過列、或鍵盤焦點在這一列(列本身或列上的按鈕)時出現。' +
          '鍵盤:Tab 進到樹(落在選中的那一列)→ ↑↓ 換列 → → 進這一列的按鈕,→ / ← 在按鈕之間走,第一顆再按 ← 回到列;' +
          '收著的資料夾按 → 先展開,已展開的資料夾再按 → 才進按鈕。不論停在列上或按鈕上,Tab 一下就離開整棵樹 —— 別列的按鈕不在 Tab 路上。',
      },
    },
  },
  render: () => <RowActionsContractTree />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const before = canvas.getByRole('button', { name: '樹狀清單之前' })
    const after = canvas.getByRole('button', { name: '樹狀清單之後' })
    const tree = canvas.getByRole('treegrid', { name: '產品文件' })
    const row = (id: string) => {
      const el = canvasElement.querySelector<HTMLElement>(`[data-tree-row="${id}"]`)
      if (!el) throw new Error(`找不到列 ${id}`)
      return el
    }
    const actionsOf = (id: string) => Array.from(row(id).querySelectorAll<HTMLElement>('[data-tree-actions] button'))

    // 1. Tab 路上只有一站:唯一 tabIndex ≥ 0 的是選中的那一列;列上按鈕全是 -1 而且都有名稱(總帳 B9)
    const stops = Array.from(tree.querySelectorAll<HTMLElement>('[tabindex]')).filter((el) => el.tabIndex >= 0)
    await expect(stops).toEqual([row('checkout-prd')])
    for (const button of tree.querySelectorAll<HTMLElement>('[data-tree-actions] button')) {
      await expect(button).toHaveAttribute('tabindex', '-1')
      await expect(button.getAttribute('aria-label')?.trim()).toBeTruthy()
    }

    // 2. Tab 進來落在選中的列;再按一下 Tab 就離開整棵樹;Shift+Tab 回到同一列
    before.focus()
    await userEvent.tab()
    await expect(row('checkout-prd')).toHaveFocus()
    await userEvent.tab()
    await expect(after).toHaveFocus()
    await userEvent.tab({ shift: true })
    await expect(row('checkout-prd')).toHaveFocus()

    // 3. 葉節點:→ 進這一列第一顆按鈕、→ 第二顆,最後一顆再 → 不動;Enter 執行按鈕自己的動作、焦點留在按鈕;Tab 一下離開
    const [prdMore, prdAdd] = actionsOf('checkout-prd')
    await userEvent.keyboard('{ArrowRight}')
    await expect(prdMore).toHaveFocus()
    await userEvent.keyboard('{ArrowRight}')
    await expect(prdAdd).toHaveFocus()
    await userEvent.keyboard('{ArrowRight}')
    await expect(prdAdd).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(canvas.getByText('最近一次動作:新增頁面 —「付款流程改版 PRD」')).toBeInTheDocument()
    await expect(prdAdd).toHaveFocus()
    await userEvent.tab()
    await expect(after).toHaveFocus()

    // 4. 回來後 ↑↑ 到展開的資料夾:→ 第一顆、→ 第二顆、→ 不動、← 第一顆、← 回列
    await userEvent.tab({ shift: true })
    await expect(row('checkout-prd')).toHaveFocus()
    await userEvent.keyboard('{ArrowUp}{ArrowUp}')
    await expect(row('requirements')).toHaveFocus()
    const [folderMore, folderAdd] = actionsOf('requirements')
    await userEvent.keyboard('{ArrowRight}')
    await expect(folderMore).toHaveFocus()
    await userEvent.keyboard('{ArrowRight}')
    await expect(folderAdd).toHaveFocus()
    await userEvent.keyboard('{ArrowRight}')
    await expect(folderAdd).toHaveFocus()
    await userEvent.keyboard('{ArrowLeft}')
    await expect(folderMore).toHaveFocus()
    await userEvent.keyboard('{ArrowLeft}')
    await expect(row('requirements')).toHaveFocus()

    // 5. 列上 ← / → 維持樹的語意(收合、再展開,焦點不離開這一列);按鈕上 ↓ 換到下一列
    await userEvent.keyboard('{ArrowLeft}')
    await expect(row('requirements')).toHaveAttribute('aria-expanded', 'false')
    await userEvent.keyboard('{ArrowRight}')
    await expect(row('requirements')).toHaveAttribute('aria-expanded', 'true')
    await expect(row('requirements')).toHaveFocus()
    await userEvent.keyboard('{ArrowRight}{ArrowDown}')
    await expect(row('roadmap')).toHaveFocus()

    // 收尾:焦點放回樹外(sr-only 哨兵),畫面回到滑鼠使用者看到的樣子
    after.focus()
  },
}

// ── 列上的動作(讀者看的版本)────────────────────────────────────────────
// 知識庫的文件樹:每一列的「更多操作」打開選單(複製連結 / 建立副本),「新增頁面」在這一頁底下加一頁並展開 —— 每一列都有這兩顆
//(同一區塊每列滑過出現的操作一樣 = row-suffix.spec.md「滑過才出現的列尾後綴」第一段,BL-272;Notion 側欄任何一頁都能再放子頁:
// 「if you hover over any existing page in your sidebar, you'll see a `+` appear. Click that to add a page nested inside that page.」
// https://www.notion.com/help/navigate-with-the-sidebar )。
// 平常隱藏、滑過或鍵盤焦點在這一列時出現;鍵盤路線見 docs 說明,自動驗證在 test-only「列上的動作 — 鍵盤路線」。
// 「更多操作」是選單觸發鈕:走 inlineActionsSlot(inline-action.spec.md「Escape hatch slot」;觸發鈕 = ItemInlineActionButton,
// 同 Breadcrumb 折疊 ⋯ / DataTable 欄位選單),圖示、尺寸、滑過底色與 inlineActions 那顆同一個 primitive。
// folder = 這一列是資料夾(圖示);頁面加了子頁仍是頁面圖示,只多出展開箭頭
interface DocNode { id: string; label: string; folder?: boolean; children?: DocNode[] }
const DOC_TREE_SEED: DocNode[] = [
  { id: 'requirements', label: '產品需求', folder: true, children: [
    { id: 'roadmap', label: '2026 Q4 路線圖' },
    { id: 'checkout-prd', label: '付款流程改版 PRD' },
  ] },
  { id: 'design', label: '設計交付', folder: true, children: [{ id: 'component-spec', label: '元件規格' }] },
  { id: 'meeting-notes', label: '週會紀錄' },
]
const insertAfter = (nodes: DocNode[], id: string, node: DocNode): DocNode[] =>
  nodes.flatMap((n) => [n.children ? { ...n, children: insertAfter(n.children, id, node) } : n, ...(n.id === id ? [node] : [])])
const appendChild = (nodes: DocNode[], id: string, node: DocNode): DocNode[] =>
  nodes.map((n) => (n.id === id ? { ...n, children: [...(n.children ?? []), node] } : n.children ? { ...n, children: appendChild(n.children, id, node) } : n))

function DocRowActions({ node, onDuplicate, onAddPage }: { node: DocNode; onDuplicate: () => void; onAddPage: () => void }) {
  const copyLink = async () => {
    const url = `https://wiki.example.com/docs/${node.id}`
    try {
      await navigator.clipboard.writeText(url)
      toast({ variant: 'neutral', title: '連結已複製' })
    } catch {
      toast({ variant: 'error', title: '無法存取剪貼簿,請改用瀏覽器網址列複製' })
    }
  }
  return (
    <>
      <DropdownMenu>
        {/* TooltipTrigger 放最內側:放外側時它的 data-state 蓋掉 DropdownMenuTrigger 的 open
            (lib/toggle-under-tooltip.tsx 檔頭;scripts/gates/browser/context-menu-invariant.mjs Z2) */}
        <Tooltip>
          <DropdownMenuTrigger asChild>
            <TooltipTrigger asChild>
              <ItemInlineActionButton icon={MoreVertical} aria-label="更多操作" />
            </TooltipTrigger>
          </DropdownMenuTrigger>
          <TooltipContent>更多操作</TooltipContent>
        </Tooltip>
        <DropdownMenuContent align="end">
          <DropdownMenuItem startIcon={Link2} onClick={copyLink}>複製連結</DropdownMenuItem>
          <DropdownMenuItem startIcon={Copy} onClick={onDuplicate}>建立副本</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ItemInlineAction action={{ icon: Plus, label: '新增頁面', onClick: onAddPage }} />
    </>
  )
}

const RowActionsTree = () => {
  const [nodes, setNodes] = React.useState(DOC_TREE_SEED)
  const [expanded, setExpanded] = React.useState(() => new Set(['requirements']))
  const counter = React.useRef(0)
  const duplicate = (node: DocNode) => {
    counter.current += 1
    setNodes((prev) => insertAfter(prev, node.id, { id: `${node.id}-copy-${counter.current}`, label: `${node.label}(副本)` }))
  }
  const addPage = (parent: DocNode) => {
    counter.current += 1
    setNodes((prev) => appendChild(prev, parent.id, { id: `${parent.id}-page-${counter.current}`, label: '未命名頁面' }))
    setExpanded((prev) => new Set(prev).add(parent.id))
  }
  const renderDocs = (list: DocNode[]): React.ReactNode => list.map((n) => (
    <TreeItem
      key={n.id}
      id={n.id}
      icon={n.folder ? Folder : FileText}
      label={n.label}
      inlineActionsSlot={<DocRowActions node={n} onDuplicate={() => duplicate(n)} onAddPage={() => addPage(n)} />}
    >
      {n.children ? renderDocs(n.children) : undefined}
    </TreeItem>
  ))
  return (
    <>
      <Toaster />
      {/* @layout-space-magic-ok: 有框容器裡的樹列集合:外框只給上下 8px,左右 0 讓滑過 / 選中底色貼齊框邊 = tree-view.spec.md「使用脈絡(Context)與水平 Padding」的「垂直 padding 的歸屬」(story wrapper 自己加 `py-2`;已發布版規格同一句) */}
      <div className="w-[320px] border border-divider rounded-md bg-surface overflow-hidden py-2">
        <TreeView aria-label="產品文件" expandedIds={expanded} onExpandedChange={setExpanded} defaultSelectedIds={['checkout-prd']}>
          {renderDocs(nodes)}
        </TreeView>
      </div>
    </>
  )
}

export const RowActions: Story = {
  name: '列上的動作',
  parameters: {
    docs: {
      description: {
        story:
          '滑過任一頁並按「新增頁面」，子頁會長在它底下，原本沒有子頁的頁面也會多出展開箭頭。用鍵盤時，按右方向鍵先展開收合的資料夾，再按一次走進這一列的按鈕。按 Tab 直接離開整棵樹。',
      },
    },
  },
  render: () => <RowActionsTree />,
}

// ── 從 ⋯ 選單重新同步(inline-action.spec.md「處理中」)────────────────────
// 量測依據 hover-reveal-open-menu-invariant.mjs(從選單選的,由 ⋯ 轉圈);讀者看的在 Sidebar 展示「重新同步一列」與設計規格「狀態行為」的「列上的動作」。
const SYNC_DELAY = 2500
const SyncRowMenu = ({ name }: { name: string }) => {
  const [syncing, setSyncing] = React.useState(false)
  const label = syncing ? '正在重新同步' : '更多操作'
  const sync = () => {
    setSyncing(true)
    setTimeout(() => { setSyncing(false); toast({ variant: 'success', title: `「${name}」已同步` }) }, SYNC_DELAY)
  }
  return (
    <DropdownMenu>
      <Tooltip>
        <DropdownMenuTrigger asChild>
          <TooltipTrigger asChild>
            <ItemInlineActionButton icon={MoreVertical} aria-label={label} loading={syncing} />
          </TooltipTrigger>
        </DropdownMenuTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end">
        <DropdownMenuItem startIcon={RefreshCw} onClick={sync}>重新同步</DropdownMenuItem>
        <DropdownMenuItem startIcon={Link2} onClick={() => toast({ variant: 'neutral', title: '已複製連結' })}>複製連結</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export const RowSync: Story = {
  name: '重新同步一列',
  tags: ['test-only'],
  parameters: { docs: { description: { story: '滑過「場地報價」，從「更多操作」選「重新同步」。選單關上後，那顆按鈕會原地轉圈，提示換成「正在重新同步」，做完才恢復。' } } },
  render: () => (
    <>
      <Toaster />
      <div className="w-[320px]">
        <TreeView aria-label="春季活動檔案" defaultExpandedIds={['campaign']}>
          <TreeItem id="campaign" icon={Folder} label="春季活動" inlineActionsSlot={<SyncRowMenu name="春季活動" />}>
            <TreeItem id="signup" icon={FileText} label="報名表" inlineActionsSlot={<SyncRowMenu name="報名表" />} />
            <TreeItem id="venue-quote" icon={FileText} label="場地報價" inlineActionsSlot={<SyncRowMenu name="場地報價" />} />
          </TreeItem>
        </TreeView>
      </div>
    </>
  ),
}

// ── 刪除節點後焦點接力(2026-09-29 待辦總帳 N46「刪除 / 消失後焦點去下一項」)──────────
// 真實情境:知識庫的頁面樹,列上的「刪除」把節點從資料裡拿掉。焦點在被刪的那一列(或它的按鈕)上時,
// 接力到畫面順序的**下一個可見列**(可能是下一個頂層節點);沒有下一列 → **上一個可見列**(可能就是父節點);刪到一個不剩 → **樹本身**;禁止掉到 body。
// 落點順序同 FileUpload 的移除鈕(下一個 → 上一個 → 擁有者)。
type WikiNode = { id: string; label: string; children?: WikiNode[] }
const dropNode = (nodes: WikiNode[], id: string): WikiNode[] =>
  nodes.filter((n) => n.id !== id).map((n) => (n.children ? { ...n, children: dropNode(n.children, id) } : n))
// @layout-space-magic-ok: 有框容器裡的樹列集合:外框只給上下 8px,左右 0 讓滑過 / 選中底色貼齊框邊 = tree-view.spec.md「使用脈絡(Context)與水平 Padding」的「垂直 padding 的歸屬」(story wrapper 自己加 `py-2`;已發布版規格同一句)
const TreeFrame = ({ children }: { children: React.ReactNode }) => <div className="w-[320px] border border-divider rounded-md bg-surface overflow-hidden py-2">{children}</div>
const DeleteHandoffTree = () => {
  const [nodes, setNodes] = React.useState<WikiNode[]>([
    { id: 'handbook', label: '員工手冊', children: [
      { id: 'onboarding', label: '到職第一週' },
      { id: 'expense', label: '報帳流程' },
      { id: 'leave', label: '請假規定' },
    ] },
    { id: 'archive', label: '封存' },
  ])
  const [guides, setGuides] = React.useState<WikiNode[]>([{ id: 'refund', label: '退款規則' }, { id: 'shipping', label: '出貨時程' }])
  const [team, setTeam] = React.useState<WikiNode[]>([
    { id: 'launch', label: '上線專案', children: [{ id: 'interview', label: '需求訪談' }, { id: 'schedule', label: '時程表' }] },
    { id: 'minutes', label: '會議紀錄' },
    { id: 'checklist', label: '上線檢查表' },
    { id: 'review', label: '回顧' },
  ])
  const remove = (id: string) => ({ icon: Trash2, label: '刪除', onClick: () => setNodes((prev) => dropNode(prev, id)) })
  const renderNodes = (list: WikiNode[]) => list.map((n) => (
    <TreeItem key={n.id} id={n.id} icon={n.children ? Folder : FileText} label={n.label} inlineActions={[remove(n.id)]}>
      {n.children ? renderNodes(n.children) : undefined}
    </TreeItem>
  ))
  return (
    // 前後兩顆 sr-only 鈕絕對定位、不佔版位 → 版面上只有樹框一個子節點,不設 gap(原本的 8px 不作用)
    <div className="flex flex-col">
      <button type="button" className="sr-only">樹狀清單之前</button>
      <TreeFrame><TreeView aria-label="知識庫" defaultExpandedIds={['handbook']}>{renderNodes(nodes)}</TreeView></TreeFrame>
      <button type="button" className="sr-only">樹狀清單之後</button>
      <TreeFrame>
        <TreeView aria-label="客服指引">
          {guides.map((n) => (
            <TreeItem key={n.id} id={n.id} icon={FileText} label={n.label} inlineActionsSlot={
              <DropdownMenu>
                <DropdownMenuTrigger asChild><ItemInlineActionButton icon={MoreVertical} aria-label="更多操作" /></DropdownMenuTrigger>
                <DropdownMenuContent align="end"><DropdownMenuItem startIcon={Trash2} className="text-error" onSelect={() => setGuides((prev) => dropNode(prev, n.id))}>刪除</DropdownMenuItem></DropdownMenuContent>
              </DropdownMenu>
            } />
          ))}
        </TreeView>
      </TreeFrame>
      {/* 同事在別處刪(資料推進來):一次少掉好幾列,焦點一直在樹上 */}
      <button type="button" className="sr-only" onClick={() => setTeam((prev) => dropNode(prev, 'launch'))}>同事刪掉上線專案</button>
      <button type="button" className="sr-only" onClick={() => setTeam((prev) => dropNode(dropNode(prev, 'minutes'), 'checklist'))}>同事刪掉會議紀錄與上線檢查表</button>
      <TreeFrame><TreeView aria-label="專案文件" defaultExpandedIds={['launch']}>
        {team.map((n) => <TreeItem key={n.id} id={n.id} icon={n.children ? Folder : FileText} label={n.label}>{n.children?.map((c) => <TreeItem key={c.id} id={c.id} icon={FileText} label={c.label} />)}</TreeItem>)}
      </TreeView></TreeFrame>
    </div>
  )
}

// 只服務 play 與閘的量測(稽核 H18;story-rules.md「Technical probe visibility」:只給自動化看的 story 標 test-only)
export const DeleteHandoff: Story = {
  name: '刪除後焦點接力',
  tags: ['test-only'],
  parameters: {
    // @example-basis: packages/design-system/ds-canonical/rules/story-rules.md「示範時的焦點」段:「滑鼠移過 / 鍵盤聚焦、焦點鎖、焦點接力、play 裡明寫 `.focus()` 或 `userEvent.keyboard`」
    demoFocus: 'keep',
    docs: {
      description: {
        story:
          '列上的「刪除」把節點從資料裡拿掉時,鍵盤焦點不會掉到頁面外:接力到畫面順序的下一個可見列(可能是下一個頂層節點);' +
          '已是最後一列 → 上一個可見列(可能就是父節點);刪到一個不剩 → 樹本身。這則的 play 用鍵盤實際刪五次驗證(同層下一列 / 下一個頂層節點 / 上一列 / 父節點 / 樹本身),再從列上的 ⋯ 選單刪兩次,最後是一次少掉好幾列(整個父節點不見、這一列與下一列同時不見)。',
      },
    },
  },
  render: () => <DeleteHandoffTree />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const before = canvas.getByRole('button', { name: '樹狀清單之前' })
    const row = (id: string) => {
      const el = canvasElement.querySelector<HTMLElement>(`[data-tree-row="${id}"]`)
      if (!el) throw new Error(`找不到列 ${id}`)
      return el
    }
    // Tab 進樹落在第一列(員工手冊),↓↓ 到「報帳流程」,→ 進它的「刪除」,Enter 刪掉 → 焦點接力到下一列「請假規定」
    before.focus()
    await userEvent.tab()
    await expect(row('handbook')).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}{ArrowDown}')
    await expect(row('expense')).toHaveFocus()
    await userEvent.keyboard('{ArrowRight}')
    await expect(row('expense').querySelector('[data-tree-actions] button')).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(canvasElement.querySelector('[data-tree-row="expense"]')).toBeNull())
    await waitFor(() => expect(row('leave')).toHaveFocus())
    // 刪掉「請假規定」(員工手冊的最後一個子節點):畫面順序的下一個可見列是下一個頂層節點「封存」
    await userEvent.keyboard('{ArrowRight}{Enter}')
    await waitFor(() => expect(canvasElement.querySelector('[data-tree-row="leave"]')).toBeNull())
    await waitFor(() => expect(row('archive')).toHaveFocus())
    // 刪掉「封存」(整棵樹最後一列):沒有下一列 → 上一個可見列「到職第一週」
    await userEvent.keyboard('{ArrowRight}{Enter}')
    await waitFor(() => expect(canvasElement.querySelector('[data-tree-row="archive"]')).toBeNull())
    await waitFor(() => expect(row('onboarding')).toHaveFocus())
    // 再刪「到職第一週」(唯一剩下的子節點):上一列就是父節點「員工手冊」;整棵樹的 Tab 停靠點跟著落在它
    await userEvent.keyboard('{ArrowRight}{Enter}')
    await waitFor(() => expect(canvasElement.querySelector('[data-tree-row="onboarding"]')).toBeNull())
    await waitFor(() => expect(row('handbook')).toHaveFocus())
    await expect(row('handbook')).toHaveAttribute('tabindex', '0')
    // 刪掉最後一個節點「員工手冊」:沒有列可以接 → 樹本身(沒接住就是 body,下一次 Tab 要從整頁開頭重來)
    const tree = canvas.getByRole('treegrid', { name: '知識庫' })
    await userEvent.keyboard('{ArrowRight}{Enter}')
    await waitFor(() => expect(tree.querySelector('[data-tree-row]')).toBeNull())
    await waitFor(() => expect(tree).toHaveFocus())
    // 樹只在這一刻接得住焦點:往前 Tab 到樹後面,樹不留在 Tab 路上
    await userEvent.tab()
    await expect(canvas.getByRole('button', { name: '樹狀清單之後' })).toHaveFocus()
    await expect(tree).not.toHaveAttribute('tabindex')
    // 從列上的 ⋯ 選單刪除:同一條順序(下一列 → 樹本身)
    const deleteFromMenu = async () => {
      await userEvent.keyboard('{ArrowRight}{Enter}')
      const item = await within(canvasElement.ownerDocument.body).findByRole('menuitem', { name: '刪除' })
      await waitFor(() => expect(item).toHaveFocus())
      await userEvent.keyboard('{Enter}')
    }
    await userEvent.tab()
    await expect(row('refund')).toHaveFocus()
    await deleteFromMenu()
    await waitFor(() => expect(row('shipping')).toHaveFocus())
    await deleteFromMenu()
    await waitFor(() => expect(canvas.getByRole('treegrid', { name: '客服指引' })).toHaveFocus())
    // 一次少掉好幾列:落點也要是還在的那一列(直接觸發資料改變,不點按鈕 —— 焦點留在樹上)
    row('interview').focus()
    canvas.getByRole('button', { name: '同事刪掉上線專案' }).click() // 焦點在子節點、整個父節點不見:旁邊的「時程表」也一起走了
    await waitFor(() => expect(canvasElement.querySelector('[data-tree-row="launch"]')).toBeNull())
    await waitFor(() => expect(row('minutes')).toHaveFocus())
    canvas.getByRole('button', { name: '同事刪掉會議紀錄與上線檢查表' }).click() // 焦點這一列與下一列同時不見
    await waitFor(() => expect(canvasElement.querySelector('[data-tree-row="checklist"]')).toBeNull())
    await waitFor(() => expect(row('review')).toHaveFocus())
  },
}

// ── Drag and Drop (functional — items actually move) ────────────────────

interface DemoNode { id: string; label: string; icon: LucideIcon; children?: DemoNode[] }

function removeNode(nodes: DemoNode[], id: string): [DemoNode[], DemoNode | null] {
  let removed: DemoNode | null = null
  const result = nodes.filter(n => {
    if (n.id === id) { removed = n; return false }
    return true
  }).map(n => {
    if (!n.children) return n
    const [newChildren, found] = removeNode(n.children, id)
    if (found) removed = found
    return { ...n, children: newChildren }
  })
  return [result, removed]
}

function insertNode(nodes: DemoNode[], targetId: string, node: DemoNode, position: 'before' | 'after' | 'inside'): DemoNode[] {
  if (position === 'inside') {
    return nodes.map(n => {
      if (n.id === targetId) return { ...n, children: [...(n.children ?? []), node] }
      if (!n.children) return n
      return { ...n, children: insertNode(n.children, targetId, node, position) }
    })
  }
  const result: DemoNode[] = []
  for (const n of nodes) {
    if (n.id === targetId && position === 'before') result.push(node)
    result.push(n.children ? { ...n, children: insertNode(n.children, targetId, node, position) } : n)
    if (n.id === targetId && position === 'after') result.push(node)
  }
  return result
}

/** `menuOf`:每一列都用產品自己的選單時,回傳那顆 ⋯;不傳 = 整棵由元件自己補 */
function renderNodes(nodes: DemoNode[], menuOf?: (n: DemoNode) => React.ReactNode) {
  return nodes.map(n => (
    // acceptsChildren:資料夾裡的東西全拖走後還是資料夾,拖得回去
    <TreeItem key={n.id} id={n.id} icon={n.icon} label={n.label} acceptsChildren={n.children != null} inlineActionsSlot={menuOf?.(n)}>
      {n.children && renderNodes(n.children, menuOf)}
    </TreeItem>
  ))
}

const INITIAL_TREE: DemoNode[] = [
  { id: 'pages', label: 'Pages', icon: Folder, children: [
    { id: 'home', label: 'Home', icon: FileText },
    { id: 'about', label: 'About', icon: FileText },
    { id: 'contact', label: 'Contact', icon: FileText },
  ]},
  { id: 'docs', label: 'Docs', icon: Folder, children: [
    { id: 'intro', label: 'Introduction', icon: FileCode },
    { id: 'guide', label: 'Getting Started', icon: FileCode },
  ]},
  { id: 'settings', label: 'Settings', icon: Settings },
]

/* 資料晚到(test-only):列由子元件自己讀資料後才畫出來,那一刻 TreeView 本身不會重畫。
   樹要照樣留一站給 Tab:沒有選中 → 第一個可用列;有選中 → 選中的那一列;原本全部停用、後來開放 → 開放的那一列。 */
const LATE_FOLDERS = [
  { id: 'contracts', label: '採購合約' },
  { id: 'invoices', label: '發票' },
  { id: 'receipts', label: '驗收單' },
]
type LateStage = 'empty' | 'disabled' | 'ready'
/** 列的狀態只活在這個子元件裡;`advance` 交給外面的按鈕 */
function LateRows({ advance }: { advance: React.MutableRefObject<(stage: LateStage) => void> }) {
  const [stage, setStage] = React.useState<LateStage>('empty')
  React.useInsertionEffect(() => { advance.current = setStage }, [advance])
  if (stage === 'empty') return null
  return <>{LATE_FOLDERS.map((f) => <TreeItem key={f.id} id={f.id} icon={Folder} label={f.label} disabled={stage === 'disabled'} />)}</>
}
function LateTree({ label, selected }: { label: string; selected?: string }) {
  const advance = React.useRef<(stage: LateStage) => void>(() => {})
  return (
    <section className="flex flex-col gap-2">
      <div className="flex gap-2">
        <Button variant="tertiary" size="sm" onClick={() => advance.current('disabled')}>{`載入${label}(唯讀)`}</Button>
        <Button variant="tertiary" size="sm" onClick={() => advance.current('ready')}>{`載入${label}`}</Button>
      </div>
      <TreeView aria-label={label} selectionMode="single" defaultSelectedIds={selected ? [selected] : undefined}>
        <LateRows advance={advance} />
      </TreeView>
    </section>
  )
}
/** 一次選中很多列:停靠點要整棵樹重算,一輪只准算一次(每列各算一次時,2000 列全選慢三倍) */
const BATCH_ROWS = Array.from({ length: 40 }, (_, index) => `批次文件 ${index + 1}`)
function SelectAllTree() {
  const [selected, setSelected] = React.useState<Set<string>>(new Set())
  return (
    <section className="flex flex-col gap-2">
      <Button variant="tertiary" size="sm" onClick={() => setSelected((prev) => new Set(applySelectAll([...prev], BATCH_ROWS)))}>全選批次文件</Button>
      <TreeView aria-label="批次文件" selectionMode="multiple" selectedIds={selected} onSelectedChange={setSelected}>
        {BATCH_ROWS.map((name) => <TreeItem key={name} id={name} icon={Folder} label={name} />)}
      </TreeView>
    </section>
  )
}
export const RowsArriveLate: Story = {
  name: '資料晚到 — 鍵盤停靠點',
  tags: ['test-only'],
  render: () => (
    <div className="flex w-[300px] flex-col gap-4">
      <LateTree label="專案文件" />
      <LateTree label="已選的文件" selected="invoices" />
      <SelectAllTree />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const stops = (name: string) =>
      Array.from(canvas.getByRole('treegrid', { name }).querySelectorAll<HTMLElement>('[tabindex="0"]')).map((el) => el.dataset.treeRow)
    await expect(stops('專案文件'), '空的樹沒有東西可以停').toEqual([])

    await userEvent.click(canvas.getByRole('button', { name: '載入專案文件' }))
    await waitFor(() => expect(stops('專案文件'), '資料到了,第一列要能用 Tab 走進去').toEqual(['contracts']))
    await userEvent.tab()
    await expect(canvasElement.ownerDocument.activeElement).toHaveAttribute('data-tree-row', 'contracts')

    await userEvent.click(canvas.getByRole('button', { name: '載入已選的文件(唯讀)' }))
    await canvas.findAllByRole('row', { name: '發票' })
    await expect(stops('已選的文件'), '全部停用時沒有一站').toEqual([])
    await userEvent.click(canvas.getByRole('button', { name: '載入已選的文件' }))
    await waitFor(() => expect(stops('已選的文件'), '開放之後落在選中的那一列').toEqual(['invoices']))
    await userEvent.tab()
    await expect(canvasElement.ownerDocument.activeElement).toHaveAttribute('data-tree-row', 'invoices')

    // 量次數不量毫秒:掃整棵樹 = 對樹根叫一次 querySelectorAll
    const batch = canvas.getByRole('treegrid', { name: '批次文件' })
    const scan = batch.querySelectorAll.bind(batch)
    let scans = 0
    batch.querySelectorAll = ((selector: string) => { scans += 1; return scan(selector) }) as typeof batch.querySelectorAll
    await userEvent.click(canvas.getByRole('button', { name: '全選批次文件' }))
    await waitFor(() => expect(scan('[role="row"][aria-selected="true"]')).toHaveLength(BATCH_ROWS.length))
    await expect(scans, '全選 40 列,掃整棵樹的次數跟列數無關').toBeLessThanOrEqual(3)
    await expect(stops('批次文件')).toEqual([BATCH_ROWS[0]])
  },
}

// 空資料夾:宣告 acceptsChildren 的列,鍵盤「移入」放得進去;沒宣告的葉節點照舊不行(tree-view.spec.md「Drag and Drop」)。指標那條路由 tree-view-move-menu-invariant.mjs 量。
export const EmptyFolderAcceptsItems: Story = {
  name: '空資料夾可以收東西(回歸鎖)',
  tags: ['test-only'],
  render: () => {
    const [moves, setMoves] = React.useState<string[]>([])
    return (
      <div className="w-[280px]" data-testid="moves" data-moves={moves.join(',')}>
        <TreeView aria-label="專案文件" draggable onDragEnd={(e) => setMoves((prev) => [...prev, `${e.sourceId}>${e.position}>${e.targetId}`])}>
          <TreeItem id="contracts" icon={Folder} label="合約" acceptsChildren />
          <TreeItem id="quote" icon={FileText} label="報價單" />
          <TreeItem id="memo" icon={FileText} label="備忘錄" />
        </TreeView>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const moves = () => within(canvasElement).getByTestId('moves').dataset.moves
    const press = async (id: string) => {
      canvasElement.querySelector<HTMLElement>(`[data-tree-row="${id}"]`)!.focus()
      await userEvent.keyboard('{Control>}{Shift>}{ArrowRight}{/Shift}{/Control}')
    }
    await press('memo')
    await expect(moves(), '葉節點不收').toBe('')
    await press('quote')
    await expect(moves(), '空資料夾收得進去').toBe('quote>inside>contracts')
    // 指標:停在空資料夾那一列中間放開
    const row = (id: string) => canvasElement.querySelector<HTMLElement>(`[data-tree-row="${id}"]`)!.getBoundingClientRect()
    const from = row('memo'), to = row('contracts')
    const at = (r: DOMRect) => ({ clientX: r.left + 80, clientY: r.top + r.height / 2 })
    const source = canvasElement.querySelector<HTMLElement>('[data-tree-row="memo"]')!
    const fire = (target: EventTarget, type: string, point: { clientX: number; clientY: number }) =>
      target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, isPrimary: true, button: 0, buttons: 1, pointerId: 1, ...point }))
    fire(source, 'pointerdown', at(from))
    for (const step of [0.3, 0.6, 1, 1]) {
      fire(document, 'pointermove', { clientX: at(from).clientX, clientY: at(from).clientY + (at(to).clientY - at(from).clientY) * step })
      await new Promise((resolve) => setTimeout(resolve, 60))
    }
    fire(document, 'pointerup', at(to))
    await waitFor(() => expect(moves(), '拖到空資料夾中間 = 放進去').toBe('quote>inside>contracts,memo>inside>contracts'))
  },
}

// 同一棵樹的列選單只有一種(tree-view.spec.md「點得到的替代路徑」Uniform):一打開整棵由元件補 ⋯,切換後整棵改用產品自己的選單。
export const DragAndDrop: StoryObj<{ rowMenu: 'built-in' | 'own' }> = {
  name: '拖曳重排',
  args: { rowMenu: 'built-in' },
  argTypes: { rowMenu: { name: '列選單', control: { type: 'inline-radio', labels: { 'built-in': '元件補的', own: '產品自己的' } }, options: ['built-in', 'own'] } },
  parameters: { controls: { include: ['列選單'] } },
  render: function DragAndDropStory({ rowMenu }) {
    const [tree, setTree] = React.useState(INITIAL_TREE)
    const copies = React.useRef(0)
    const duplicate = (n: DemoNode) => {
      copies.current += 1
      const copy = { ...n, id: `${n.id}-copy-${copies.current}`, label: `${n.label}(副本)` }
      setTree((prev) => insertNode(prev, n.id, copy, 'after'))
    }
    return (
      <>
        <Toaster />
        {/* 操作說明放在樹的上方,用內文(ExampleSection 的 description)。
            2026-10-27 前旁邊還有「重設」鈕與「移動紀錄」欄(稽核 H20):拖曳的結果就是樹的順序變了,不需要讀數;鍵盤重排的播報由元件的 live region 負責 */}
        <ExampleSection description="拖到另一列的上方或下方可換順序，拖到資料夾中間可移入。不想拖曳時，從列尾的「更多操作」搬移，或按住 Cmd/Ctrl + Shift，用上下鍵排序、左右鍵改層級。灰色的搬移項，滑過或用方向鍵移到就能看原因。列本來就有自己的選單時，搬移項放在同一個選單的第二組。">
          {/* @layout-space-magic-ok: 有框容器裡的樹列集合:外框只給上下 8px,左右 0 讓滑過 / 選中底色貼齊框邊 = tree-view.spec.md「使用脈絡(Context)與水平 Padding」的「垂直 padding 的歸屬」(story wrapper 自己加 `py-2`;已發布版規格同一句) */}
          <div className="w-[280px] border border-divider rounded-md bg-surface overflow-hidden py-2">
            <TreeView
              aria-label="拖曳排序"
              draggable
              defaultExpandedIds={['pages', 'docs']}
              onDragEnd={(e) => {
                setTree(prev => {
                  const [without, node] = removeNode(prev, e.sourceId)
                  if (!node) return prev
                  return insertNode(without, e.targetId, node, e.position)
                })
              }}
            >
              {/* 產品自己的選單 = 產品的項目 + TreeItemMoveItems(tree-view.spec.md「點得到的替代路徑」);不傳就由元件補 ⋯ */}
              {renderNodes(tree, rowMenu === 'own' ? (n) => <WikiPageMenu page={n} onDuplicate={() => duplicate(n)} /> : undefined)}
            </TreeView>
          </div>
        </ExampleSection>
      </>
    )
  },
}

// ── 列選單裡的搬移(有自己 ⋯ 的列;2026-12-04 user 定案乙,tree-view.spec.md「點得到的替代路徑」)────────────
// 團隊知識庫的頁面樹:每一頁的 ⋯ 是產品自己的選單(複製連結 / 建立副本),搬移項用 TreeItemMoveItems 放在同一個選單的第二組。
// 沒有自己動作的列不用這樣做 —— 元件自動補 ⋯(見「拖曳重排」)。
type WikiPage = { id: string; label: string; children?: WikiPage[] }
const WIKI_SEED: WikiPage[] = [
  { id: 'onboarding', label: '新人到職', children: [
    { id: 'first-week', label: '第一週要做的事' },
    { id: 'accounts', label: '帳號與權限申請' },
  ] },
  { id: 'engineering', label: '工程規範', children: [
    { id: 'code-review', label: 'Code review 流程' },
    { id: 'release', label: '發版檢查清單' },
  ] },
  { id: 'meeting-notes', label: '週會紀錄' },
]
const takePage = (pages: WikiPage[], id: string): [WikiPage[], WikiPage | null] => {
  let taken: WikiPage | null = null
  const rest = pages.filter((p) => (p.id === id ? ((taken = p), false) : true)).map((p) => {
    if (!p.children) return p
    const [children, found] = takePage(p.children, id)
    if (found) taken = found
    return { ...p, children }
  })
  return [rest, taken]
}
const placePage = (pages: WikiPage[], targetId: string, page: WikiPage, position: 'before' | 'after' | 'inside'): WikiPage[] =>
  pages.flatMap((p) => {
    const self = p.id === targetId && position === 'inside'
      ? { ...p, children: [...(p.children ?? []), page] }
      : p.children ? { ...p, children: placePage(p.children, targetId, page, position) } : p
    if (p.id !== targetId || position === 'inside') return [self]
    return position === 'before' ? [page, self] : [self, page]
  })

function WikiPageMenu({ page, onDuplicate, defaultOpen }: { page: WikiPage; onDuplicate: () => void; defaultOpen?: boolean }) {
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`https://wiki.example.com/pages/${page.id}`)
      toast({ variant: 'neutral', title: '連結已複製' })
    } catch {
      toast({ variant: 'error', title: '無法存取剪貼簿,請改用瀏覽器網址列複製' })
    }
  }
  return (
    <DropdownMenu defaultOpen={defaultOpen}>
      {/* TooltipTrigger 放最內側(同「列上的動作」;lib/toggle-under-tooltip.tsx 檔頭) */}
      <Tooltip>
        <DropdownMenuTrigger asChild>
          <TooltipTrigger asChild>
            <ItemInlineActionButton icon={MoreVertical} aria-label="更多操作" />
          </TooltipTrigger>
        </DropdownMenuTrigger>
        <TooltipContent>更多操作</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end">
        <DropdownMenuItem startIcon={Link2} onClick={copyLink}>複製連結</DropdownMenuItem>
        <DropdownMenuItem startIcon={Copy} onClick={onDuplicate}>建立副本</DropdownMenuItem>
        <DropdownMenuSeparator />
        <TreeItemMoveItems />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** `openMenuOf`:哪一頁的 ⋯ 一開始就打開(只給 test-only 的選單打開快照用) */
const WikiMoveTree = ({ openMenuOf }: { openMenuOf?: string }) => {
  const [pages, setPages] = React.useState(WIKI_SEED)
  const counter = React.useRef(0)
  const duplicate = (page: WikiPage) => {
    counter.current += 1
    const copy = { id: `${page.id}-copy-${counter.current}`, label: `${page.label}(副本)` }
    setPages((prev) => placePage(prev, page.id, copy, 'after'))
  }
  const render = (list: WikiPage[]): React.ReactNode => list.map((p) => (
    <TreeItem key={p.id} id={p.id} icon={p.children ? Folder : FileText} label={p.label} acceptsChildren={p.children != null}
      inlineActionsSlot={<WikiPageMenu page={p} onDuplicate={() => duplicate(p)} defaultOpen={p.id === openMenuOf} />}>
      {p.children ? render(p.children) : undefined}
    </TreeItem>
  ))
  return (
    <>
      <Toaster />
      {/* @layout-space-magic-ok: 有框容器裡的樹列集合:外框只給上下 8px,左右 0 讓滑過 / 選中底色貼齊框邊 = tree-view.spec.md「使用脈絡(Context)與水平 Padding」的「垂直 padding 的歸屬」(story wrapper 自己加 `py-2`;已發布版規格同一句) */}
      <div className="w-[320px] border border-divider rounded-md bg-surface overflow-hidden py-2">
        <TreeView
          aria-label="團隊知識庫"
          draggable
          defaultExpandedIds={['onboarding', 'engineering']}
          onDragEnd={(e) => setPages((prev) => {
            const [rest, page] = takePage(prev, e.sourceId)
            return page ? placePage(rest, e.targetId, page, e.position) : prev
          })}
        >
          {render(pages)}
        </TreeView>
      </div>
    </>
  )
}

// 只給量測閘用(test-only):scripts/gates/browser/tree-view-move-menu-invariant.mjs(搬移項在同一個選單的第二組)與 hover-reveal-uniform-actions-invariant.mjs(每列滑過出現的動作一樣)。
// 給讀者看的在「拖曳重排」:同樣的搬移項、停用原因;「列選單」切到「產品自己的」,每一列的搬移項就放進產品自己的選單。
export const MoveFromRowMenu: Story = {
  name: '列選單裡的搬移',
  tags: ['test-only'],
  render: () => <WikiMoveTree />,
}

// 選單打開快照(M15:浮層要截得到):第一頁「第一週要做的事」的 ⋯ 一打開就是開的 ——「上移」與「移入上一個資料夾」停用帶原因、
// 「下移」「移出到上一層」可用。只服務截圖與 scripts/gates/browser/tree-view-move-menu-invariant.mjs 的量測,不是給讀者看的範例(story-rules「Technical probe visibility」)。
export const MoveFromRowMenuOpen: Story = {
  name: '列選單裡的搬移 — 選單打開',
  tags: ['test-only'],
  render: () => <WikiMoveTree openMenuOf="first-week" />,
}

// @story-history: AllSizes retired per F migration(2026-05-15)— anatomy.stories.tsx SizeMatrix auto-compile owns size showcase。
// @story-history: IndentAlignment retired per Dim 24 dedup(2026-07-17)— 同一個縮排幾何(indentStep=chevronSize+gap-2)在三層各畫一次。現在的家(2026-12-23 再收一次):每層縮排的數字在 anatomy.stories.tsx SizeMatrix「尺寸對照表」,圖示「全放或全不放」在 principles.stories.tsx UsageGuidance「使用指引」;展示層不重複教縮排(同 AllSizes / States 退役先例)。
