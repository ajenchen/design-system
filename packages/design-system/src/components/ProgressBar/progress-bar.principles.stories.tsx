import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { X } from 'lucide-react'
import { ProgressBar } from './progress-bar'
import { CircularProgress } from '@/design-system/components/CircularProgress/circular-progress'
import { Button } from '@/design-system/components/Button/button'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ItemPrefix } from '@/design-system/patterns/element-anatomy/item-anatomy'

const meta: Meta = {
  title: 'Design System/Components/ProgressBar/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true, naturalWidth: true })

const Frame = ({ children }: { children: React.ReactNode }) => <div className="w-[400px] max-w-full">{children}</div>

/** 一列進度:名稱 → 進度條 = tight(名稱替這條進度命名 = labeling,layoutSpace.spec.md「親疏 3 級」functional 交互) */
const LabeledProgress = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex flex-col gap-[var(--layout-space-tight)]">
    <span className="text-body">{label}</span>
    {children}
  </div>
)

/** AffixRule 的取消鈕:真的取消(稽核 Q-specimen:看得到的按鈕都要能動,user 2026-09-08 F-S2) */
function CancellableExport() {
  const [cancelled, setCancelled] = React.useState(false)
  if (cancelled) return <p className="text-body text-fg-secondary">已取消匯出 2026 年訂單</p>
  return (
    <LabeledProgress label="匯出 2026 年訂單 CSV">
      <ProgressBar
        value={42}
        status="inProgress"
        aria-label="匯出 2026 年訂單進度"
        affix={<Button variant="text" size="xs" iconOnly startIcon={X} aria-label="取消匯出" onClick={() => setCancelled(true)} />}
      />
    </LabeledProgress>
  )
}

// ── Stories ───────────────────────────────────────────────────────────────────

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <p>能算出完成比例，而且放得下一條橫線，就能用進度條。先看分母代表什麼。</p>
        <TutorialList>
          <li>一批資料有多少筆要處理？用一條顯示<StoryLink kind="Design System/Components/ProgressBar/展示" name="批次任務進度">整批匯入進度</StoryLink>。</li>
          <li>每個專案各有多少可用空間？在各列顯示<StoryLink kind="Design System/Components/ProgressBar/展示" name="DataTable 儲存格內進度">各自的配額使用率</StoryLink>。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialRule title="還在等回覆，無法估算進度" note="等待銀行驗證時，用 CircularProgress 表示仍在處理。停在 0% 容易讓人以為作業還沒開始。">
          <Frame>
            {/* 轉圈 24 ≤ 24 → 住前綴槽 ItemPrefix(h-[1lh])對齊標題第一行(item-anatomy.spec.md「24px 閾值對齊規則」);容器 text-body 建立 1lh */}
            {/* @layout-space-magic-ok: 行內 進度 ↔ 文字 12px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(v0.1.0-beta.147 ec7466f5 同值) */}
            <div className="flex items-start gap-3 text-body">
              <ItemPrefix>
                <CircularProgress aria-label="驗證信用卡中" />
              </ItemPrefix>
              {/* 名字 + 說明兩行:說明行與名字的間距用 item-anatomy 的 token(「兩種閱讀模式」快速找:caption + fg-secondary + --item-gap-label-desc-scanning) */}
              <div className="flex flex-col">
                <span className="text-body">驗證信用卡中</span>
                <span className="mt-[var(--item-gap-label-desc-scanning)] text-caption text-fg-secondary">連線至金流服務商</span>
              </div>
            </div>
          </Frame>
        </TutorialRule>
        <p>不到一秒就能完成的操作，直接顯示結果，避免進度條一閃而過。</p>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialList>
          <li>只剩圖示大小的空間，也能用 CircularProgress 顯示<StoryLink kind="Design System/Components/CircularProgress/展示" name="預設">已知的比例</StoryLink>。</li>
          <li>上傳多個附件時，用 <StoryLink kind="Design System/Components/FileItem/展示" name="緊湊混合清單">FileItem 逐檔顯示進度與重試操作</StoryLink>，省去另一條總進度。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const StatusRule: Story = {
  name: '狀態語意',
  render: () => (
    <TutorialPage>
      <TutorialRule title="失敗時保留最後進度" note="只有工作成功完成才用 success。失敗時用 error，保留中斷前的比例，並說明原因。">
        <Frame>
          <LabeledProgress label="門市訂單同步失敗，連線逾時">
            <ProgressBar value={68} status="error" affix="value" aria-label="門市訂單同步失敗" />
          </LabeledProgress>
        </Frame>
      </TutorialRule>
      <p>配額用到 100% 代表額度用盡。達到產品設定的警示門檻時可用 error，另外用 Alert 說明如何清理空間。</p>
    </TutorialPage>
  ),
}

export const AffixRule: Story = {
  name: '右側放數字還是操作',
  render: () => (
    <TutorialPage>
      <TutorialRule title="進行中只留最有用的資訊或動作" note="需要精確讀數就顯示百分比。允許中止時，可把取消按鈕放在進度條旁。">
        <Frame><CancellableExport /></Frame>
      </TutorialRule>
      <p>附近已有百分比時可以省略讀數。完成或失敗時可改放狀態圖示，並用文字交代結果。</p>
    </TutorialPage>
  ),
}
