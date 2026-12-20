// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
// @overlay-open-skip: 本檔為 usage-guidance(設計原則)story——每個 Rule 卡片以「關閉的 trigger 按鈕」並排比較 Sheet / Dialog / Popover 何時用;全部 defaultOpen 會讓多個 portal 疊在一起、視覺全毀。overlay 開啟狀態的視覺覆蓋由 sheet.stories.tsx 的 test-only「開啟狀態」(defaultOpen)負責(2026-12-11 BL-026 更正:原寫「+ sheet.anatomy.stories.tsx(Inspector defaultOpen)」,該頁早已改成按了才開)。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Trash2 } from 'lucide-react'
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetBody,
  SheetFooter,
  SheetClose,
} from './sheet'
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter,
  DialogClose,
} from '@/design-system/components/Dialog/dialog'
import { StatusFilterPopover } from '@/design-system/stories-helpers/scene/status-filter-popover'
import { Button } from '@/design-system/components/Button/button'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { Input } from '@/design-system/components/Input/input'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { CheckboxGroup } from '@/design-system/components/Checkbox/checkbox-group'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { TutorialPage, UsageSection, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Sheet/設計原則',
  parameters: { layout: 'padded' },
  // 範例裡的「儲存」「建立」「永久刪除」= 完成後跳 Toast 再關閉(同 sheet.stories.tsx 展示層);Toaster 是 app 層 Provider,
  // 放在 story 外層、不當教學頁裡的一塊(同 toast.principles.stories.tsx 的寫法,放進 TutorialPage 會多佔一格塊距)
  decorators: [(Story) => (<><Story /><Toaster /></>)],
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true, layout: 'wrap' })

// ── Stories ───────────────────────────────────────────────────────────────────

// ── WhenToUse — 何時使用 Sheet ──────────────────────

// ── UsageGuidance — 整合何時用 / 何時不用 / vs 近親(Polaris/Material/Ant 共識)
// 合併自舊 WhenToUse / VsDialogRule(2026-04-26 v3 canonical)

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialRule title="在原頁完成一件工作" note="例如從專案清單開啟設定。編輯時仍看得到原頁，關閉面板後才能繼續操作清單。">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="tertiary">編輯專案設定</Button>
            </SheetTrigger>
            <SheetContent side="right" width={512} className="flex flex-col">
              <SheetHeader>
                <SheetTitle>專案設定</SheetTitle>
              </SheetHeader>
              {/* Body 必用 SheetBody(內建 ScrollArea + 浮層 padding SSOT px-loose/pt-tight/pb-bottom);
                  自組 ScrollArea + py-4 = 水平 0 padding 歷史 bug,詳 sheet.tsx SheetBody comment。 */}
              <SheetBody className="flex flex-col gap-[var(--layout-space-loose)]">
                  <Field>
                    <FieldLabel>名稱</FieldLabel>
                    <Input defaultValue="產品路線圖" />
                  </Field>
                  <Field>
                    <FieldLabel>描述</FieldLabel>
                    <Input defaultValue="Q1 / Q2 產品開發重點" />
                  </Field>
                  <Field>
                    <FieldLabel>通知</FieldLabel>
                    <CheckboxGroup>
                      <Checkbox defaultChecked label="新任務" />
                      <Checkbox label="每日摘要" />
                    </CheckboxGroup>
                  </Field>
              </SheetBody>
              <SheetFooter>
                <SheetClose asChild>
                  <Button variant="tertiary">取消</Button>
                </SheetClose>
                <SheetClose asChild>
                  <Button variant="primary" onClick={() => toast({ variant: 'success', title: '專案設定已儲存' })}>儲存</Button>
                </SheetClose>
              </SheetFooter>
            </SheetContent>
          </Sheet>
        </TutorialRule>
      </UsageSection>

      <UsageSection kind="whenNot">
        <p>流程有多個步驟或需要再開一層面板時，改用獨立頁面。只想告知儲存結果時，用 Toast。</p>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialRule title="少量選項用 Popover" note="讓人就近調整篩選條件，保留清單的可用空間。">
          <StatusFilterPopover />
        </TutorialRule>
        <TutorialRule title="刪除前的單次確認用 Dialog" note="讓人看清刪除範圍，再決定是否繼續。">
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="secondary" danger startIcon={Trash2}>永久刪除專案</Button>
            </DialogTrigger>
            <DialogContent height="hug" width="sm">
              <DialogHeader>
                <DialogTitle>確定要永久刪除此專案?</DialogTitle>
              </DialogHeader>
              <DialogBody>
                <p className="text-body">此動作無法復原。所有任務、評論、附件都將一併刪除。</p>
              </DialogBody>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="tertiary">取消</Button>
                </DialogClose>
                <DialogClose asChild>
                  <Button variant="primary" danger onClick={() => toast({ variant: 'success', title: '專案已永久刪除' })}>永久刪除</Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </TutorialRule>
      </UsageSection>
    </TutorialPage>
  ),
}

export const SidePropRule: Story = {
  name: '詳情從右側展開',
  render: () => (
    <TutorialPage>
      <TutorialRule title="同一份清單的詳情固定從右側開啟" note="保留清單與詳情的相對位置。只要閱讀內容時，可以省略底部操作列。">
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="tertiary">查看任務詳情</Button>
          </SheetTrigger>
          <SheetContent side="right">
            <SheetHeader>
              <SheetTitle>任務詳情</SheetTitle>
            </SheetHeader>
            <SheetBody className="text-body text-fg-secondary">
              連續輸錯密碼三次後，登入頁沒有顯示鎖定提示。請補上解鎖倒數與重設密碼連結。
            </SheetBody>
          </SheetContent>
        </Sheet>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const HeaderFooterStructureRule: Story = {
  name: '頁首、內容與頁尾',
  render: () => (
    <TutorialPage>
      <TutorialRule title="頁首說明任務，頁尾保留完成操作" note="欄位放進可捲動的內容區。取消靠左，建立或儲存靠右，長表單也能隨時提交。">
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="tertiary">建立新客戶</Button>
          </SheetTrigger>
          <SheetContent side="right" width={512} className="flex flex-col">
            <SheetHeader>
              <SheetTitle>建立新客戶</SheetTitle>
            </SheetHeader>
            {/* Body 必用 SheetBody(內建 ScrollArea + 浮層 padding SSOT) */}
            <SheetBody className="flex flex-col gap-[var(--layout-space-loose)]">
                <Field>
                  <FieldLabel>公司名稱</FieldLabel>
                  <Input placeholder="輸入公司名稱" />
                </Field>
                <Field>
                  <FieldLabel>聯絡人 Email</FieldLabel>
                  <Input placeholder="contact@example.com" />
                </Field>
            </SheetBody>
            <SheetFooter>
              <SheetClose asChild>
                <Button variant="tertiary">取消</Button>
              </SheetClose>
              <SheetClose asChild>
                <Button variant="primary" onClick={() => toast({ variant: 'success', title: '客戶已建立' })}>建立</Button>
              </SheetClose>
            </SheetFooter>
          </SheetContent>
        </Sheet>
      </TutorialRule>
      <p>需要比較既有資料的修改流程時，試試<StoryLink kind="Design System/Components/Sheet/展示" name="編輯成員詳情（右側滑入）">編輯成員詳情</StoryLink>。變更資料後才可儲存。</p>
    </TutorialPage>
  ),
}
