// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
// @principles-rationale: UsageGuidance merges WhenToUse + WhenNotToUse + Vs*Rule into single 使用指引 story per refactor task (2026-04-26)
// @anatomy-exempt: Dialog footer Cancel/Delete buttons are action cancel (not overlay dismiss); preserved verbatim from pre-refactor structure
// @overlay-open-skip: 本檔為設計原則頁 —— 範例的 Coachmark 卡片不預設打開、點錨點才出現(與 Popover / Sheet / HoverCard / DropdownMenu 設計原則頁同一個慣例)。打開的卡片 portal 到 body、320 寬約 300 高,畫在範例框外,靜止時就蓋住相鄰規則的標題與說明,捲動時還會翻到另一側蓋住別段(待辦總帳 P7b,2026-10-14 量到 6 張卡片在 18 個捲動位置全部蓋字);開著的樣子由 coachmark.stories.tsx(單步驟新功能介紹 / 多步新手導覽 / 多步提示,useState(true))與 coachmark.anatomy.stories.tsx Overview 負責。
import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Bot, Sparkles, Users, FolderPlus, Trash2 } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Coachmark } from './coachmark'
import { MediaGradient } from './coachmark-story-helpers'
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
import { Button } from '@/design-system/components/Button/button'
import { ButtonGroup } from '@/design-system/components/Button/button-group'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'
import { StatusFilterPopover } from '@/design-system/stories-helpers/scene/status-filter-popover'

const meta: Meta = {
  title: 'Design System/Components/Coachmark/設計原則',
  parameters: { layout: 'padded' },
  // 確認框的「永久刪除」做完跳 Toast(同 Dialog / Sheet 設計原則頁);Toaster 放 story 外層(同 toast.principles.stories.tsx)
  decorators: [(Story) => (<><Story /><Toaster /></>)],
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true, layout: 'wrap' })

// ── 範例卡一律受控、按鈕真的有作用(2026-10-20,獨立驗證 OV-08)────────────────────────────────
// 2026-10-20 前本頁每張卡都是非受控 + 空的 callback:知道了 / 略過 / 下一步 / 上一步按了卡片都不動 ——
// 連寫著「使用者可按略過退出 tour」的那張,略過也沒反應(範例反證自己的規則)。
// 這裡照展示頁「多步新手導覽」的寫法(coachmark.stories.tsx MultiStepTour):只有目前那一步的錨點包 Coachmark,
// 知道了 / 略過 / 完成 → 關卡片;下一步 / 上一步 → 換到那一步的錨點。卡片預設不開(本檔 @overlay-open-skip)。

/** 單步驟範例:按錨點打開,「知道了」關閉。 */
function SingleCoachmarkExample({ image, title, description, anchor }: {
  image: React.ReactNode
  title: string
  description: string
  anchor: React.ReactElement
}) {
  const [open, setOpen] = React.useState(false)
  return (
    <Coachmark
      open={open}
      onOpenChange={setOpen}
      image={image}
      title={title}
      description={description}
      isLastStep
      onNext={() => setOpen(false)}
      side="bottom"
      align="start"
    >
      {anchor}
    </Coachmark>
  )
}

/** 三步新手導覽(同展示頁的三步):每步錨定在自己的功能上。`startAt` = 範例要講的那一步(按該步的錨點打開)。 */
const TOUR: { anchor: string; icon: LucideIcon; media: { from: string; to: string; label: string }; title: string; description: string }[] = [
  {
    anchor: '建立工作區',
    icon: FolderPlus,
    // 2026-07-14 Dim 55:--color-cyan-6 不存在(12 hue 無 cyan)→ 改既有 turquoise
    media: { from: 'var(--color-blue-6)', to: 'var(--color-turquoise-6)', label: '工作區' },
    title: '建立你的第一個工作區',
    description: '先替團隊命名，再把共用文件放進工作區。',
  },
  {
    anchor: '邀請成員',
    icon: Users,
    media: { from: 'var(--color-yellow-6)', to: 'var(--color-deep-orange-6)', label: '團隊' },
    title: '邀請成員',
    description: '用電子郵件邀請同事加入工作區。',
  },
  {
    anchor: '建立專案',
    icon: Sparkles,
    media: { from: 'var(--color-green-6)', to: 'var(--color-green-7)', label: '專案' },
    title: '建立你的第一個專案',
    description: '專案用來組織相關的任務、文件和討論。',
  },
]

function TourExample({ startAt }: { startAt: number }) {
  const [step, setStep] = React.useState(startAt)
  const [open, setOpen] = React.useState(false)
  return (
    <ButtonGroup>
      {TOUR.map((s, i) => {
        const trigger = (
          // 錨點一律同一個 variant(同 coachmark.stories.tsx 展示頁):「目前那一步」由浮出的卡指出,不換成 primary(action-bar.spec.md「業務操作」)
          // 不是目前那一步的錨點:點下去 = 在那一步打開卡片(2026-10-28,錨點不再是點了沒反應的按鈕;同展示頁 StepTour)
          <Button variant="tertiary" size="sm" startIcon={s.icon} onClick={step === i ? undefined : () => { setStep(i); setOpen(true) }}>
            {s.anchor}
          </Button>
        )
        if (step !== i) return <React.Fragment key={s.anchor}>{trigger}</React.Fragment>
        return (
          <Coachmark
            key={s.anchor}
            open={open}
            onOpenChange={setOpen}
            image={<MediaGradient from={s.media.from} to={s.media.to} icon={s.icon} label={s.media.label} />}
            title={s.title}
            description={s.description}
            step={{ current: i + 1, total: TOUR.length }}
            onPrev={i > 0 ? () => setStep(i - 1) : undefined}
            onSkip={() => setOpen(false)}
            onNext={() => (i === TOUR.length - 1 ? setOpen(false) : setStep(i + 1))}
            isLastStep={i === TOUR.length - 1}
            side="bottom"
            align="start"
          >
            {trigger}
          </Coachmark>
        )
      })}
    </ButtonGroup>
  )
}

// ── Stories ───────────────────────────────────────────────────────────────────

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <p>使用者可能還不知道新功能在哪裡時，在入口旁主動介紹。讀完就能試，略過也能繼續工作。</p>
        <TutorialRule title="指出新功能的位置" note="試按「AI 助理」預覽卡片。實際產品可在使用者首次開啟文件時顯示。">
          <SingleCoachmarkExample
            image={<MediaGradient from="var(--color-indigo-6)" to="var(--color-purple-6)" icon={Bot} label="AI 助理" />}
            title="試試新的 AI 助理"
            description="選取會議記錄，按「AI 助理」整理待辦事項。"
            anchor={<Button variant="tertiary" startIcon={Bot}>AI 助理</Button>}
          />
        </TutorialRule>
      </UsageSection>

      <UsageSection kind="whenNot">
        <p>導覽可以隨時關閉。操作失敗要用 Alert 說明原因，必填欄位要留在表單裡。</p>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialRule title="使用者主動開啟工具時，用 Popover" note="按下篩選後就能直接選擇條件。">
          <StatusFilterPopover />
        </TutorialRule>
        <TutorialRule title="需要明確確認時，用 Dialog" note="永久刪除前先讓使用者確認或取消。">
          <Dialog>
            <DialogTrigger asChild>
              {/* secondary + danger:點下去還有一層確認(button.spec.md「danger prop — 語意意圖」);確認框裡的「永久刪除」才是 primary + danger */}
              <Button variant="secondary" danger startIcon={Trash2}>永久刪除專案</Button>
            </DialogTrigger>
            <DialogContent height="hug" width="sm">
              <DialogHeader><DialogTitle>是否永久刪除專案</DialogTitle></DialogHeader>
              <DialogBody><p className="text-body">此動作無法復原,所有相關任務、評論、附件都會一併刪除。</p></DialogBody>
              <DialogFooter>
                <DialogClose asChild><Button variant="tertiary">取消</Button></DialogClose>
                <DialogClose asChild><Button variant="primary" danger onClick={() => toast({ variant: 'success', title: '專案已永久刪除' })}>永久刪除</Button></DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </TutorialRule>
      </UsageSection>
    </TutorialPage>
  ),
}

export const MultiStepBestPracticesRule: Story = {
  name: '安排多步導覽',
  render: () => (
    <TutorialPage>
      <TutorialRule title="每一步指向當下要用的功能" note="從「建立工作區」開始，按「下一步」看卡片移到邀請成員和建立專案的入口。">
        <TourExample startAt={0} />
      </TutorialRule>
      <TutorialList>
        <li>一段導覽最多五步。內容更多時，拆到下一次需要時再介紹。</li>
        <li>第一步可略過。第二步起提供「上一步」，仍可用 Esc 退出。</li>
        <li>最後一步用「完成」，讓人知道按下就會結束。</li>
      </TutorialList>
    </TutorialPage>
  ),
}

export const MediaContentRule: Story = {
  name: '如何選用示意圖',
  render: () => (
    <TutorialPage>
      <TutorialRule title="圖片展示結果，文字說明怎麼做" note="介紹看板泳道時，先讓人看見按負責人分組後的排列，再說明在哪裡切換。">
        <StoryLink kind="Design System/Components/Coachmark/展示" name="固定在畫面右下角的新功能介紹">查看看板分組示意圖</StoryLink>
      </TutorialRule>
      <p>示意圖只供觀看，導覽按鈕放在頁腳。各步使用相同比例，換步時按鈕位置較穩定。</p>
    </TutorialPage>
  ),
}
