import type { Meta, StoryObj } from '@storybook/react-vite'
import { Bell, Inbox, Archive, FileText, MessageSquare } from 'lucide-react'
import { Badge } from './badge'
import { Button } from '@/design-system/components/Button/button'
import { Toaster } from '@/design-system/components/Toast/toast'
import { DocText, TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ExampleCaption } from '@/design-system/stories-helpers/examples/example-captions'
import { DemoMenu, type DemoMenuEntry } from '@/design-system/stories-helpers/examples/demo-actions'

const meta: Meta = {
  title: 'Design System/Components/Badge/設計原則',
  parameters: { layout: 'padded' },
  // Toaster 是 app 層 Provider(toast.spec.md:consumer 在 app root 放一次)—— 放在 story 外層(同 toast.principles.stories.tsx)
  decorators: [(Story) => (<><Story /><Toaster /></>)],
}
export default meta
type Story = StoryObj

// naturalWidth 讓 direct children 保持自然寬度(避免 iconOnly Button 等在 flex-col 被 stretch 撐滿 max-w-md 的 bug)。需要 full-width row 的 child 自己 w-full / self-stretch
const TutorialRule = createTutorialRule({ examples: true, naturalWidth: true, examplesClassName: 'max-w-md' })

/* 範例裡帶計數的按鈕都要能按(F-S2:畫面上看得到的按鈕都要能動),接的是按鈕本來的行為、不另造演出:
   Badge 計的是「有幾則」,按下按鈕 = 打開它計的那一串(最新幾則;選單標題寫「是什麼、共幾則」);點其中一則 = 收起選單(開啟那一則是另一個畫面,這裡沒有,不替它編一句「已開啟」—— demo-actions.tsx 檔頭)。
   選單 = stories-helpers/examples/demo-actions.tsx 的 DemoMenu(Action Bar / Button 頁同一份)。 */
type CountEntry = DemoMenuEntry

const NOTIFICATIONS: CountEntry[] = [
  { label: '張雅婷在「Q3 行銷預算」提到你', description: '10 分鐘前' },
  { label: '「官網改版」的截止日改為 11/15', description: '1 小時前' },
  { label: '李建宏把「首頁輪播圖更新」指派給你', description: '昨天' },
]
const ERRORS: CountEntry[] = [
  { label: '客戶名單匯入失敗', description: '第 12 列的 Email 格式不正確' },
  { label: '發票 INV-2026-0412 寄送失敗', description: '收件信箱已停用' },
  { label: '每日備份未完成', description: '儲存空間不足' },
]
const ARCHIVED: CountEntry[] = [
  { label: '2026 Q2 營收報告', description: '7 月 3 日封存' },
  { label: '舊版官網素材', description: '6 月 28 日封存' },
  { label: '春季促銷活動', description: '6 月 15 日封存' },
]
/** 帶計數的入口:按下打開它計的那一串 */
const CountMenu = ({ title, entries, children }: { title: string; entries: CountEntry[]; children: React.ReactElement }) => (
  <DemoMenu title={title} items={entries} align="start">{children}</DemoMenu>
)

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialList>
          <li>需要估算工作量時寫出筆數。只需知道有更新時用圓點。</li>
          <li>收件匣可限制顯示位數，報表保留確切數字。試著調整<StoryLink kind="Design System/Components/Badge/展示" name="數量上限與更新提醒">未讀數量</StoryLink>，觀察形狀和上限。若常超過上限，考慮提高上限或改用圓點。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialList>
          <li>徽章不能單獨點擊。若要開啟訊息，讓整個通知按鈕負責操作。</li>
          <li>正在處理的工作用 CircularProgress，避免讓圓點被誤認為有新內容。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialList>
          <li>「缺貨」或「管理員」需要用文字辨識，選 Tag。</li>
          <li>點一下就能切換篩選條件時，用 Chip，可在文字旁加 Badge 顯示筆數。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const DefaultLowRule: Story = {
  name: '預設低強度,有理由才升級',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="選 level 時問：使用者錯過會怎樣？"
        note="先用 low，依錯過資訊的後果提高強調程度。數字大不一定比較急。"
      >
        <div className="flex items-center gap-[var(--layout-space-tight)]">
          {/* @layout-space-magic-ok: 圖示 ↔ 文字 ↔ 計數 8px = badge.spec.md「2. Inline（跟 label 並列）」範例 `flex items-center gap-2` */}
          <div className="flex items-center gap-2">
            <Archive size={16} />
            <span className="text-body">封存</span>
            <Badge count={128} variant="low" />
          </div>
          <ExampleCaption>low — 只供查閱</ExampleCaption>
        </div>
        <div className="flex items-center gap-[var(--layout-space-tight)]">
          {/* @layout-space-magic-ok: 圖示 ↔ 文字 ↔ 計數 8px = badge.spec.md「2. Inline（跟 label 並列）」範例 `flex items-center gap-2` */}
          <div className="flex items-center gap-2">
            <MessageSquare size={16} />
            <span className="text-body">留言</span>
            <Badge count={12} variant="medium" />
          </div>
          <ExampleCaption>medium — 可以稍後回覆</ExampleCaption>
        </div>
        <div className="flex items-center gap-[var(--layout-space-tight)]">
          {/* @layout-space-magic-ok: 圖示 ↔ 文字 ↔ 計數 8px = badge.spec.md「2. Inline（跟 label 並列）」範例 `flex items-center gap-2` */}
          <div className="flex items-center gap-2">
            <Bell size={16} />
            <span className="text-body">待辦</span>
            <Badge count={7} variant="high" />
          </div>
          <ExampleCaption>high — 延後會累積工作</ExampleCaption>
        </div>
        <div className="flex items-center gap-[var(--layout-space-tight)]">
          {/* @layout-space-magic-ok: 圖示 ↔ 文字 ↔ 計數 8px = badge.spec.md「2. Inline（跟 label 並列）」範例 `flex items-center gap-2` */}
          <div className="flex items-center gap-2">
            <Inbox size={16} />
            <span className="text-body">未讀私訊</span>
            <Badge count={3} variant="critical" />
          </div>
          <ExampleCaption>critical — 可能錯過重要訊息</ExampleCaption>
        </div>
      </TutorialRule>

      <TutorialRule
        title="❌ 把 passive count 當 critical（封存總數）"
        note="已封存郵件只在整理時才需要查看。若和未讀私訊同色，兩者看起來會一樣急。"
      >
        {/* @layout-space-magic-ok: 圖示 ↔ 文字 ↔ 計數 8px = badge.spec.md「2. Inline（跟 label 並列）」範例 `flex items-center gap-2` */}
        <div className="flex items-center gap-2">
          <Archive size={16} />
          <span className="text-body">封存</span>
          <Badge count={128} variant="critical" />
        </div>
        <ExampleCaption warn>封存的 128 封郵件用 low 即可。</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="自我檢查：一個畫面最多 1-2 個 critical badge"
      >
        <DocText>若同時有多項被標成最急，先找出哪些可以等到稍後處理。</DocText>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const ContrastFloorRule: Story = {
  name: '容器對比下限',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="先判斷急迫性，再檢查底色"
        note="淺底按鈕能容納四種強度，實際用哪一種取決於內容。深色主按鈕上只用 critical，其他三種看不清楚。"
      >
        {/* 稽核 M014:拿掉「Case 1 / 2 / 3」序號(A10),每列的情境寫在它的說明裡 */}
        <div className="flex items-center gap-[var(--layout-space-tight)]">
          <CountMenu title="通知 · 3 則" entries={NOTIFICATIONS}>
            <Button
              variant="tertiary"
              size="sm"
              iconOnly
              startIcon={Bell}
              aria-label="通知 (3)"
              overlayBadge={<Badge count={3} variant="high" />}
            />
          </CountMenu>
          <ExampleCaption>工作通知需要留意，用 high。</ExampleCaption>
        </div>
        <div className="flex items-center gap-[var(--layout-space-tight)]">
          <CountMenu title="錯誤 · 5 則" entries={ERRORS}>
            <Button
              variant="tertiary"
              size="sm"
              iconOnly
              startIcon={Bell}
              aria-label="錯誤 (5)"
              overlayBadge={<Badge count={5} variant="critical" />}
            />
          </CountMenu>
          <ExampleCaption>錯誤會阻擋下一步，用 critical。</ExampleCaption>
        </div>
      </TutorialRule>
      <TutorialRule title="別為了深色底而把一般計數標成緊急" note="封存數量只是參考資料。如果底色讓數字看不清楚，先檢查按鈕是否需要這麼突出。">
        <CountMenu title="封存 · 128 封" entries={ARCHIVED}>
          <Button variant="primary" startIcon={Archive} badge={<Badge count={128} variant="critical" />}>封存</Button>
        </CountMenu>
        <ExampleCaption warn>❌ 兩層強調，讓總數看起來需要立即處理。</ExampleCaption>
        <CountMenu title="封存 · 128 封" entries={ARCHIVED}>
          <Button variant="tertiary" startIcon={Archive} badge={<Badge count={128} variant="low" />}>封存</Button>
        </CountMenu>
        <ExampleCaption>✅ 改用 tertiary，計數就能維持 low。</ExampleCaption>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const AccessibilityRule: Story = {
  name: '無障礙必備',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="讀出按鈕用途和未讀數量"
        note="把「通知，3 則未讀」寫進按鈕的 aria-label，讓使用者知道數字代表什麼。"
      >
        <CountMenu title="通知 · 3 則未讀" entries={NOTIFICATIONS}>
          <Button
            variant="tertiary"
            size="sm"
            iconOnly
            startIcon={Bell}
            aria-label="通知 (3 則未讀)"
            overlayBadge={<Badge count={3} variant="critical" />}
          />
        </CountMenu>
      </TutorialRule>

      <TutorialRule
        title="讓圓點的意義不靠顏色也能辨識"
        note="圓點沒有文字，要提供 aria-label。旁邊也寫出發生什麼事，讓看不出色差的人能分辨急迫程度。"
      >
        <div className="flex items-center gap-[var(--layout-space-tight)]">
          <Badge dot variant="critical" aria-label="付款異常" />
          <span className="text-body">付款失敗，請更新信用卡</span>
        </div>
        <div className="flex items-center gap-[var(--layout-space-tight)]">
          <Badge dot variant="high" aria-label="功能更新" />
          <span className="text-body">新增每月帳單下載</span>
        </div>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const PlacementRule: Story = {
  name: '三種放置模式',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="純圖示按鈕疊在圖示右上角"
        note="用 overlayBadge 對齊圖示。有文字的按鈕改用 badge，讓數字緊接在文字後。"
      >
        <CountMenu title="通知 · 3 則" entries={NOTIFICATIONS}>
          <Button
            variant="tertiary"
            size="sm"
            iconOnly
            startIcon={Bell}
            aria-label="通知 (3)"
            overlayBadge={<Badge count={3} variant="critical" />}
          />
        </CountMenu>
      </TutorialRule>

      <TutorialRule
        title="文件總數跟著標題"
        note="讓讀者一眼看出這是整個分類的數量。"
      >
        {/* @layout-space-magic-ok: 圖示 ↔ 文字 ↔ 計數 8px = badge.spec.md「2. Inline（跟 label 並列）」範例 `flex items-center gap-2` */}
        <div className="flex items-center gap-2">
          <FileText size={16} />
          <span className="text-body">文件</span>
          <Badge count={12} variant="low" />
        </div>
      </TutorialRule>

      <TutorialRule
        title="狀態提醒放在說明前方"
        note="用圓點引起注意，文字說明原因。"
      >
        {/* @layout-space-magic-ok: 圓點 ↔ 文字 8px = badge.spec.md「3. Standalone（獨立狀態指示）」範例 `flex items-center gap-2` */}
        <div className="flex items-center gap-2">
          <Badge dot variant="critical" aria-label="同步失敗" />
          <span className="text-body">同步失敗</span>
        </div>
      </TutorialRule>

      <TutorialRule
        title="同一件事只提示一次"
        note={<>鈴鐺已有未讀數量，就不用再加圓點。<StoryLink kind="Design System/Components/Avatar/設計原則" name="頭像疊加層:在線小點 / 計數徽章">頭像上的聯絡狀態和未讀數</StoryLink>意義不同，可以分放在兩個角落。</>}
      />
    </TutorialPage>
  ),
}
