// @story-baseline: packages/design-system/src/components/Dialog/dialog.stories.tsx#ExtraLargeSettings (超大對話框的內容排法)
// @story-baseline: packages/design-system/src/components/AppShell/app-shell.stories.tsx#PrimarySidebar (AppShell 主側欄佈局)
import type { Meta, StoryObj } from '@storybook/react-vite'
import * as React from 'react'
import { WidthContainer } from './width-container'
import { PANEL_WIDTH, Region } from './_region'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter, DialogClose } from '@/design-system/components/Dialog/dialog'
import { Sheet, SheetTrigger, SheetContent, SheetHeader, SheetTitle, SheetBody, SheetFooter, SheetClose } from '@/design-system/components/Sheet/sheet'
import { Popover, PopoverTrigger, PopoverContent, PopoverHeader, PopoverTitle, PopoverBody, PopoverFooter, PopoverClose } from '@/design-system/components/Popover/popover'
import { Field, FieldLabel, FieldGroup } from '@/design-system/components/Field/field'
import { Input } from '@/design-system/components/Input/input'
import { Select, type SelectOption } from '@/design-system/components/Select/select'
import { Button } from '@/design-system/components/Button/button'

const meta: Meta<typeof WidthContainer> = {
  title: 'Design System/Components/WidthContainer/展示',
  tags: ['autodocs'],
  component: WidthContainer,
  parameters: {
    layout: 'fullscreen',
    docs: { description: { component: '表單或文章在寬螢幕上太長時，用 WidthContainer 限制內容寬度並置中。表格要用滿可用空間時，直接放在原本的容器內。' } },
  },
}
export default meta
type Story = StoryObj<typeof WidthContainer>

// 同一個產品所有表單共用一個最大寬(產品自己的常數;DS 不給預設值、不給檔位 —— width-container.spec.md「版面規則」)
const FORM_MAX_WIDTH = 640
const TIMEZONE_OPTIONS: SelectOption[] = [
  { value: 'Asia/Taipei', label: '(GMT+08:00)台北' },
  { value: 'Asia/Tokyo', label: '(GMT+09:00)東京' },
  { value: 'America/Los_Angeles', label: '(GMT−08:00)洛杉磯' },
  { value: 'Europe/London', label: '(GMT+00:00)倫敦' },
]

// ── 切換區塊寬度 ──────────────────────────────────────────────────────────────
// 同一張表單、同一個上限,只換外面那一塊的寬:哪裡置中、哪裡跟著縮、不包這一層會怎樣,在同一格看完。
// 剛好等於門檻與量到的數字是給檢查看的,住設計規格「寬窄對照」(test-only),這裡不放。
const REGION_PRESETS = [
  { key: 'main', label: '主區', width: '800px', maxWidth: 480 },
  { key: 'panel', label: '右側面板', width: PANEL_WIDTH, maxWidth: 480 },
  { key: 'unlimited', label: '不設上限', width: '800px', maxWidth: null },
]

function RegionWidthDemo() {
  const [preset, setPreset] = React.useState('main')
  const current = REGION_PRESETS.find((p) => p.key === preset) ?? REGION_PRESETS[0]
  return (
    <div className="flex flex-col gap-[var(--layout-space-loose)]">
      <SegmentedControl size="sm" aria-label="區塊寬" value={preset} onValueChange={setPreset}>
        {REGION_PRESETS.map((p) => <SegmentedControlItem key={p.key} value={p.key}>{p.label}</SegmentedControlItem>)}
      </SegmentedControl>
      <Region width={current.width} maxWidth={current.maxWidth} measured={false} />
    </div>
  )
}

export const SwitchRegionWidth: Story = {
  name: '切換區塊寬度',
  parameters: {
    layout: 'padded',
    docs: { description: { story: '虛線框是內容區的邊，表單上限為 480px。主區較寬，多出的空間左右平分。右側面板較窄，表單跟著縮，兩側內距不變。切到「不設上限」，表單會用滿主區兩側內距之間的空間。' } },
  },
  render: () => <RegionWidthDemo />,
}

// ── 浮層 body 裡的最大寬(BL-630;width-container.spec.md「版面規則」最後一條、「狀態疊加」浮層 body 那一欄)───────────────
// 三則都只給閘量(test-only,不進文件頁):讀者照抄的寫法住規格「API」;浮層的寬照內容選、預設填滿,不必包這一層。
// 對話框那一則 = 匯入訂單:後面「對照欄位」那一步是六欄的對照表,大檔 lg 放不下 → 超大檔 xl(dialog.spec.md「寬度檔位」);這一步只有兩個欄位,
// 撐滿 xl 會長到 900 多 px → 包 WidthContainer。量測:header-content-sides-invariant.mjs 版心段(所在區塊 = DialogBody 給兩側 loose 的那一層,
// 中間的 form 沒有內距、跳過)。
export const WideDialogPageOpen: Story = {
  name: '超大對話框裡比較窄的一頁:開啟狀態',
  tags: ['test-only'],
  parameters: { layout: 'centered' },
  render: () => (
    <Dialog defaultOpen>
      <DialogTrigger asChild>
        <Button variant="tertiary">匯入訂單</Button>
      </DialogTrigger>
      <DialogContent width="xl">
        <DialogHeader>
          <DialogTitle>匯入訂單</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <form aria-label="選擇來源">
            <WidthContainer maxWidth={FORM_MAX_WIDTH}>
              <FieldGroup>
                <Field required>
                  <FieldLabel>試算表網址</FieldLabel>
                  <Input placeholder="貼上訂單試算表的分享連結" />
                </Field>
                <Field>
                  <FieldLabel>訂單時間的時區</FieldLabel>
                  <Select options={TIMEZONE_OPTIONS} defaultValue="Asia/Taipei" />
                </Field>
              </FieldGroup>
            </WidthContainer>
          </form>
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="tertiary">取消</Button>
          </DialogClose>
          <Button variant="primary">下一步:對照欄位</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
}

// 側滑面板與彈出面板的 body 也自帶兩側 loose(SheetBody / PopoverBody = SurfaceBody),同一條規則 —— 只給閘量(test-only):
// 兩則的 WidthContainer 都是 body 的直接子層,body 拿掉宣告(--width-container-px)時窄於門檻兩側會變 2 × loose、版心段必紅。
export const SheetBodyOpen: Story = {
  name: '側滑面板主體裡的最大寬:開啟狀態',
  tags: ['test-only'],
  parameters: { layout: 'centered' },
  render: () => (
    <Sheet defaultOpen>
      <SheetTrigger asChild>
        <Button variant="tertiary">帳單資訊</Button>
      </SheetTrigger>
      <SheetContent width={720} className="flex flex-col">
        <SheetHeader>
          <SheetTitle>帳單資訊</SheetTitle>
        </SheetHeader>
        <SheetBody>
          <WidthContainer maxWidth={480}>
            <FieldGroup>
              <Field required>
                <FieldLabel>公司抬頭</FieldLabel>
                <Input defaultValue="艾可美股份有限公司" />
              </Field>
              <Field required>
                <FieldLabel>統一編號</FieldLabel>
                <Input defaultValue="24536806" />
              </Field>
              <Field>
                <FieldLabel>帳單寄送 Email</FieldLabel>
                <Input type="email" defaultValue="finance@acme.com" />
              </Field>
            </FieldGroup>
          </WidthContainer>
        </SheetBody>
        <SheetFooter>
          <SheetClose asChild>
            <Button variant="tertiary">取消</Button>
          </SheetClose>
          <Button variant="primary">儲存</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  ),
}

const ASSIGNEE_OPTIONS: SelectOption[] = [
  { value: 'm1', label: 'Alan Chen' },
  { value: 'm2', label: 'Betty Wu' },
  { value: 'm3', label: 'Charlie Lee' },
]

function QuickIssueForm() {
  const [assignee, setAssignee] = React.useState('m1')
  return (
    <FieldGroup>
      <Field required>
        <FieldLabel>標題</FieldLabel>
        <Input placeholder="例:結帳頁加入 LINE Pay" />
      </Field>
      <Field>
        <FieldLabel>指派給</FieldLabel>
        <Select options={ASSIGNEE_OPTIONS} value={assignee} onChange={setAssignee} />
      </Field>
    </FieldGroup>
  )
}

export const PopoverBodyOpen: Story = {
  name: '彈出面板主體裡的最大寬:開啟狀態',
  tags: ['test-only'],
  parameters: { layout: 'centered' },
  render: () => (
    <Popover defaultOpen>
      <PopoverTrigger asChild>
        <Button variant="tertiary">快速新增議題</Button>
      </PopoverTrigger>
      <PopoverContent width={400}>
        <PopoverHeader>
          <PopoverTitle>快速新增議題</PopoverTitle>
        </PopoverHeader>
        <PopoverBody>
          <WidthContainer maxWidth={320}>
            <QuickIssueForm />
          </WidthContainer>
        </PopoverBody>
        <PopoverFooter>
          <PopoverClose asChild>
            <Button variant="tertiary">取消</Button>
          </PopoverClose>
          <Button variant="primary">新增</Button>
        </PopoverFooter>
      </PopoverContent>
    </Popover>
  ),
}
