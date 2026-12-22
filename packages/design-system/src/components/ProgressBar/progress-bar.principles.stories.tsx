import type { Meta, StoryObj } from '@storybook/react-vite'

import { CircularProgress } from '@/design-system/components/CircularProgress/circular-progress'

import { DocText, TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ItemPrefix } from '@/design-system/patterns/element-anatomy/item-anatomy'

const meta: Meta = {
  title: 'Design System/Components/ProgressBar/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

const TutorialRule = createTutorialRule({ examples: true, naturalWidth: true })

const Frame = ({ children }: { children: React.ReactNode }) => <div className="w-[400px] max-w-full">{children}</div>

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <DocText>能算出完成比例，而且放得下一條橫線，就能用進度條。先分清楚要看完成量還是用量。</DocText>
        <TutorialList>
          <li>工作完成才表示成功。<StoryLink kind="Design System/Components/ProgressBar/展示" name="批次任務進度">整批匯入</StoryLink>中斷時，保留最後比例並說明原因。</li>
          <li>查看<StoryLink kind="Design System/Components/ProgressBar/展示" name="DataTable 儲存格內進度">各專案的配額</StoryLink>時，100% 代表空間用盡。達到警示門檻時用 Alert 說明如何清理。</li>
          <li><StoryLink kind="Design System/Components/ProgressBar/設計規格" name="進度條右側的內容">右側</StoryLink>可放百分比、取消按鈕或結果圖示。附近已有讀數就省略百分比。</li>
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
        <DocText>不到一秒就能完成的操作，直接顯示結果，避免進度條一閃而過。</DocText>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialList>
          <li>只剩圖示大小的空間，也能用 CircularProgress 顯示<StoryLink kind="Design System/Components/CircularProgress/展示" name="儲存格局部載入">已知的比例</StoryLink>。</li>
          <li>上傳多個附件時，用 <StoryLink kind="Design System/Components/FileItem/展示" name="緊湊樣式">FileItem 逐檔顯示進度與重試操作</StoryLink>，省去另一條總進度。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}
