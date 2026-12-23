import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Sparkles, Bot, Users, FolderPlus, Keyboard, MousePointer2, Command, Save } from 'lucide-react'
import { Coachmark } from './coachmark'
import { MediaGradient, WORKSPACE_MEDIA } from './coachmark-story-helpers'
import { Button } from '@/design-system/components/Button/button'
import { ButtonGroup } from '@/design-system/components/Button/button-group'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { openOverlayDocsStory } from '@/design-system/stories-helpers/overlay/open-overlay-docs'

const meta: Meta = {
  title: 'Design System/Components/Coachmark/展示',
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
    docs: { description: { component: '用 Coachmark 主動介紹新功能，讓人邊看邊試，隨時退出。必須回答才能繼續的問題用 Dialog。' } },
  },
}
export default meta
type Story = StoryObj

// ── Single Coachmark: Intercom-style feature discovery ──────────────────────

export const FeatureDiscovery: Story = {
  name: '單步驟新功能介紹',
  parameters: { docs: { description: { story: '按「知道了」結束介紹，按「AI 助理」可再開啟。' } } },
  render: () => {
    const [open, setOpen] = React.useState(true)
    return (
      <Coachmark
        open={open}
        onOpenChange={setOpen}
        image={<MediaGradient from="var(--color-indigo-6)" to="var(--color-purple-6)" icon={Bot} label="AI 助理" />} // @primitive-color-allow: 圖區示意圖的風格配色,可跳脫 DS 外觀(coachmark.spec.md「Media 區規則」示意圖)
        title="試試新的 AI 助理"
        description="選取一段文字，按「AI 助理」就能摘要、翻譯或改寫。"
        onNext={() => setOpen(false)}
        isLastStep  /* single-step → CTA = 「知道了」 */
        side="bottom"
        align="center"
      >
        <Button variant="tertiary" startIcon={Bot}>AI 助理</Button>
      </Coachmark>
    )
  },
}

// ── Multi-step Tour ─────────────────────────

const tourSteps = [
  {
    anchor: '建立工作區',
    icon: FolderPlus,
    // 2026-07-14 audit Dim 55:原 `--color-cyan-6` 不存在(primitive 12 hue 無 cyan)→ 漸層
    // 靜默斷掉。改用既有 turquoise(oklch hue 196,最接近 cyan 的 primitive)。
    media: WORKSPACE_MEDIA,
    title: '建立你的第一個工作區',
    description: '為團隊建立工作區，集中管理專案和文件。',
  },
  {
    anchor: '邀請成員',
    icon: Users,
    media: { from: 'var(--color-yellow-6)', to: 'var(--color-deep-orange-6)', label: '團隊' }, // @primitive-color-allow: 圖區示意圖的風格配色,可跳脫 DS 外觀(coachmark.spec.md「Media 區規則」示意圖)
    title: '邀請成員加入',
    description: '輸入同事的電子郵件地址，邀請他們加入工作區。',
  },
  {
    anchor: '建立第一個專案',
    icon: Sparkles,
    media: { from: 'var(--color-green-6)', to: 'var(--color-green-7)', label: '專案' }, // @primitive-color-allow: 圖區示意圖的風格配色,可跳脫 DS 外觀(coachmark.spec.md「Media 區規則」示意圖)
    title: '建立你的第一個專案',
    description: '把同一個專案的任務、文件和討論放在一起。',
  },
]

/**
 * 多步導覽的錨點列(新手導覽、多步提示共用)。
 * canonical fix(AR5):只 render 目前 active step 的 Coachmark(其他 step 用 plain Button)。
 * **原本 bug 根因**:所有 3 個 Coachmark 同時 mount,切 step 時 step-0 Coachmark 需淡出(prop
 * `open=false`)→ Radix 內部動畫未結束前無法相信新 Coachmark 的 open=true;step-1 Coachmark
 * Radix 狀態 race → 直接不開,使用者看到按了「下一步」卡片就不見。
 * 修法:**只 active step render Coachmark wrapper**,Radix 每 step 視為 fresh mount,無 race。
 * 錨點:目前那一步的錨點是卡片的觸發點(點它開關卡片);其他錨點點下去 = 在那一步打開卡片(2026-10-28,錨點不再是點了沒反應的按鈕;
 * 同設計原則頁「每一步指向當下要用的功能」)。導覽結束後不另做「重新開始」入口(user 08-07「讓使用者去找原本的觸發點不好嗎？」)。
 */
function StepTour({ steps, kind }: { steps: typeof tourSteps; kind: 'new-features' | 'tips' }) {
  const [step, setStep] = React.useState(0)
  const [open, setOpen] = React.useState(true)
  return (
    <ButtonGroup>
      {steps.map((s, i) => {
        const isCurrent = step === i
        const trigger = (
          // 錨點一律同一個 variant:「目前那一步」由浮出的卡指出,不換成 primary —— 啟用態 / 目前 / 選中不是 variant
          // (action-bar.spec.md「業務操作」允許 variant;pagination.spec.md「vs Button secondary」),換了還會讓 primary 跑到列的中間或最右(同檔「全局排序」)
          <Button variant="tertiary" size="sm" startIcon={s.icon} onClick={isCurrent ? undefined : () => { setStep(i); setOpen(true) }}>
            {s.anchor}
          </Button>
        )
        if (!isCurrent) {
          return <React.Fragment key={s.anchor}>{trigger}</React.Fragment>
        }
        return (
          <Coachmark
            key={s.anchor}
            open={open}
            onOpenChange={setOpen}
            kind={kind}
            image={<MediaGradient from={s.media.from} to={s.media.to} icon={s.icon} label={s.media.label} />}
            title={s.title}
            description={s.description}
            step={{ current: i + 1, total: steps.length }}
            onPrev={i > 0 ? () => setStep(i - 1) : undefined}
            onSkip={() => setOpen(false)}
            onNext={() => (i === steps.length - 1 ? setOpen(false) : setStep(i + 1))}
            isLastStep={i === steps.length - 1}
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

// 多步導覽的錨點列放在畫面上方(2026-11-22 A63-COACHMARK):導覽卡通常指著頁面上方的工具列,卡片往下有整個畫面的高度。
// 原本 layout 置中、錨點在視窗正中 → 1280×800 下卡片只剩約 370px 可用高度,3 行說明的第 3 行被壓到捲動區外、看起來像被頁腳蓋住。
// 卡片本身的行為(放得下時高度貼內容、放不下時內容區捲動)見 coachmark.spec.md「高度與捲動」。
const stepTourParameters = { layout: 'padded' as const }

export const MultiStepTour: StoryObj<{ kind: 'new-features' | 'tips' }> = {
  name: '多步新手導覽',
  args: { kind: 'new-features' },
  argTypes: { kind: { name: '標題列', options: ['new-features', 'tips'], control: { type: 'radio', labels: { 'new-features': '新功能介紹', tips: '使用技巧' } } } },
  parameters: { ...stepTourParameters, controls: { include: ['標題列'] }, docs: { description: { story: '按「下一步」，卡片會移到對應功能旁。也可以直接按任一按鈕查看該步驟。教熟悉的功能怎麼用得更快時，標題列改用「使用技巧」。' } } },
  render: ({ kind }) => <StepTour steps={tourSteps} kind={kind} />,
}

// ── Multi-step Tips: 鍵盤快捷鍵教學 ───────────────────

const tipSteps = [
  {
    anchor: '鍵盤導覽',
    icon: Keyboard,
    media: { from: 'var(--color-purple-6)', to: 'var(--color-indigo-6)', label: 'Cmd + K' }, // @primitive-color-allow: 圖區示意圖的風格配色,可跳脫 DS 外觀(coachmark.spec.md「Media 區規則」示意圖)
    title: '用 Cmd + K 叫出全站搜尋',
    description: '輸入檔名、指令或設定名稱。想找「每月銷售報表」時，輸入「銷售」就能縮小範圍，再從搜尋結果開啟檔案。',
  },
  {
    anchor: '快速切換',
    icon: Command,
    media: { from: 'var(--color-blue-6)', to: 'var(--color-purple-6)', label: 'Cmd + P' }, // @primitive-color-allow: 圖區示意圖的風格配色,可跳脫 DS 外觀(coachmark.spec.md「Media 區規則」示意圖)
    title: 'Cmd + P 在最近文件間切換',
    description: '按住 Cmd，再按 P 切換最近開啟的文件。放開 Cmd 就能打開選取的文件。',
  },
  {
    anchor: '右鍵動作',
    icon: MousePointer2,
    media: { from: 'var(--color-green-6)', to: 'var(--color-blue-6)', label: 'Right-click' }, // @primitive-color-allow: 圖區示意圖的風格配色,可跳脫 DS 外觀(coachmark.spec.md「Media 區規則」示意圖)
    title: '右鍵選單集中所有情境動作',
    description: '在檔案上按右鍵，就可以分享或重新命名。',
  },
]

// 只供量測(視覺標準圖、overlay-story-contract-invariant.mjs R19 量 3 行說明):讀者在「多步新手導覽」切換標題列,差別只有 kind 換了那一行字
export const TipsMultiStep: Story = {
  name: '多步提示',
  tags: ['test-only'],
  parameters: { ...stepTourParameters, docs: { description: { story: '這組「使用技巧」介紹熟悉功能的快捷操作，讀者可以直接挑想學的一項。' } } },
  render: () => <StepTour steps={tipSteps} kind="tips" />,
}

// ── 不指定錨點:固定在畫面右下角(coachmark.spec.md「固定在畫面右下角(不指定錨點)」)───────────────

// inert:React 18 要空字串、19 要 boolean(同 patterns/overlay-surface/overlay-surface.stories.tsx)
const INERT_SPREAD = (Number.parseInt(React.version, 10) >= 19 ? { inert: true } : { inert: '' }) as object

const SWIMLANES = [
  { owner: '林怡君', cards: 3 },
  { owner: '陳志明', cards: 2 },
  { owner: '王小華', cards: 1 },
]

/**
 * 圖區示意:看板依負責人分泳道的縮圖(coachmark.spec.md「Media 區規則」示意圖)。
 * 全用本來就不能互動的標記畫(div / span;沒有 button、tabindex、事件),整塊 inert + aria-hidden —— 要講的事寫在卡片的標題與說明。
 * 底色是跳脫 DS 外觀的漸層,畫出來的架構(負責人一列、工作卡排在右邊)看得出是原系統的看板。
 */
function SwimlaneIllustration() {
  return (
    <div
      {...INERT_SPREAD}
      aria-hidden
      className="flex h-full w-full items-center justify-center p-[var(--layout-space-loose)]"
      style={{ background: 'linear-gradient(135deg, var(--color-blue-6) 0%, var(--color-indigo-6) 100%)' }} // @primitive-color-allow: 圖區示意的風格配色可跳脫 DS 外觀(coachmark.spec.md「Media 區規則」示意圖;同 coachmark-story-helpers.tsx MediaGradient 的漸層)
    >
      {/* @layout-space-magic-ok: 圖區示意縮圖(看板泳道縮小畫成一張圖,inert + aria-hidden)內部的間距照縮圖比例固定、不隨密度 —— 規格沒寫這個值、不由 AI 補進規格(F-S7);2026-12-01 新增(0.1.0-beta.158,BL-120) */}
      <div className="flex w-full flex-col gap-2 rounded-md bg-surface-raised p-2 shadow-[var(--elevation-100)]">
        {SWIMLANES.map((lane) => (
          // @layout-space-magic-ok: 圖區示意縮圖(看板泳道縮小畫成一張圖,inert + aria-hidden)內部的間距照縮圖比例固定、不隨密度 —— 規格沒寫這個值、不由 AI 補進規格(F-S7);2026-12-01 新增(0.1.0-beta.158,BL-120)
          <div key={lane.owner} className="flex items-center gap-2">
            <span className="w-12 shrink-0 text-caption text-fg-secondary">{lane.owner}</span>
            {/* @layout-space-magic-ok: 圖區示意縮圖(看板泳道縮小畫成一張圖,inert + aria-hidden)內部的間距照縮圖比例固定、不隨密度 —— 規格沒寫這個值、不由 AI 補進規格(F-S7);2026-12-01 新增(0.1.0-beta.158,BL-120) */}
            <div className="flex flex-1 gap-1">
              {Array.from({ length: 3 }, (_, i) => (
                <span key={i} className={i < lane.cards ? 'h-4 flex-1 rounded-md border border-border bg-surface' : 'h-4 flex-1'} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * Sprint 看板頁 + 右下角的新功能介紹:不傳錨點(children),卡片進頁面就出現(這裡受控;非受控傳 defaultOpen)。
 * 「儲存檢視」跳一則 Toast:Toast 暫時蓋在卡片上、消失後卡片完整露出(兩邊都不讓位,toast.spec.md「落點」〔UD-H31〕)。
 */
function SprintBoardPage() {
  const [open, setOpen] = React.useState(true)
  return (
    <div className="flex min-h-dvh flex-col gap-[var(--layout-space-tight)] p-[var(--layout-space-loose)]">
      <h1 className="text-h4 text-foreground">行動 App 改版 · Sprint 24</h1>
      <p className="text-body text-fg-secondary">12 項工作 · 剩 4 天</p>
      <div>
        <Button
          variant="tertiary"
          startIcon={Save}
          onClick={() => toast({ title: '檢視已儲存', description: '下次打開看板會沿用這個分組與篩選' })}
        >
          儲存檢視
        </Button>
      </div>
      <Coachmark
        open={open}
        onOpenChange={setOpen}
        kind="new-features"
        image={<SwimlaneIllustration />}
        title="看板可以依負責人分泳道"
        description="在看板右上角的「分組」選「負責人」,每個人的工作排成一列,誰手上卡住一眼就看得出來。"
        onNext={() => setOpen(false)}
        isLastStep  /* single-step → CTA = 「知道了」;有 kind → 標題列帶 × */
      />
      <Toaster />
    </div>
  )
}

export const CornerFeatureAnnouncement: Story = {
  name: '固定在畫面右下角的新功能介紹',
  parameters: {
    // 卡片 position: fixed 落在 story 畫面的右下角:docs 頁每則 story 各自進 iframe(否則外框的 transform 讓它落在外框角落、疊到別則上;
    // 同 stories-helpers/overlay/open-overlay-docs.ts 的理由)
    layout: 'fullscreen',
    docs: {
      story: openOverlayDocsStory('560px'),
      description: { story: '沒有特定按鈕可指向時，卡片固定在右下角。按「儲存檢視」後，Toast 會短暫蓋住卡片，卡片仍會留在原處。' } },
  },
  render: () => <SprintBoardPage />,
}

// ── test-only:捲動回歸量測夾具(閘 scripts/gates/browser/overlay-story-contract-invariant.mjs R20)──
// 不是使用建議:說明故意寫到超過 1280×800 的可用高度,只為了讓量具量得到「內容區捲動、標題列與頁腳固定」;
// 給讀者看的範例用日常長度的說明(story-rules.md「Technical probe visibility」「範例最高準則」、example-selection.md「把理由寫給讀者」)。
// 內容超過可用高度時卡片怎麼長、怎麼捲,行為說明住 coachmark.spec.md「高度與捲動」。
// story id(…--long-content)由 R20、a11y 基線與 ds-story-manifest.json 引用,改 export 名要一起改。
export const LongContent: Story = {
  name: '內容超過可用高度:捲動回歸量測夾具',
  tags: ['test-only'],
  render: () => {
    const [open, setOpen] = React.useState(true)
    return (
      <Coachmark
        open={open}
        onOpenChange={setOpen}
        kind="new-features"
        image={<MediaGradient from="var(--color-blue-6)" to="var(--color-purple-6)" icon={Sparkles} label="版本更新" />} // @primitive-color-allow: 圖區示意圖的風格配色,可跳脫 DS 外觀(coachmark.spec.md「Media 區規則」示意圖)
        title="這次更新的重點"
        description="報表可以排程寄送:設定每天、每週或每月的時間,系統會把最新結果寄給你指定的成員。篩選條件與欄位順序會一起保存,下次打開就是上次的樣子。匯出新增 PDF 格式,頁首會自動帶上專案名稱與匯出時間。圖表支援拖曳調整大小,版面會記在每個人的帳號裡,不影響其他成員。權限設定移到專案設定的「成員」分頁,可以一次調整多位成員。行動版也能查看儀表板,手機上點圖表可以看到每個數字的明細。"
        onNext={() => setOpen(false)}
        isLastStep  /* single-step → CTA = 「知道了」;有 kind → 標題列帶關閉鍵 */
        side="bottom"
        align="center"
      >
        <Button variant="tertiary" startIcon={Sparkles}>版本更新</Button>
      </Coachmark>
    )
  },
}

// 備註(2026-04-21 決策):移除 `TextOnly` 與 `WithIllustration` 兩則範例。
// - TextOnly:user 明示「先不要提供純文字提示風格範例」(缺 media 的 Coachmark 跟 Popover
//   差異太小,讓消費者誤用)
// - WithIllustration:原本 illustration 用硬寫 hex(違 DS token 原則)且視覺差異不明顯,
//   無法傳達「動畫 / illustration 比 flat screenshot 更強」的主訴,刪除避免誤導
