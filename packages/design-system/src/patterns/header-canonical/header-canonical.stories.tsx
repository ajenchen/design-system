// @anatomy-exempt: Header Anatomy pattern story — 涵蓋 2 家族:B chrome(ChromeHeader,single-row / tabsSlot)+ A overlay(SurfaceHeader)。
// （leadingRail slot 因專搭 sidebar,canonical demo 在 AppShell primary-header,不在此孤立展示。）
// 內部 title 用 flex 排列是 header content 結構,非 list row,不走 item-anatomy MenuItem。
//
// 公開 Pattern anatomy 參照(對標 patterns/element-anatomy/item-anatomy.stories.tsx)。
// 目的:做 header 相關元件時,人 / AI 看這支 story + header-canonical.spec.md 就知道 header 該怎麼結構,
// 並直接消費 <ChromeHeader> primitive(或在 AppShell header slot 傳它)滿足需求。
//
// 2026-10-28(稽核 M035 / M036 / L130 / M094、範例依據 E1、SH-clip):story 上方的 JSDoc 會被 Storybook 當成 docs 說明顯示,
// 原本寫著「1. Single-row —」這類序號與內部代號 → 開發備忘改成一般註解,docs 說明寫在 parameters.docs.description.story;
// 標題一律包 TruncatedText(截斷時才出 DS Tooltip,同 DialogTitle),拿掉瀏覽器原生 title;標頭上的按鈕都接上本來的行為(F-S2)。
import * as React from 'react'
import type { Meta } from '@storybook/react-vite'
import type { ReactNode } from 'react'
import {
  FileText,
  ZoomIn,
  Download,
  X,
} from 'lucide-react'
import { ChromeHeader } from '@/design-system/patterns/header-canonical/chrome-header'
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter } from '@/design-system/components/Dialog/dialog'
import { Field, FieldLabel, FieldError, FieldGroup, useFormValidation } from '@/design-system/components/Field/field'
import { Input } from '@/design-system/components/Input/input'
import { Select } from '@/design-system/components/Select/select'
import { TruncatedText } from '@/design-system/patterns/element-anatomy/truncated-text'
import { Button } from '@/design-system/components/Button/button'
import { ButtonDivider, ButtonGroup } from '@/design-system/components/Button/button-group'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '@/design-system/components/Tabs/tabs'
import { TutorialPage, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'
import { TITLE_ROW_TITLE_GAP, TITLE_ROW_TITLE_MIN } from '@/design-system/stories-helpers/scene/title-row'
import { cn } from '@/lib/utils'
import { DiscardChangesDialog } from '@/design-system/stories-helpers/scene/discard-changes-dialog'

const meta: Meta = {
  title: 'Design System/Patterns/Header Anatomy',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: { description: { component: '依內容選單列或雙列標頭，單列的樣子看 [Action Bar 的標題列](?path=/story/design-system-patterns-action-bar--dividers)。第二列只放分頁，這一頁在做什麼寫在內容最上方。分頁多到一列放不下時，用選單還是捲動看 [Tabs 的對照](?path=/story/design-system-components-tabs-展示--overflow-menu)。' } },
  },
}
export default meta

/* ═══════════════════════════════════════════════════════════════════════════
   Header Anatomy — 跨元件 chrome header 的結構契約(header-canonical.spec.md SSOT)

   ChromeHeader 封裝的共同契約(所有型共享):
   • 高度 = var(--chrome-header-height)(md 48 / lg 56),items-center 垂直置中
   • 左右 padding = var(--layout-space-loose)(md 16 / lg 24),所有 slot 統一靠齊
   • border-b border-divider(有 tabs 時自動移除,改由 TabsList 畫線)
   • dismiss(close X)永遠 <Button iconOnly dismiss size="sm">,不論 density

   consumer:Sidebar header / FileViewer Toolbar+InfoPanel / AppShell header slot / 未來 Drawer
   ═══════════════════════════════════════════════════════════════════════════ */

// 總覽的教學框:規則的內容是一則 header 示範(示範塊 → 該則寫 paragraph={false}:標題區 → 示範 = loose,A4)
const TutorialRule = createTutorialRule()
// 規則的內容只有一顆觸發鈕:按鈕維持自然寬度
const TriggerRule = createTutorialRule({ examples: true, naturalWidth: true })

// 容器:把 header 放進一個有邊界的面板裡看(模擬實際 chrome 嵌在 surface 上)。
// 不裁切(原本 overflow-hidden):面板裡沒有任何會畫出圓角外的底色(ChromeHeader 巢狀時透明、分頁列只畫底線),
// 裁切只會把貼著面板邊的鍵盤焦點框(分頁捲動鈕、分頁內容)切掉一邊 —— focus-canonical.md「框怎麼畫」:預設往外、
// 障礙不正當就拿掉障礙(SH-clip)
function Panel({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-md border border-divider bg-surface">
      {children}
    </div>
  )
}

/**
 * 標頭的 × 是固定構件,按了就要真的關(F-S2「畫面上看得到的按鈕都要能動」);關掉後原位留一顆「重新開啟」把它叫回來。
 */
function Closable({ children }: { children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = React.useState(true)
  if (!open) return <Button variant="tertiary" size="sm" onClick={() => setOpen(true)}>重新開啟</Button>
  return <>{children(() => setOpen(false))}</>
}

// 檔案預覽的放大檔位 = FileViewer 的定案檔位(file-viewer.tsx 的 ZOOM_PRESETS 與 nextZoomIn;那兩個沒有對外出口,這裡照抄同一組數字,
// 不另訂一套;抽成共用交整合)。放大一次 = 跳到下一檔,到最後一檔(400%)時放大鈕停用。
const ZOOM_PRESETS = [10, 25, 50, 75, 100, 125, 150, 200, 400]
const ZOOM_MAX = ZOOM_PRESETS[ZOOM_PRESETS.length - 1]
const nextZoomIn = (current: number) => ZOOM_PRESETS.find((p) => p > current) ?? ZOOM_MAX

// 最常見:標題 + 動作列(對標 FileViewer Toolbar / Sidebar header)
function SingleRowDemo() {
  const [zoom, setZoom] = React.useState(100)
  return (
    <>
      <Closable>
        {(close) => (
          <Panel>
            <ChromeHeader>
              {/* 圖示 ↔ 檔名 = 同一個行內標記的間距(span 行內群:utility-registry canonical_micro_geometry 認得;ChromeHeader 自身 children 也是 gap 8px)。
                  標題群是這一列唯一可壓縮的項目:flex-1 + 明確下限、沒有上限,截斷才出全文;與右側動作 = loose(補外距)——
                  規則只住 action-bar.spec.md 七「搜尋框 / 標題」,值住 stories-helpers/scene/title-row.ts */}
              <span className={cn('flex flex-1 items-center gap-2', TITLE_ROW_TITLE_MIN, TITLE_ROW_TITLE_GAP)}>
                <FileText size={16} className="shrink-0 text-foreground" aria-hidden />
                <TruncatedText display="block" className="text-body-lg text-foreground">2026 Q1 財務報告.pdf</TruncatedText>
              </span>
              {/* 右側按鈕 = children + flex(title flex-1 推開);排列遵循 action-bar:
                  動作群(放大/下載)── 群組分隔線 ── dismiss(關閉),buttons 全 size="sm"(chrome header canonical)。
                  分隔線唯一實作 = ButtonDivider,而且要住在自動高度的 ButtonGroup 裡(action-bar.spec.md「分隔線幾何」:
                  直接放在固定高度的 chrome header 會退化成容器高;禁用 Separator 畫 action region 群組線)。
                  動作群不靠被擠(shrink-0);放大 / 下載是只有圖示的工具,不收進「…」(action-bar.spec.md 末端溢出第 2 條) */}
              <ButtonGroup className="shrink-0">
                <Button
                  iconOnly
                  variant="text"
                  size="sm"
                  startIcon={ZoomIn}
                  aria-label="放大"
                  disabled={zoom >= ZOOM_MAX}
                  onClick={() => setZoom(nextZoomIn)}
                />
                <Button
                  iconOnly
                  variant="text"
                  size="sm"
                  startIcon={Download}
                  aria-label="下載"
                  onClick={() => toast({ title: '已開始下載', description: '2026 Q1 財務報告.pdf' })}
                />
                <ButtonDivider />
                <Button iconOnly dismiss size="sm" startIcon={X} aria-label="關閉" onClick={close} />
              </ButtonGroup>
            </ChromeHeader>
            {/* chrome header 下方內容區:水平 loose(規則 6)、header → 第一個元素 tight(規則 2);放大 = 這一塊預覽跟著縮放 */}
            {/* @layout-space-magic-ok: meta 行 ↔ 內文 8px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
            <div className="flex flex-col gap-2 px-[var(--layout-space-loose)] py-[var(--layout-space-tight)] text-body text-fg-secondary" style={{ zoom: zoom / 100 }}>
              <p className="text-caption text-fg-muted">陳雅婷 更新於 2026/04/18 · 12 頁 · 2.4 MB</p>
              <p>本季合併營收 NT$4.82 億,較上季成長 8.2%;毛利率維持 41%。附錄含各區域損益與現金流量表。</p>
            </div>
          </Panel>
        )}
      </Closable>
      {/* 下載的回饋 Toast:每個獨立 story root 掛一個(toast.spec.md) */}
      <Toaster />
    </>
  )
}

// header 含分頁列(對標 FileViewer InfoPanel / 設定頁 header):傳 tabsSlot 自動進兩列結構 —— 第一列標題、第二列分頁列全寬畫線
const WithTabsDemo = () => (
  <Closable>
    {(close) => (
      <Panel>
        <Tabs defaultValue="overview">
          <ChromeHeader
            tabsSlot={
              <TabsList>
                <TabsTrigger value="overview">概覽</TabsTrigger>
                <TabsTrigger value="activity">活動</TabsTrigger>
                <TabsTrigger value="files">檔案</TabsTrigger>
              </TabsList>
            }
          >
            {/* 標題列(標題 + 關閉):同 SingleRow —— 標題 flex-1 + 下限、與關閉鈕 = loose,關閉鈕 shrink-0(action-bar.spec.md 七「搜尋框 / 標題」) */}
            <h2 className={cn('flex-1 text-body-lg font-medium text-foreground', TITLE_ROW_TITLE_MIN, TITLE_ROW_TITLE_GAP)}>
              <TruncatedText display="block">Acme 品牌改版專案</TruncatedText>
            </h2>
            <Button iconOnly dismiss size="sm" startIcon={X} aria-label="關閉" onClick={close} className="shrink-0" />
          </ChromeHeader>
          {/* TabsContent 內建 mt-tight 已擁有 header → content(tabs.spec.md「TabsContent 與 TabsList 間距」);內層只補水平 loose + 底部與頂部同值 tight(有框面板不擋頁面、高度貼內容 → 上下對稱,layoutSpace.spec.md 規則 4 第 4 列) */}
          <TabsContent value="overview">
            {/* @layout-space-magic-ok: 概覽兩行(專案 meta ↔ 說明)4px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
            <div className="flex flex-col gap-1 px-[var(--layout-space-loose)] pb-[var(--layout-space-tight)] text-body text-fg-secondary">
              <p>林思妤負責 · 2026 年 3 至 6 月 · 設計中</p>
              <p>新版標誌、配色與元件庫預計第二季上線。</p>
            </div>
          </TabsContent>
          <TabsContent value="activity">
            {/* 活動紀錄 = 一串同質清單列(ul / li:utility-registry canonical_micro_geometry 認得的清單群,列距 4px 不需放行章) */}
            <ul className="flex flex-col gap-1 px-[var(--layout-space-loose)] pb-[var(--layout-space-tight)] text-body text-fg-secondary">
              <li>陳柏宇 上傳了「新版 logo 提案 v3」· 2 小時前</li>
              <li>林思妤 將狀態改為「設計中」· 昨天</li>
              <li>Aisha Khan 建議調成暖色系 · 3 天前</li>
            </ul>
          </TabsContent>
          <TabsContent value="files">
            {/* 檔案列 = 一串同質清單列(ul / li,同上) */}
            <ul className="flex flex-col gap-1 px-[var(--layout-space-loose)] pb-[var(--layout-space-tight)] text-body text-fg-secondary">
              <li>品牌識別規範_v3.pdf · 8.1 MB</li>
              <li>logo 原始檔.ai · 24 MB</li>
              <li>配色對照表.xlsx · 320 KB</li>
            </ul>
          </TabsContent>
        </Tabs>
      </Panel>
    )}
  </Closable>
)

const VISIBILITY_OPTIONS = [
  { value: 'team', label: '團隊成員' },
  { value: 'company', label: '全公司' },
  { value: 'invited', label: '受邀的人' },
]

// 編輯專案:標題帶專案名稱,名稱長過對話框 → 看得到單行截斷與「滑過看全文」。寫法同 Dialog 展示「表單」(footer 送出、成功後 Toast 再關、打開時 reset);
// 更新既有資料 → intent 'update',沒改時「儲存」停用(form-validation.spec.md「Submit Button 狀態」)。每一欄都是單行 → height="hug"
function EditProjectDialog() {
  const [open, setOpen] = React.useState(false)
  const [discardOpen, setDiscardOpen] = React.useState(false)
  const [savedName, setSavedName] = React.useState('Acme 品牌改版專案：官網、行銷素材與元件庫第二季同步上線')
  const form = useFormValidation({
    intent: 'update',
    initialValues: { name: savedName, visibility: 'team' },
    validate: { name: (v) => (String(v).trim() ? undefined : '專案名稱必填') },
    onSubmit: ({ name }) => {
      setSavedName(name.trim())
      toast({ variant: 'success', title: '專案已更新' })
      setOpen(false)
    },
  })
  const handleOpenChange = (next: boolean) => {
    if (next) form.reset()
    else if (form.isDirty) return setDiscardOpen(true) // 還沒存就關 → 先問(dialog.spec.md「還沒存就關」)
    setOpen(next)
  }
  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="tertiary">編輯專案</Button>
      </DialogTrigger>
      <DialogContent height="hug">
        <DialogHeader>
          <DialogTitle>{`編輯 ${savedName}`}</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <FieldGroup>
            <Field required invalid={!!form.errors.name}>
              <FieldLabel>專案名稱</FieldLabel>
              <Input {...form.getInputProps('name')} />
              <FieldError>{form.errors.name}</FieldError>
            </Field>
            <Field>
              <FieldLabel>可見範圍</FieldLabel>
              <Select options={VISIBILITY_OPTIONS} {...form.getInputProps('visibility')} />
            </Field>
          </FieldGroup>
        </DialogBody>
        <DialogFooter>
          <Button variant="tertiary" onClick={() => setOpen(false)}>取消</Button>
          <Button variant="primary" disabled={form.submitDisabled} loading={form.isSubmitting} onClick={() => void form.handleSubmit()}>儲存</Button>
        </DialogFooter>
        <DiscardChangesDialog open={discardOpen} onOpenChange={setDiscardOpen} onConfirm={() => setOpen(false)}>
          「{savedName}」的修改還沒儲存,關閉會遺失這些修改。
        </DiscardChangesDialog>
      </DialogContent>
    </Dialog>
  )
}

// 檔案的第一則不能是測試專用:文件頁沿用第一則的標籤,會整頁從側欄消失 → 總覽排最前面
// 總覽:頁首帶分頁、浮層標題列,與 leadingRail 槽位該去哪裡看。leadingRail 專為「跟 sidebar 收合 icon 對齊」而生(寬 = sidebar 收合寬),
// 只在有 sidebar 時有意義 → 示範在 AppShell 主標頭佈局(leadingRail = <SidebarTrigger />),不在此孤立展示
// (2026-06-08 per user:孤立 demo 會誤導成通用 slot,且 icon 易被亂換)。
export const Overview = () => (
  <>
  {/* 教學框 = 共用教學頁元件(2026-10-20 T7 甲 / T8) */}
  <TutorialPage>
    <TutorialRule
      title="標題一列、分頁一列"
      note="第一列保留專案名稱，第二列放分頁。切換分頁時仍能辨認專案。兩列之間不畫線，只有分頁底下一條。"
      paragraph={false}
    >
      <WithTabsDemo />
    </TutorialRule>
    <TriggerRule
      title="浮層標題列"
      note="打開對話框，標題維持單行，放不下時可滑過看全文。右側的關閉按鈕保持可見。"
    >
      <EditProjectDialog />
    </TriggerRule>
    <TutorialRule
      title="側欄收起後仍要對齊"
      note={
        <>
          有側欄時，將開關放入 <code>leadingRail</code>，讓它與收合後的側欄圖示對齊。見{' '}
          <StoryLink kind="Design System/Components/AppShell/展示" name="主標頭佈局 — 全域+本地兩層">AppShell 展示「主標頭佈局」</StoryLink>
          。
        </>
      }
    />
  </TutorialPage>
  {/* 儲存成功的 Toast:每個獨立 story root 掛一個(toast.spec.md) */}
  <Toaster />
  </>
)
Overview.parameters = {
  docs: { description: { story: '頁首帶分頁時怎麼排、浮層標題列的結構，與側欄開關的對齊方式。' } },
}
Overview.storyName = '總覽'

// 測試專用:讀者看「總覽」第一段;這一則留給 header-first-gap 與 header-tabs-slot 兩支閘量帶分頁的標頭,視覺標準圖也用
export const WithTabs = () => <WithTabsDemo />
WithTabs.tags = ['test-only']
WithTabs.storyName = '含分頁列'

/* tabsSlot × overflow(scroll / menu)— header 分頁列在窄容器的溢出模式。
   對標專案管理工具的專案設定頁:細分頁多到單行放不下(概覽/待辦清單/衝刺/看板/報表/版本/元件/權限/通知)。
   Panel 限寬 420px + 9 個分頁強制觸發溢出;W2 契約(triggers 內縮 px-loose 對齊 header
   content row)三種 overflow 模式同享;分頁列底線橫跨整個 header,溢出時畫在淡出遮罩外,右箭頭 / ⌄ 底下也連著
   (header-canonical.spec.md Rule W1 / W2;tabs.spec.md「TabsList 容器寬度」)。
   測試專用:怎麼選、怎麼操作看 Tabs 展示;這兩則留給 header-tabs-slot 與 board-scroll-edge 兩支閘量「放在標頭裡」的樣子。 */
const projectSettingsTabs = [
  { value: 'overview', label: '概覽', content: '張惟安負責客戶關係專案。' },
  { value: 'backlog', label: '待辦清單', content: '共 42 項工作，依優先順序排列。' },
  { value: 'sprints', label: '衝刺', content: '第 18 次衝刺已完成 34 項中的 21 項。' },
  { value: 'board', label: '看板', content: '同時進行的工作上限為 5 項。' },
  { value: 'reports', label: '報表', content: '每週一自動寄送進度摘要。' },
  { value: 'releases', label: '版本', content: 'v2.4.0 預計 5 月 30 日發布。' },
  { value: 'components', label: '元件', content: '前端、資料庫與通知服務各有負責人。' },
  { value: 'permissions', label: '權限', content: '3 位管理員、24 位成員。訪客只能檢視看板。' },
  { value: 'notifications', label: '通知', content: '指派工作時立即通知，每天上午九點寄送摘要。' },
] as const

/** 窄標頭的分頁列(overflow 模式由呼叫端給):標題 + 關閉、九個分頁 */
function ProjectSettingsHeader({ overflow }: { overflow: 'scroll' | 'menu' }) {
  return (
    <div className="w-[420px]">
      <Closable>
        {(close) => (
          <Panel>
            <Tabs defaultValue="overview">
              <ChromeHeader
                tabsSlot={
                  <TabsList overflow={overflow}>
                    {projectSettingsTabs.map((t) => (
                      <TabsTrigger key={t.value} value={t.value}>{t.label}</TabsTrigger>
                    ))}
                  </TabsList>
                }
              >
                {/* 標題列(標題 + 關閉):同「含分頁列」 */}
                <h2 className={cn('flex-1 text-body-lg font-medium text-foreground', TITLE_ROW_TITLE_MIN, TITLE_ROW_TITLE_GAP)}>
                  <TruncatedText display="block">CRM 平台 — 專案設定</TruncatedText>
                </h2>
                <Button iconOnly dismiss size="sm" startIcon={X} aria-label="關閉" onClick={close} className="shrink-0" />
              </ChromeHeader>
              {projectSettingsTabs.map((t) => (
                <TabsContent key={t.value} value={t.value}>
                  <div className="px-[var(--layout-space-loose)] pb-[var(--layout-space-tight)] text-body text-fg-secondary">{t.content}</div>
                </TabsContent>
              ))}
            </Tabs>
          </Panel>
        )}
      </Closable>
    </div>
  )
}

// 測試專用:「標題靠左、操作靠右、關閉前加一條線」由 Action Bar 展示「分隔線」教;這一則留給 header-first-gap 與
// header-tabs-slot 兩支閘量單列標頭,也是 spec 指名的組裝範本。
export const SingleRow = () => <SingleRowDemo />
SingleRow.tags = ['test-only']
SingleRow.parameters = {
  docs: { description: { story: '標題靠左，操作靠右。關閉按鈕前留一條分隔線，降低誤觸機會。' } },
}
SingleRow.storyName = '單列(標題 + 動作列)'

// tabsSlot + overflow="scroll":窄 header 的分頁列單行橫向捲動(fade mask + 左右 arrow)
export const WithTabsOverflowScroll = () => <ProjectSettingsHeader overflow="scroll" />
WithTabsOverflowScroll.tags = ['test-only']
WithTabsOverflowScroll.storyName = '含分頁列 — 溢出水平捲動'
WithTabsOverflowScroll.parameters = {
  docs: { description: { story: '需要依序瀏覽相鄰分頁時，用左右箭頭移動。' } },
}

// tabsSlot + overflow="menu":窄 header 的分頁列 + 右側 ⌄ 導覽選單(show-all navigator)
export const WithTabsOverflowMenu = () => <ProjectSettingsHeader overflow="menu" />
WithTabsOverflowMenu.tags = ['test-only']
WithTabsOverflowMenu.parameters = {
  docs: { description: { story: '知道要找哪一頁時，從右側選單直接切換。' } },
}
WithTabsOverflowMenu.storyName = '含分頁列 — 溢出 ⌄ 導覽選單'
