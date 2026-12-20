import type { Meta, StoryObj } from '@storybook/react-vite'
import { TutorialPage, UsageSection, TutorialList, StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/AgentPanel/設計原則',
  parameters: { layout: 'padded' },
}
export default meta

export const UsageGuidance: StoryObj = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialList>
          <li>使用者需要邊看資料邊追問，例如先找出延遲出貨的原因，再請代理分倉統計、草擬回覆。</li>
          <li>處理到一半需要人決定下一步，就在對話底部顯示決策卡。送出後把答案留在對話裡，方便回頭查。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialList>
          <li>只要指出功能位置或說明按鈕用途，用 Coachmark 或 Tooltip。</li>
          <li>對話本身就是主要工作時，給它完整頁面。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>編輯一筆資料用 <strong>Sheet</strong>。需要持續追問才用 <strong>AgentPanel</strong>。並排時可以同時操作主畫面，空間不足改成浮層時，要先收起面板才能操作下方內容。</li>
          <li>刪除前的單次確認用 <strong>Dialog</strong>。選公告語氣或發布管道，會改變代理接下來的工作，才用決策卡。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const ContentGuidelines: StoryObj = {
  name: '決策卡出題守則',
  render: () => (
    <TutorialPage>
      <TutorialList>
        <li>一次問 1–3 題，每題都要能改變下一步。<StoryLink kind="Design System/Components/AgentPanel/展示" name="決策卡三題步進">公告範例</StoryLink>分別問語氣、時間和管道。若後一題取決於前一題的答案，等下一輪再問。</li>
        <li>用完整問句點名要決定的事，例如「公告要用哪種語氣？」。列出 2–4 個選項，每個標籤不超過 10 字，末尾不加標點。各用一行說明相同面向的差異，例如正式版用完整書面語，輕鬆版用口語短句。</li>
        <li>單選把建議放第一個並預選。「建議」標記和最後的「其他」輸入格由元件補上。涉及署名、安全、法律或不可逆操作時，用 <code>noDefault</code> 留給使用者決定，並寫清楚後果。</li>
        <li>可以同時採用多個答案時才用 <code>multiSelect</code>，例如同步到多個管道。複選不預選。</li>
        <li>不回答也能繼續才設為 <code>optional</code>。<StoryLink kind="Design System/Components/AgentPanel/展示" name="決策卡選填題">清除封面選擇</StoryLink>可保留原稿。選「其他」就要填寫內容。</li>
        <li>按 × 或在卡內按 Esc 會取消整張卡，前面答過的題目也不送出。記錄取消後，等使用者傳來下一則訊息再繼續。</li>
      </TutorialList>
    </TutorialPage>
  ),
}

export const MotionRule: StoryObj = {
  name: '動態規則',
  render: () => (
    <TutorialPage>
      <TutorialList>
        <li>待機時標誌靜止。代理處理問題時才旋轉，回覆完成後減速停下。</li>
        <li>關閉面板後，<StoryLink kind="Design System/Components/AgentPanel/展示" name="入口鈕">入口鈕</StoryLink>延續同一個狀態。回覆中仍然旋轉，有新訊息時改用光圈提醒使用者回來看。</li>
        <li>啟用「減少動態效果」時，標誌和光圈停止循環。保留「思考中」文字，讓人能辨識進度。</li>
      </TutorialList>
    </TutorialPage>
  ),
}
