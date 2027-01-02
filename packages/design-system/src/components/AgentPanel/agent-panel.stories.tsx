// @story-baseline: packages/design-system/src/components/DataTable/data-table.stories.tsx#WithPagination
// @story-baseline: packages/design-system/src/components/AppShell/app-shell.stories.tsx#PrimarySidebarWithTabs(整頁示範的舞台 = AppShell 主內容 + header tabs;toolbar 同 data-table.stories.tsx#WithBulkActions)
// @story-history: 家族展示層 = 真實業務場景 + OpenSnapshot 覆蓋(M15:defaultOpen/常駐可截圖);
// 標誌/FAB 狀態矩陣屬本層(動態資產,anatomy 靜態矩陣載不動)。
// 2026-09-02 review round:固定構件恆渲染(header +/×/標題觸發、輸入盒 +/Tag ×)後,每個 story
// 都必須傳齊必填 callback;歷史浮層 OpenSnapshot、決策卡三題步進、FAB↔面板互斥補齊。
// 2026-10-28:每一則的輸入盒、送出、加附件、工具列、標題列的歷史 / 改名 / 刪除 / +、決策卡都接上真的行為
// (共用對話模型 stories-helpers/scene/agent-demo.tsx;稽核 H23、範例依據 E1)。「拖拉寬度」照 user 2026-09-02 指示
// 從讀者版拿掉,寬度四個公開 prop 的覆蓋改住同名的 test-only 夾具(稽核 H09)。
import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import {
  AgentPanel,
  AgentPanelHeader,
  AgentConversation,
  AgentThinking,
  AgentPromptInput,
  AgentDecisionCard,
  AgentDecisionSummary,
  AgentMessage,
  AgentToolbar,
  type AgentDecisionQuestion,
  type AgentPanelMode,
} from './agent-panel'
import { I18nProvider } from '@/design-system/lib/i18n/i18n-context'
import { AgentLogo, type AgentLogoState } from './agent-panel-logo'
import { AgentPanelDock } from './agent-panel-fab'
import { FabClickProbe } from './_fab-click-probe'
import { Button } from '@/design-system/components/Button/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter } from '@/design-system/components/Dialog/dialog'
import { DataTable, type DataTableColumnDef } from '@/design-system/components/DataTable/data-table'
import { ExternalLink, Plus, Search, Trash2 } from 'lucide-react'
import { LinkInput } from '@/design-system/components/LinkInput/link-input'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/design-system/components/Tabs/tabs'
import { PageHeader } from '@/design-system/components/AppShell/_demo-helpers'
import { Input } from '@/design-system/components/Input/input'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { Field, FieldLabel, FieldError, useFormValidation } from '@/design-system/components/Field/field'
import { Select, type SelectOption } from '@/design-system/components/Select/select'
import { PeoplePicker, type PersonData, type PersonValue } from '@/design-system/components/PeoplePicker/people-picker'
import { DatePicker } from '@/design-system/components/DatePicker/date-picker'
import { SimulatedBrowser } from '@/design-system/stories-helpers/scene/simulated-browser'
import { demoPersonData } from '@/design-system/stories-helpers/scene/person-card'
import { DataToolbar } from '@/design-system/stories-helpers/scene/data-toolbar'
import { noMatch } from '@/design-system/stories-helpers/scene/no-match'
import {
  useAgentDemo,
  toolbarActions,
  decisionReceipt,
  decisionCancelReceipt,
  DemoConversation,
  type DemoMessage,
  type DemoSession,
} from '@/design-system/stories-helpers/scene/agent-demo'
import { ORDER_ROWS, orderColumns } from '@/design-system/stories-helpers/data/order-table'
import { openOverlayDocsStory } from '@/design-system/stories-helpers/overlay/open-overlay-docs'
import { DiscardChangesDialog } from '@/design-system/stories-helpers/scene/discard-changes-dialog'

const meta: Meta<typeof AgentPanel> = {
  title: 'Design System/Components/AgentPanel/展示',
  component: AgentPanel,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '在頁面右側和代理一起處理任務，按標題找回先前的對話，需要決定下一步時在底部的決策卡作答。收起面板後，可用右下角的入口鈕繼續。只要編輯一筆資料時用 Sheet，對話本身就是主要工作時給它完整頁面。',
      },
    },
  },
}
export default meta
type Story = StoryObj<typeof AgentPanel>

/**
 * 面板站右側全高(模擬 app 右欄環境)+ **面板 ↔ 入口鈕互斥外殼**:每個範例都能按 × 關閉,
 * 關閉後右下角出現入口鈕(標誌狀態跟著 `logoState` 走),點一下開回來。
 * 這裡的面板不在 AppShell 裡、「只算自己」(D:30 清單 N14):畫布放得下面板最小寬就並排。並排 / 浮層由 AppShell 排的整頁樣子見
 * AppShell 展示「四區版面」「任務助理放不下時 — 右側浮層」。
 * 工具列的「複製 / 讚 / 倒讚」用 Toast 回饋,每則範例的根節點掛一個 Toaster(toast.spec.md:每個獨立 story root 一個)。
 */
function PanelFrame({
  logoState = 'still',
  children,
}: {
  logoState?: AgentLogoState
  children: (props: { close: () => void; logoState: AgentLogoState }) => React.ReactNode
}) {
  return (
    <>
      <div className="relative flex h-dvh justify-end bg-canvas">
        {/* 顯式開啟:DS 預設依 v14 條 F 是「關閉」,而 M15 要求家族展示要能截到開啟態。
            靠預設值截圖等於讓 story 綁在某個預設上,預設一改 story 就默默變空。 */}
        <AgentPanelDock defaultOpen logoState={logoState}>{children}</AgentPanelDock>
      </div>
      {/* Toast 區放在版面外:面板量的是自己的父層(畫布 flex),不讓多出來的兄弟節點進那一層 */}
      <Toaster />
    </>
  )
}

/** 任務助理門面那一則的代理回覆(複製時放進剪貼簿的字) */
const SPRINT_REPLY = '有 6 筆待辦列為最高優先。「支付逾時重試」和「對帳批次」同在凌晨 2 點執行，建議把對帳延到 3 點。'

/**
 * 範例共用的四段對話(歷史浮層列的就是它們;點了會切過去)。各則範例用 `demoScene` 換掉「停在哪一段」與那一段的訊息。
 * 「衝刺待辦整理」標 `thinking`:代理還在回覆,歷史列首換成進度圈。
 */
const BASE_SESSIONS: DemoSession[] = [
  {
    id: 'c1', title: '衝刺待辦整理', group: '今天', thinking: true, messages: [
      { role: 'user', content: '哪些待辦最緊急？幫我標出時間衝突的項目。' },
      { role: 'agent', content: SPRINT_REPLY, copyText: SPRINT_REPLY },
    ],
  },
  {
    id: 'c2', title: '發布公告草稿', group: '今天', messages: [
      { role: 'user', content: '幫我擬 Sprint 24 的發布公告。' },
      { role: 'agent', content: '草稿已放到 Notion 公告頁,用的是正式版語氣;要改成輕鬆版再跟我說。', copyText: '草稿已放到 Notion 公告頁,用的是正式版語氣;要改成輕鬆版再跟我說。' },
    ],
  },
  {
    id: 'c3', title: 'Q3 客訴分類', group: '過去 7 天', messages: [
      { role: 'user', content: '把 Q3 的客訴按原因分類。' },
      { role: 'agent', content: '物流延遲占 41%，其次是商品瑕疵（27%）和回覆過慢（18%）。', copyText: '物流延遲占 41%，其次是商品瑕疵（27%）和回覆過慢（18%）。' },
    ],
  },
  {
    id: 'c4', title: '競品定價彙整', group: '過去 7 天', messages: [
      { role: 'user', content: '把三家競品的方案價格整理成一張表。' },
      { role: 'agent', content: '已整理入門 / 專業 / 企業三種方案,差最多的是企業方案的最低座位數。', copyText: '已整理入門 / 專業 / 企業三種方案,差最多的是企業方案的最低座位數。' },
    ],
  },
]

/** 停在 `activeId` 那一段;`messages` / `title` 有給就換掉那一段的內容。回傳值直接展開進 `useAgentDemo`(四段都留在歷史裡,一開始停在 `activeId`) */
function demoScene(
  activeId: string,
  override?: { messages?: DemoMessage[]; title?: string },
): {
  sessions: DemoSession[]
  activeId: string
} {
  return { sessions: BASE_SESSIONS.map((s) => (s.id === activeId ? { ...s, ...override } : s)), activeId }
}

/** 門面那一則的代理是否還在回覆(按停止 → 思考塊收起、標誌回靜止) */
const BusyContext = React.createContext(true)

/** 門面那一則的代理回覆:思考塊跟著「還在不在回覆」走 */
function SprintReply() {
  const busy = React.useContext(BusyContext)
  return (
    <>
      <AgentThinking
        thinking={busy}
        steps={[<span key="1">已讀取 48 筆待辦</span>, <span key="2">比對排程規則 12 條</span>]}
        currentStep={<span>正在標記衝突項目…</span>}
      />
      {/* 思考塊 → 段落的距離由 AgentMessage 代理那一側給(agent-panel.spec.md「代理回覆的內文」),這裡不加 class */}
      <p>{SPRINT_REPLY}</p>
    </>
  )
}

/** 門面那一則的場景;`historyOpen` = 一進來就展開歷史(AgentPanelHeader `defaultHistoryOpen`) */
function TaskAssistantScene({ historyOpen }: { historyOpen: boolean }) {
  const [busy, setBusy] = React.useState(true)
  const demo = useAgentDemo({
    ...demoScene('c1', {
      messages: [
        { role: 'user', content: '哪些待辦最緊急？幫我標出時間衝突的項目。' },
        { role: 'agent', content: <SprintReply />, copyText: SPRINT_REPLY },
      ],
    }),
  })
  return (
    <BusyContext.Provider value={busy}>
      <PanelFrame logoState={busy ? 'think' : 'still'}>
        {({ close, logoState }) => (
          <AgentPanel onClose={close}>
            <AgentPanelHeader {...demo.header} logoState={logoState} defaultHistoryOpen={historyOpen} onClose={close} />
            <DemoConversation messages={demo.messages} />
            <AgentPromptInput {...demo.prompt} busy={busy} onStop={() => { setBusy(false); demo.setThinking('c1', false) }} />
          </AgentPanel>
        )}
      </PanelFrame>
    </BusyContext.Provider>
  )
}

/** 按「停止生成」中斷回覆，展開「思考過程」查看已完成的步驟。點標題搜尋、改名或刪除先前的對話。按「+」開新對話，送出第一則訊息前不能再開下一個。 */
export const TaskAssistant: StoryObj<{ historyOpen: boolean }> = {
  name: '任務助理完整對話',
  args: { historyOpen: false },
  argTypes: { historyOpen: { name: '進來就展開歷史', control: 'boolean' } },
  parameters: { controls: { include: ['進來就展開歷史'] } },
  // 換一種就重新掛載:歷史一開始開不開只在掛載時讀一次
  render: ({ historyOpen }) => <TaskAssistantScene key={String(historyOpen)} historyOpen={historyOpen} />,
}

/**
 * 附件:送出後的氣泡附件 = Chip assist(相互間距 4);輸入中的附件 = Tag md 恆帶 ×,單列不換行、
 * 超寬以「+N」浮層列出被藏的 Tag(OverflowTagList,與 Combobox 多選同一份量測)。
 */
// 量測夾具(test-only;BL-146,scripts/gates/browser/agent-message-overflow-invariant.mjs):使用者貼了一條很長的網址、附了一個長檔名的報表;
// 代理回覆裡也有長網址。泡泡與回覆不撐破面板,附件長檔名截斷、滑過 / 鍵盤聚焦時 Tooltip 補全,短檔名不截斷。
const LONG_FILE = '2026Q4-客戶回饋彙整-含附件與逐字稿-業務部-客服部-產品部-最終版-v12.xlsx'
const LONG_URL = 'https://docs.acme.example/reports/2026/q4/customer-feedback/summary?view=all&include=transcripts,attachments&owner=cs-team&sort=-updated'
export const LongContentContract: Story = {
  name: '長網址與長檔名:泡泡不撐破',
  tags: ['test-only'],
  render: function LongContentContractStory() {
    const demo = useAgentDemo({ ...demoScene('c1', { messages: [] }) })
    return (
      <PanelFrame>
        {({ close }) => (
          <AgentPanel onClose={close}>
            <AgentPanelHeader {...demo.header} onClose={close} />
            <AgentConversation>
              <AgentMessage role="user" data-probe="user-message" attachments={[{ id: 'f1', label: LONG_FILE }, { id: 'f2', label: '值班表.csv' }]}>
                幫我整理這份報表的重點,原始資料在 {LONG_URL}
              </AgentMessage>
              <AgentMessage role="agent" data-probe="agent-message">
                <p>整理好了,完整版放在 <a href={LONG_URL}>{LONG_URL}</a>,重點是退款流程與客服回覆時間。</p>
              </AgentMessage>
            </AgentConversation>
            <AgentPromptInput {...demo.prompt} />
          </AgentPanel>
        )}
      </PanelFrame>
    )
  },
}

const FILE_DELETED_REASON = '檔案已被擁有者刪除,無法開啟'
const RATING_OFF_REASON = '工作區管理員已關閉回覆評分'
/** 評分關閉時的讚 / 倒讚(AgentToolbar `actionStates`):停用並說明原因,複製照常可按 */
const RATING_OFF_STATES = {
  like: { disabled: true, disabledReason: RATING_OFF_REASON },
  dislike: { disabled: true, disabledReason: RATING_OFF_REASON },
}
function AttachmentsScene({ fileDeleted, ratingOff }: { fileDeleted: boolean; ratingOff: boolean }) {
  const demo = useAgentDemo({
    ...demoScene('c1', {
      messages: [
        {
          role: 'user',
          content: '幫我比對待辦清單和排程規則，標出衝突。',
          attachments: [
            { id: 'm1', label: 'sprint-42-backlog.csv' },
            { id: 'm2', label: '排程規則.md', disabled: fileDeleted, disabledReason: fileDeleted ? FILE_DELETED_REASON : undefined },
          ],
        },
        {
          role: 'agent',
          content: '兩項任務都排在週五凌晨。加上值班表後，我可以再確認誰能接手。',
          copyText: '兩項任務都排在週五凌晨。加上值班表後，我可以再確認誰能接手。',
        },
      ],
    }),
    attachments: [
      { id: 'a1', label: 'sprint-42-backlog.csv' },
      { id: 'a2', label: '排程規則.md' },
      { id: 'a3', label: 'oncall-規範.pdf' },
      { id: 'a4', label: '客訴-2026Q3.xlsx' },
      { id: 'a5', label: '值班表-9月.csv' },
    ],
  })
  return (
    <PanelFrame>
      {({ close }) => (
        <AgentPanel onClose={close}>
          <AgentPanelHeader {...demo.header} onClose={close} />
          {demo.messages.some((message) => message.attachments?.length) ? (
            <AgentConversation>
              {demo.messages.map((message) => (
                <AgentMessage
                  key={message.id}
                  role={message.role}
                  attachments={message.attachments}
                  onAttachmentClick={(attachment) => toast({ title: `開啟「${attachment.label}」` })}
                  toolbar={message.copyText !== undefined ? <AgentToolbar {...toolbarActions(message.copyText)} actionStates={ratingOff ? RATING_OFF_STATES : undefined} /> : undefined}
                >
                  {message.content}
                </AgentMessage>
              ))}
            </AgentConversation>
          ) : <DemoConversation messages={demo.messages} />}
          <AgentPromptInput {...demo.prompt} />
        </AgentPanel>
      )}
    </PanelFrame>
  )
}

/** 已送出的附件可點選查看，這裡用通知模擬開啟。輸入盒內的附件還能移除，展開剩餘附件即可逐一處理。檔案被擁有者刪除後，附件留在訊息裡，停用並說明原因。工作區關閉評分時，讚與倒讚也這樣處理，複製仍可使用。 */
export const Attachments: StoryObj<{ fileDeleted: boolean; ratingOff: boolean }> = {
  name: '附件:氣泡內與輸入盒溢出',
  args: { fileDeleted: false, ratingOff: false },
  argTypes: {
    fileDeleted: { name: '排程規則已被刪除', control: 'boolean' },
    ratingOff: { name: '評分已關閉', control: 'boolean' },
  },
  parameters: { controls: { include: ['排程規則已被刪除', '評分已關閉'] } },
  // 換一種狀態就重新掛載:示範對話的初始訊息只讀一次
  render: ({ fileDeleted, ratingOff }) => <AttachmentsScene key={`${fileDeleted}|${ratingOff}`} fileDeleted={fileDeleted} ratingOff={ratingOff} />,
}

// 個別停用並說明原因(2026-12-04,BL-185;下游回報「讚 / 倒讚、AI 附件標籤、名片的 Chat / 通話 / View more 不能單獨停用或加提示」;
// 規則 keyboard-model-canonical.md「單獨的按鈕與 assist chip」)。閘 scripts/gates/browser/disabled-reason-invariant.mjs BTN-* / CHIP-*。
const CHURN_REPLY = '第三季流失 18 家客戶，其中 11 家在續約前一週提出客訴。營收報表已刪除，這份統計只用了客戶名單。'
// 只供量測(disabled-reason-invariant.mjs 量停用的評分鈕與附件):讀者在「附件:氣泡內與輸入盒溢出」切換「評分已關閉」與「排程規則已被刪除」
export const DisabledWithReason: Story = {
  name: '停用評分與失效附件(說明原因)',
  tags: ['test-only'],
  parameters: {
    docs: {
      description: {
        story:
          '用 Tab 移到評分鈕和已刪除的報表，可讀到停用原因。複製回覆和開啟另一份附件仍可使用。',
      },
    },
  },
  render: function DisabledWithReasonStory() {
    // 畫面上的一問一答就是目前這一段對話:標題與「+」照它走(空的才是「新對話」、「+」停用;agent-panel.spec.md「新對話停用」)
    const demo = useAgentDemo({
      ...demoScene('c2', {
        title: '第三季流失客戶',
        messages: [
          {
            role: 'user',
            content: '比對這兩份資料，找出第三季流失的客戶。',
            attachments: [
              { id: 'q3-revenue', label: 'Q3-營收報表.xlsx', disabled: true, disabledReason: FILE_DELETED_REASON },
              { id: 'customers', label: '客戶名單.csv' },
            ],
          },
          { role: 'agent', content: CHURN_REPLY, copyText: CHURN_REPLY },
        ],
      }),
    })
    return (
      <PanelFrame>
        {({ close }) => (
          <AgentPanel onClose={close}>
            <AgentPanelHeader {...demo.header} onClose={close} />
            {demo.empty ? <DemoConversation messages={demo.messages} /> : (
              <AgentConversation>
                {demo.messages.map((message) => (
                  <AgentMessage
                    key={message.id}
                    role={message.role}
                    attachments={message.attachments}
                    onAttachmentClick={(attachment) => toast({ title: `開啟「${attachment.label}」` })}
                    toolbar={message.copyText === undefined ? undefined : (
                      <AgentToolbar
                        onCopy={() => toast({ title: '已複製回覆' })}
                        onLike={() => toast({ title: '已送出評分' })}
                        onDislike={() => toast({ title: '已送出評分' })}
                        actionStates={RATING_OFF_STATES}
                      />
                    )}
                  >
                    {message.content}
                  </AgentMessage>
                ))}
              </AgentConversation>
            )}
            <AgentPromptInput {...demo.prompt} />
          </AgentPanel>
        )}
      </PanelFrame>
    )
  },
}

/** 「回覆內文」那一則複製時放進剪貼簿的字(段落、清單、引用照順序換行) */
const RELEASE_CHECK_REPLY = [
  '週四 20:00 可以如期發出，但得先調整內容。',
  '・設計組已交付兩版封面',
  '・離線模式仍在測試',
  '・翻譯組週三中午截稿',
  '要趕上截稿時間，建議依序處理。',
  '1. 把離線模式移到下一期',
  '2. 選定封面圖',
  '3. 週三上午送交翻譯',
  '測試負責人 Alan 在 #release 說「離線模式最快週五才能驗完。」',
  '要我先移出離線模式那一段嗎？',
].join('\n')

/** 最新回覆可直接複製。要複製上一則，移到那則回覆或按 Tab 聚焦。標題若被截斷，滑過可讀全文。 */
export const ReplyProse: Story = {
  name: '回覆內文:段落、清單與引用',
  render: function ReplyProseStory() {
    const demo = useAgentDemo({
      ...demoScene('c2', {
        title: 'Sprint 24 發布公告與翻譯時程確認（含離線模式測試與封面選擇）',
        messages: [
          { role: 'user', content: 'Sprint 24 公告預計何時發布？' },
          { role: 'agent', content: '週四晚上八點。', copyText: '週四晚上八點。' },
          { role: 'user', content: '能如期發出嗎？' },
          {
            role: 'agent',
            content: (
              <>
                <p>週四 20:00 可以如期發出，但得先調整內容。</p>
                <ul>
                  <li>設計組已交付兩版封面</li>
                  <li>離線模式仍在測試</li>
                  <li>翻譯組週三中午截稿</li>
                </ul>
                <p>要趕上截稿時間，建議依序處理。</p>
                <ol>
                  <li>把離線模式移到下一期</li>
                  <li>選定封面圖</li>
                  <li>週三上午送交翻譯</li>
                </ol>
                <blockquote>
                  <p>測試負責人 Alan 在 #release 說「離線模式最快週五才能驗完。」</p>
                </blockquote>
                <p>要我先移出離線模式那一段嗎？</p>
              </>
            ),
            copyText: RELEASE_CHECK_REPLY,
          },
        ],
      }),
    })
    return (
      <PanelFrame>
        {({ close }) => (
          <AgentPanel onClose={close}>
            <AgentPanelHeader {...demo.header} onClose={close} />
            <DemoConversation messages={demo.messages} />
            <AgentPromptInput {...demo.prompt} />
          </AgentPanel>
        )}
      </PanelFrame>
    )
  },
}

/** 輸入關鍵字尋找對話。用上下鍵選取結果，游標在字尾時按向右鍵，就能改名或刪除。 */
// 只供量測(hover-reveal、overlay-story-contract、virtual-cursor 三支檢查與視覺標準圖要一打開就看得到歷史浮層):讀者在「任務助理完整對話」點標題打開,或切換「進來就展開歷史」
export const HistoryOpen: Story = {
  name: '歷史浮層開啟',
  tags: ['test-only'],
  // 預設開啟的浮層快照在 Autodocs 各自進 iframe(story-rules「預設開啟的模態浮層 story」):浮層 portal 到 body,
  // 與同一份 docs 文件裡其他 story 共用 body;2026-09-10 實測 Storybook docs 生命週期競態會把整頁 docs 留成殭屍,
  // 這個浮層就飄到別的 story 的左上角。隔離後它與錨點同屬一份 Document,殭屍也帶不走它(第二道防線;第一道在 storybook-config 的 docs.renderer)。
  parameters: { docs: { story: openOverlayDocsStory('560px') } },
  render: function HistoryOpenStory() {
    const demo = useAgentDemo({
      ...demoScene('c1', {
        messages: [{ role: 'agent', content: '已讀取這週的 48 筆待辦，正在比對排程。' }],
      }),
    })
    return (
      <PanelFrame>
        {({ close }) => (
          <AgentPanel onClose={close}>
            <AgentPanelHeader {...demo.header} defaultHistoryOpen onClose={close} />
            <DemoConversation messages={demo.messages} />
            <AgentPromptInput {...demo.prompt} />
          </AgentPanel>
        )}
      </PanelFrame>
    )
  },
}

/** 送出第一則訊息後，右上方的「新對話」才可使用。 */
// 只供量測(header-first-gap、scroll-area-tab-stop 量空狀態):讀者在「任務助理完整對話」按「+」
export const NewConversation: Story = {
  name: '新對話(空狀態)',
  tags: ['test-only'],
  render: function NewConversationStory() {
    const demo = useAgentDemo({ sessions: BASE_SESSIONS, startEmpty: true })
    return (
      <PanelFrame>
        {({ close }) => (
          <AgentPanel onClose={close}>
            <AgentPanelHeader {...demo.header} onClose={close} />
            <DemoConversation messages={demo.messages} />
            <AgentPromptInput {...demo.prompt} />
          </AgentPanel>
        )}
      </PanelFrame>
    )
  },
}

const THREE_QUESTIONS: AgentDecisionQuestion[] = [
  {
    id: 'tone',
    label: '公告要用哪種語氣?',
    options: [
      { value: 'formal', label: '正式版', description: '用完整書面語交代變更' },
      { value: 'casual', label: '輕鬆版', description: '用口語短句介紹新功能' },
    ],
  },
  {
    id: 'when',
    label: '公告什麼時候發布?',
    options: [
      { value: 'now', label: '立即', description: '合併後馬上發' },
      { value: 'tonight', label: '今晚 20:00', description: '避開上班尖峰' },
      { value: 'tomorrow', label: '明早 09:00', description: '跟每日站會一起' },
    ],
  },
  {
    id: 'channels',
    label: '公告要同步到哪些管道?',
    multiSelect: true,
    options: [
      { value: 'slack', label: 'Slack', description: '在 #general 即時討論' },
      { value: 'email', label: '全員 Email', description: '寄到每位同事的信箱' },
      { value: 'notion', label: 'Notion 公告頁', description: '長期查閱' },
    ],
  },
]

/** 選填題(`optional`):不答也能前進(送出值是空字串);題目後由元件接「(選填)」(題目文字本身不寫,agent-decision-card.spec.md Header 條)。三題各示範一種:
 *  1. 單選、預選建議解 —— 一打開就有選取,footer 左側的「清除選取」一打開就在(OpenSnapshot:M15 不留只有點了才看得到的狀態);
 *     按了清掉答案、鈕消失,再選又出現;
 *  2. 單選、不預選(署名 = 稱謂類,產題守則 8 例外)—— 沒選時沒有鈕,選了之後才出現;
 *  3. 複選 —— 方框本來就能逐一取消,沒有「清除選取」;一項都不勾照常送出。
 *  題目與選項是 AI 依產題守則擬的(user 10-30 只提了「選填單選 + 清除」,沒有指定範例內容)。 */
const OPTIONAL_QUESTIONS: AgentDecisionQuestion[] = [
  {
    id: 'cover',
    label: '公告要附哪張封面圖?',
    optional: true,
    options: [
      { value: 'screenshot', label: '新版首頁截圖', description: '直接看到改版後的樣子' },
      { value: 'keyvisual', label: '活動主視覺', description: '跟行銷素材同一套' },
    ],
  },
  {
    id: 'signature',
    label: '公告要用誰的名義署名?',
    optional: true,
    noDefault: true,
    options: [
      { value: 'team', label: '產品團隊', description: '以部門名義發出' },
      { value: 'cpo', label: '王小明', description: '以產品長個人名義發出' },
    ],
  },
  {
    id: 'mentions',
    label: '公告要標記哪些組?',
    optional: true,
    multiSelect: true,
    options: [
      { value: 'support', label: '@客服組', description: '先準備客人會問的問題' },
      { value: 'sales', label: '@業務組', description: '主動通知大客戶' },
      { value: 'design', label: '@設計組', description: '確認截圖與主視覺' },
    ],
  },
]

/** 決策卡:送出 → 卡片收起、答案以決策回執記進對話;取消(標題列 × / 焦點在卡裡按 Esc)→ 卡片收起、對話記一行取消、沒有任何答案,
 *  焦點回輸入框(代理停下等下一則訊息;接 AI 的產品端在這裡把 `agentDecisionCancelMessage` 交給 AI,範例沒有接 AI)。 */
function DecisionCardScene({ questions, intro }: { questions: AgentDecisionQuestion[]; intro: string }) {
  const demo = useAgentDemo({ ...demoScene('c2', { messages: [{ role: 'agent', content: intro }] }) })
  const [asking, setAsking] = React.useState(true)
  const answer = (answers: Record<string, string>) => {
    setAsking(false)
    demo.addMessages([decisionReceipt(questions, answers)])
  }
  const cancel = () => {
    setAsking(false)
    demo.addMessages([decisionCancelReceipt()])
  }
  return (
    <PanelFrame>
      {({ close }) => (
        <AgentPanel onClose={close}>
          <AgentPanelHeader {...demo.header} onClose={close} />
          <DemoConversation messages={demo.messages} />
          <div className="relative">
            <AgentPromptInput {...demo.prompt} />
            {asking && <AgentDecisionCard questions={questions} onSubmit={answer} onCancel={cancel} />}
          </div>
        </AgentPanel>
      )}
    </PanelFrame>
  )
}

const renderDecisionCard = () => <DecisionCardScene questions={THREE_QUESTIONS} intro="公告有兩版。請選擇語氣、發布時間和管道，我再排程。" />

const renderOptionalDecisionCard = () => <DecisionCardScene questions={OPTIONAL_QUESTIONS} intro="封面、署名和要標記的組別都可以調整。留空就沿用草稿。" />

/** 回上一題修改答案，再送出核對三題的回執。第三題一項都沒勾就送出，卡片留在那一題並提示。按 × 或在卡內按 Esc 則只會記錄取消。只問一題時，選好就能直接送出。打開「題目可以不回答」後，清除預選的封面也能按「下一題」，選「其他」仍要填寫內容。 */
export const DecisionCardOpen: StoryObj<{ optional: boolean }> = {
  name: '決策卡三題步進',
  args: { optional: false },
  argTypes: { optional: { name: '題目可以不回答', control: 'boolean' } },
  parameters: { controls: { include: ['題目可以不回答'] }, docs: { previewGroup: '三題決策卡' } },
  // 換題目就重新掛載,從第一題開始
  render: ({ optional }) => <React.Fragment key={String(optional)}>{optional ? renderOptionalDecisionCard() : renderDecisionCard()}</React.Fragment>,
}

/** 只有一題時，選好答案就能直接送出。 */
// 只供量測(agent-decision-card-clear、agent-decision-card-validation、layout-body-edges、overlay-header-title-area 量單題的卡):讀者看「決策卡三題步進」
export const DecisionCardSingle: Story = {
  name: '決策卡單題',
  tags: ['test-only'],
  render: () => <DecisionCardScene questions={[THREE_QUESTIONS[0]]} intro="兩版公告內容相同，選好語氣就能定稿。" />,
}

// 只供量測(agent-decision-card-clear、radio-group-tab-stop 量選填題的卡):讀者在「決策卡三題步進」打開「題目可以不回答」
export const DecisionCardOptional: Story = {
  name: '決策卡選填題',
  tags: ['test-only'],
  render: renderOptionalDecisionCard,
}

/** 最後一題尚未勾選管道。勾選一項再送出，或者回第一題選「其他」並清空文字，試試另一種錯誤。 */
// 只供量測(layout-body-edges 量兩種錯誤訊息都出現的卡):讀者在「決策卡三題步進」第三題不勾就送出
export const DecisionCardErrors: Story = {
  name: '決策卡錯誤狀態',
  tags: ['test-only'],
  parameters: { docs: { previewGroup: '三題決策卡' } },
  render: renderDecisionCard,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // 只在決策卡裡找(輸入盒也有一顆「送出」):卡片根 = 標題列 ×(名字「取消」,整張卡唯一一顆)所在的 role="group"
    const card = () => within(canvas.getByRole('button', { name: '取消' }).closest('[role="group"]') as HTMLElement)
    const otherInput = () => card().getByRole('textbox', { name: '其他（自由輸入）' })
    // 錯誤訊息要「看得見」:等元素本身變成看得見,不在單一時間點斷言(M32 第四題)。面板與卡片進場都是 fade-in-0(第 0 格 opacity 0),
    // 機器忙、第一個影格還沒畫出來時 play 已經走到這裡 → 祖先 opacity 還是 0,單點斷言假紅(CI 24408a62 layout-body-edges 第 0 片 @lg;
    // 動畫停在第 0 格可穩定重現同一句「Received element is not visible」)。上限只是「等不到」的界線,動畫一直不動照樣紅
    const errorShown = (text: string) => waitFor(() => expect(card().getByText(text)).toBeVisible(), { timeout: 5000 })
    // 第 1 題:按下「其他」輸入格 = 選中「其他」;文字留空就按「下一題」
    await userEvent.click(otherInput())
    await userEvent.click(card().getByRole('button', { name: '下一題' }))
    await errorShown('請輸入其他選項')
    // 填好就前進;第 2 題用預選的建議解
    await userEvent.type(otherInput(), '比照上次改版公告')
    await userEvent.click(card().getByRole('button', { name: '下一題' }))
    await card().findByText('2 / 3')
    await userEvent.click(card().getByRole('button', { name: '下一題' }))
    // 第 3 題(複選):一項都沒勾就按「送出」
    await card().findByText('3 / 3')
    await userEvent.click(card().getByRole('button', { name: '送出' }))
    await errorShown('請至少選擇一個選項')
  },
}

/** 必答的署名題:署名 = 身分稱謂類,單選不預選建議解(產題守則 8 例外 `noDefault`),沒有「(建議)」、一個都沒選,後果寫進描述;
 *  沒選就按「送出」會出現「請選擇一個選項」、焦點去第一個圓(閘 agent-decision-card-validation-invariant 的不預選那一路)。
 *  與「決策卡選填題」第 2 題同一類,差在這題必答。 */
const SIGNATURE_QUESTION: AgentDecisionQuestion = {
  id: 'signature',
  label: '公告要用誰的名義發出?',
  noDefault: true,
  options: [
    { value: 'team', label: '產品團隊', description: '以部門名義發出,不需要個人同意' },
    { value: 'cpo', label: '王小明', description: '以產品長個人名義發出,發出後就掛在他名下' },
  ],
}

/** 署名關係到誰為公告負責，交由使用者指定。未選擇就按「送出」會提示必填。 */
// 只供量測(agent-decision-card-validation-invariant.mjs 量不預選的必答單選):讀者在「決策卡三題步進」打開「題目可以不回答」看第二題,判準在設計原則「決策卡出題守則」
export const DecisionCardNoDefault: Story = {
  name: '決策卡不預選單選',
  tags: ['test-only'],
  render: () => (
    <DecisionCardScene
      questions={[SIGNATURE_QUESTION]}
      intro="公告已經定稿。請確認要由誰署名負責。"
    />
  ),
}

// 拖拉寬度:user 2026-09-02 23:14「我覺得你可以把 AI agent 拖拉寬度的範例刪掉」→ 讀者版不放(稽核 H09;原本 2026-09-04 AI 以
// 「四個公開 prop 零 story 覆蓋」自己補回,docs 還寫成「一度被刪成假宣稱」)。width / onWidthChange / onWidthCommit / resizable 的覆蓋
// 改住這個 test-only 夾具(story-rules「Technical probe visibility」:不進側欄與 Autodocs,仍在 index / 直連 / 閘):
// 左緣把手 360–640(產品沒設時的預設範圍),鍵盤 ←/→ 每次 16;`onWidthCommit` 只在一次調整結束時發(拖曳放開且有位移、鍵盤每按一下;只點一下把手不發)。
// 輸入盒帶四個附件,是 scripts/gates/browser/tag-overflow-room-invariant.mjs 量「寬度改了,+N 跟著重算」的那一格。
export const ResizableWidth: Story = {
  name: '拖拉寬度',
  tags: ['test-only'],
  render: function ResizableStory() {
    const [width, setWidth] = React.useState(400)
    const [committed, setCommitted] = React.useState(400)
    const demo = useAgentDemo({
      ...demoScene('c1', {
        messages: [{ role: 'agent', content: '面板寬度 360 起跳、640 封頂;只點一下把手不算調整。' }],
      }),
      attachments: [
        { id: 'a1', label: 'sprint-42-backlog.csv' },
        { id: 'a2', label: '排程規則.md' },
        { id: 'a3', label: 'oncall-規範.pdf' },
        { id: 'a4', label: '客訴-2026Q3.xlsx' },
      ],
    })
    return (
      <PanelFrame>
        {({ close }) => (
          <AgentPanel width={width} onWidthChange={setWidth} onWidthCommit={setCommitted} data-committed-width={committed} onClose={close}>
            <AgentPanelHeader {...demo.header} onClose={close} />
            <DemoConversation messages={demo.messages} />
            <AgentPromptInput {...demo.prompt} />
          </AgentPanel>
        )}
      </PanelFrame>
    )
  },
}

// 2026-10-14:「窄畫布:蓋板與遮罩」(OverlayOnNarrowStage,把容器釘在 880 演「容器 < 960 → 蓋板」)退場 ——
// 960 門檻被 user 2026-10-14 規格取代(app-shell.spec.md「版面規則」;D:30 清單 #21):AI agent 何時變浮層由 AppShell 用各區最小寬現算。
// 浮層、遮罩、點遮罩關閉的可截圖狀態改住 AppShell 展示「任務助理放不下時 — 右側浮層」(M15),機械閘 scripts/gates/browser/app-shell-layout-invariant.mjs。

/** 入口鈕那一則的代理是否在思考(送出問題 → 思考;6 秒後轉招喚) */
const FabThinkingContext = React.createContext(false)

/** 入口鈕那一則的代理回覆:跟著「在不在思考」換字 */
function FabReply() {
  const thinking = React.useContext(FabThinkingContext)
  return <>{thinking ? '正在比對上週訂單…' : '上週有兩筆訂單的實收金額低於發票金額，兩筆都在結帳後收到部分退款。'}</>
}

/** 開啟面板，送出預填問題後立即關閉。入口鈕會繼續顯示處理狀態，六秒後提醒你查看回覆。拖到右緣可縮小按鈕。 */
export const Fab: Story = {
  name: '入口鈕',
  render: function FabStory() {
    const [agentState, setAgentState] = React.useState<AgentLogoState>('attract')
    const timer = React.useRef<number | null>(null)
    const demo = useAgentDemo({
      ...demoScene('c1', {
        title: '訂單異常排查',
        messages: [
          { role: 'user', content: '幫我查上週哪幾張訂單金額異常' },
          { role: 'agent', content: <FabReply /> },
        ],
      }),
      draft: '幫我再核對這兩筆訂單的退款紀錄。',
    })
    const askAgent = () => {
      if (timer.current) window.clearTimeout(timer.current)
      demo.prompt.onValueChange('')
      setAgentState('think')
      timer.current = window.setTimeout(() => setAgentState('attract'), 6000)
    }
    React.useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current) }, [])
    return (
      <FabThinkingContext.Provider value={agentState === 'think'}>
        <div className="relative flex h-dvh bg-canvas">
          {/* 整頁主內容區沒有頁首 = 本身就是 body(layoutSpace.spec.md 規則 2「沒有頁首的內容區本身就是 body」):宣告 data-layout-body、
              底由容器自判 —— 最後是帶分頁列的表格(分頁列標 control-row)→ tight(規則 4 表第 1 列,BL-082);
              頂:第一個是有框的表格 → loose(規則 2 表第 1 列),也由容器自判(BL-082,2026-12-04 起;修前這裡覆寫上內距) */}
          <div data-layout-body="fill" className="flex min-h-0 min-w-0 flex-1 flex-col px-[var(--layout-space-loose)]">
            <DataTable
              columns={orderColumns}
              data={ORDER_ROWS}
              maxHeight="100%"
              pagination={{ pageSize: 20, pageSizeOptions: [10, 20, 50], showTotal: true }}
              getRowId={(row) => row.id}
            />
          </div>
          <AgentPanelDock defaultOpen={false} logoState={agentState}>
            {({ close, logoState }) => (
              <AgentPanel onClose={close}>
                <AgentPanelHeader {...demo.header} logoState={logoState} onClose={close} />
                <DemoConversation messages={demo.messages} />
                <AgentPromptInput {...demo.prompt} onSubmit={askAgent} />
              </AgentPanel>
            )}
          </AgentPanelDock>
        </div>
        <Toaster />
      </FabThinkingContext.Provider>
    )
  },
}

/** 按「思考 3 秒」觀察標誌加速旋轉，然後減速停回原位。 */
// 只供量測(agent-logo-continuity-invariant.mjs 逐格量起步與減速):讀者在「入口鈕」送出問題看同一段動作,三種狀態在設計規格「入口鈕:位置與狀態」
export const LogoThinkStop: Story = {
  name: '標誌:思考起步與減速停止',
  tags: ['test-only'],
  render: function LogoThinkStopStory() {
    const [state, setState] = React.useState<'still' | 'think'>('still')
    const timer = React.useRef<number | null>(null)
    const start = () => {
      if (timer.current) window.clearTimeout(timer.current)
      setState('think')
      timer.current = window.setTimeout(() => setState('still'), 3000)
    }
    React.useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current) }, [])
    return (
      // 標誌 ↔ 驅動它的按鈕 = tight(控件 → 它驅動的畫面,layoutSpace.spec.md 規則 3)。
      // 原本按鈕旁還有一行「目前:思考中(等速)/ 靜止」讀數、標誌的讀屏名稱是程式值 still / think —— 讀者範例不放除錯讀數,名稱用人話(稽核 L030)
      // @layout-space-magic-ok: 全螢幕版面(meta layout fullscreen)沒有 Storybook 外距,單獨展示標誌的這一則自己留 48px 畫布邊,也容下招喚態外擴的漣漪 —— 畫布留白,不是元素間距;規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值)
      <div className="flex items-center gap-[var(--layout-space-tight)] p-12">
        <AgentLogo state={state} size={72} label={state === 'think' ? '智慧代理(思考中)' : '智慧代理'} />
        <Button variant="tertiary" size="sm" onClick={start}>思考 3 秒</Button>
      </div>
    )
  },
}

/* ═══════════════════════════════════════════════════════════════════════════
   整頁情境(假資料)—— 專案任務頁(AppShell 主內容:page header + tabs)/ 任務對話框 / 確認框 / 代理欄
   規則(story-rules.md「整頁情境」):畫布裡只准 DS 元件 + 真實業務內容。
   舞台 = AppShell 主內容的樣子(2026-09-09 user:「拿 app shell 中間那塊內容的樣式來呈現…把 title 拿掉改成帶有
   tabs 的 header…header 的 title 就是這個專案的標題」):header 消費 `PageHeader`(ChromeHeader + tabsSlot,
   header-canonical W1–W6;`app-shell.stories.tsx#PrimarySidebarWithTabs` 同款)、tabs = 所有任務 / 我的任務(各有自己的
   URL)、tab 內是 action-bar 靠右對齊 toolbar(左 search / 右 ops,primary「新增任務」在業務層最右;
   `data-table.stories.tsx#WithBulkActions` 同款)+ DataTable;標題欄 = DS url 欄位同一支 primitive
   (`<LinkInput mode="view">`,與表頭齊 —— 2026-09-09 user 抓到 Button link 自帶內距把網址推歪)。
   有 URL 的 modal 傳送到「舞台」(並排時代理不被蓋),沒有 URL 的確認框傳送到「畫布」(蓋住一切含代理)。
   浮層態下從代理導向舞台 → 代理收成入口鈕、舞台顯示目標(v14 條 B,2026-09-09 user 推翻 AI 推導;2026-10-14 D:23 保留)。
   代理在這則示意裡不在 AppShell 裡,「只算自己」(D:30 清單 N14):舞台最小寬 600(`hostMinWidth`)+ 面板最小 360 放不下時變浮層,沒有固定門檻。
   閘:`scripts/gates/browser/agent-url-registry-demo-invariant.mjs`(S0–S9,兩個並排寬度 + 一個浮層寬度)。
   ═══════════════════════════════════════════════════════════════════════════ */
type TaskStatus = 'todo' | 'doing' | 'done'
type Task = { id: string; num: number; title: string; assignee: string; status: TaskStatus; due: string }
type TaskDraft = Omit<Task, 'id' | 'num'>
const STATUS_OPTIONS: SelectOption[] = [
  { value: 'todo', label: '待處理' },
  { value: 'doing', label: '進行中' },
  { value: 'done', label: '完成' },
]
const statusLabel = (status: TaskStatus) => STATUS_OPTIONS.find((o) => o.value === status)?.label ?? status
// 照片走照片名冊(同一個人全 DS 同一張臉);已選值也要傳這裡的物件,字串只會顯示縮寫(person-display.tsx toPersonData)
const PEOPLE: PersonData[] = [demoPersonData('Betty Wu', 48), demoPersonData('Alan Chen', 48), demoPersonData('Ada Chen', 48)]
const personByName = (name: string) => PEOPLE.find((p) => p.name === name) ?? null
const personName = (p: PersonValue) => (typeof p === 'string' ? p : p.name)
/** 目前登入的人 ——「我的任務」= 指派給她的任務。 */
const CURRENT_USER = 'Betty Wu'
const PROJECT = '/projects/8821'
const PROJECT_TITLE = '結帳流程改版'
/**
 * header 的兩個 tab,各有自己的 URL(user 2026-09-09:「一個是『所有任務』…另一個『我的任務』,長相跟任務清單
 * 很像,只是篩成自己的」);tab 的 URL 是同一頁的子路徑,tab 只切視圖不切路由(tabs.spec.md「何時用」頁面內切換)。
 */
const ALL_TASKS = { value: 'all', label: '所有任務', url: `${PROJECT}/tasks` } as const
const MY_TASKS = { value: 'mine', label: '我的任務', url: `${PROJECT}/tasks/mine` } as const
const TASK_TABS = [ALL_TASKS, MY_TASKS] as const
type TaskTab = (typeof TASK_TABS)[number]
const NEW_TASK_URL = `${PROJECT}/tasks/new`
const taskUrl = (num: number) => `${PROJECT}/tasks/${num}`
const taskLabel = (t: Task) => `任務 #${t.num} ${t.title}`
// 截止日都落在工作日(2026-10-20 r1b 複核 D7:原本 09-12、09-19 是週六,同 AppShell 示範 ENG-1038 週日那一題;AGENTS.md mindset #4 真實業務場景)
const TASKS: Task[] = [
  { id: 't4821', num: 4821, title: '修正登入逾時', assignee: 'Betty Wu', status: 'todo', due: '2026-09-11' },
  { id: 't4830', num: 4830, title: '對帳批次逾時重試', assignee: 'Alan Chen', status: 'doing', due: '2026-09-15' },
  { id: 't4835', num: 4835, title: '支付失敗通知信', assignee: 'Betty Wu', status: 'todo', due: '2026-09-18' },
]

/**
 * 背景位置模式(Background location;user 2026-09-09:「若有來源頁面,則保留該頁面作為 Modal 的背景;
 * 若無來源頁面,則將 Modal 顯示於預先定義的預設背景頁面之上」)。
 * `url` = 網址列;`backgroundLocation` = 從哪個 tab 點開的(只有從頁面點開 modal 才有)。
 * 重新整理會丟掉它(等於直接以任務網址進入)→ 預設背景 = 所有任務。
 */
type Location = { url: string; backgroundLocation?: string }
type View = { tab: TaskTab; modal: null | { kind: 'task'; num: number } | { kind: 'new' } }
const tabByUrl = (url?: string) => TASK_TABS.find((t) => t.url === url)
const tabByValue = (value: string) => TASK_TABS.find((t) => t.value === value) ?? ALL_TASKS
function resolveView(loc: Location): View {
  const background = tabByUrl(loc.backgroundLocation) ?? ALL_TASKS
  if (loc.url === NEW_TASK_URL) return { tab: background, modal: { kind: 'new' } }
  const m = loc.url.match(/\/tasks\/(\d+)$/)
  if (m) return { tab: background, modal: { kind: 'task', num: Number(m[1]) } }
  return { tab: tabByUrl(loc.url) ?? ALL_TASKS, modal: null }
}

/**
 * 舞台 = 宿主區(容器 − 面板),長相 = AppShell 主內容(`app-shell.tsx`:header 在 `flex-shrink-0` 殼裡、
 * `<main>` landmark `flex-1 min-h-0 overflow-y-auto`、padding=0,內容照 layoutSpace 六條規則走)。
 * 帶 transform 讓有 URL 的 modal 用 `portalContainer` 傳送進來後 fixed 以它為準。
 * `<main tabIndex={-1}>` 同 AppShell skip-to-main:浮層態代理收成入口鈕、目標是頁面時,焦點交給這裡。
 * `main` 多了 `flex flex-col`:TabsContent 用 `flex-1` 撐滿,父層必須是 flex 才生效。真的 AppShell `<main>` 不是 flex,
 * 所以 app-shell.stories 的分頁內容改用 `h-full`(BL-354);這裡的舞台自己是 flex,維持 `flex-1`。
 */
function Stage({ stageRef, mainRef, header, children }: {
  stageRef: React.Ref<HTMLDivElement>
  mainRef: React.Ref<HTMLElement>
  header: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div ref={stageRef} className="relative flex min-w-0 flex-1 flex-col overflow-hidden bg-canvas" style={{ transform: 'translateZ(0)' }}>
      <div className="flex-shrink-0">{header}</div>
      <main ref={mainRef} id="demo-stage-main" tabIndex={-1} className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto focus-visible:focus-ring-inset">
        {children}
      </main>
    </div>
  )
}

/**
 * 一個 tab 的內容 = toolbar + DataTable。
 * - Toolbar:`data-table.spec.md`「十、與 Toolbar 的關係」—— DataTable 不內建 toolbar,外部用 action-bar 組合;
 *   `action-bar.spec.md`「二、標準結構」靠右對齊(標題已由 header 承載,左側是業務 search、按鈕靠右、primary 在業務層最右)。
 *   「新增任務」開的是**有網址的對話框**(欄位複雜的 create 走 Dialog,data-table.spec「Inline create row」明列可並存),
 *   所以家在 toolbar 的 primary,不是表格底部那條「點了就地編輯」的 inline create 列。
 *   幾何逐字同 `data-table.stories.tsx#WithBulkActions`:toolbar `px-loose py-tight`(自帶 py = tabs→toolbar、toolbar→table
 *   兩段 tight,layoutSpace 規則 2 / 3「toolbar → table 直接功能依賴」),table `mx-loose mb-loose`(規則 1B / 4)。
 * - 標題欄:DS url 欄位型別(`column-types.ts` `url` → `UrlCell` → `<LinkInput mode="view">`;view 態是裸 anchor,`naked` 只在 wrapper 路徑有意義)的同一支
 *   primitive 直接消費 —— `meta.linkLabel` 是欄位層級的固定字串,放不下每列不同的任務標題;naked view 零內距,
 *   文字左緣 = 表頭左緣(2026-09-09 user 抓到網址前面有一塊空 = Button link 自帶水平內距,那是自創、不是 DS 定義)。
 *   內部連結由頁面路由攔截(`onClickCapture` + preventDefault,SPA router 的 link interception),不走 anchor 預設的新分頁。
 */
function TaskListView({ tab, tasks, onOpen, onCreate }: {
  tab: TaskTab
  tasks: Task[]
  onOpen: (num: number) => void
  onCreate: () => void
}) {
  const [search, setSearch] = React.useState('')
  const rows = React.useMemo(() => {
    const scoped = tab.value === 'mine' ? tasks.filter((t) => t.assignee === CURRENT_USER) : tasks
    const q = search.trim().toLowerCase()
    return q ? scoped.filter((t) => t.title.toLowerCase().includes(q) || String(t.num).includes(q)) : scoped
  }, [tab, tasks, search])
  const columns = React.useMemo<DataTableColumnDef<Task>[]>(() => [
    { accessorKey: 'num', header: 'ID', cell: ({ row }) => `#${row.original.num}` },
    {
      accessorKey: 'title',
      header: '標題',
      cell: ({ row }) => <LinkInput mode="view" value={taskUrl(row.original.num)} label={row.original.title} />,
    },
    { accessorKey: 'assignee', header: '指派人' },
    { accessorKey: 'status', header: '狀態', cell: ({ row }) => statusLabel(row.original.status) },
    { accessorKey: 'due', header: '截止日' },
  ], [])
  const missing = noMatch('任務', search)
  const interceptInternalLink = (e: React.MouseEvent) => {
    const anchor = (e.target as Element).closest?.('a[href]')
    const m = anchor?.getAttribute('href')?.match(/\/tasks\/(\d+)$/)
    if (!m) return
    e.preventDefault()
    e.stopPropagation()
    onOpen(Number(m[1]))
  }
  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* 左搜尋 / 右操作的幾何住在 stories-helpers/scene/data-toolbar.tsx(搜尋框是唯一可壓縮項、下限 160px;2026-09-16) */}
      <DataToolbar data-demo-toolbar search={<Input size="sm" placeholder="搜尋任務" aria-label="搜尋任務" startIcon={Search} value={search} onChange={(e) => setSearch(e.target.value)} />}>
        <Button id="demo-new-task" variant="primary" size="sm" startIcon={Plus} onClick={onCreate}>新增任務</Button>
      </DataToolbar>
      <div className="mx-[var(--layout-space-loose)] mb-[var(--layout-space-loose)] min-h-0 flex-1" onClickCapture={interceptInternalLink}>
        <DataTable columns={columns} data={rows} maxHeight="100%" getRowId={(t) => t.id} aria-label={tab.label} emptyState={missing.emptyState} />
        <span role="status" className="sr-only">{rows.length === 0 ? missing.title : ''}</span>
      </div>
    </div>
  )
}

/**
 * 有 URL 的任務對話框:header **一行**(任務 id + 標題,或「新增任務」),header actions slot 放 icon-only 垃圾桶
 * (dialog.spec.md「Header actions slot」:`<Button variant="text" iconOnly>`;button.spec.md「danger prop」=
 * 按下去還會再跳確認 → 預設黑字);body 照 DS 表單版面放四個 Field;footer 只有取消(tertiary)與儲存(primary)。
 */
function TaskDialog({ task, portalContainer, confirmContainer, persistentElements, onSave, onCancel, onDelete, onCloseAutoFocus, onDirtyChange, initialDraft }: {
  task: Task | null
  portalContainer: HTMLElement
  /** 確認框傳送到畫布:蓋住一切含代理(同 ConfirmLeaveDialog) */
  confirmContainer: HTMLElement | null
  persistentElements: () => Element[]
  onSave: (draft: TaskDraft) => void
  onCancel: () => void
  onDelete?: () => void
  /** 關閉後焦點回到開啟它的元素(沒有 DialogTrigger 時 Radix 會落到 body;2026-09-09 Codex R13) */
  onCloseAutoFocus?: (e: Event) => void
  /** 草稿是否與已儲存的內容不同(宿主拿它決定內部導航要不要先問;關閉 / 卸載時回 false)。 */
  onDirtyChange: (dirty: boolean) => void
  /** 開啟時就帶著未儲存的修改(OpenSnapshot 用;M15)。 */
  initialDraft?: Partial<TaskDraft>
}) {
  const saved = React.useMemo<TaskDraft>(() => (task ? { title: task.title, assignee: task.assignee, status: task.status, due: task.due } : { title: '', assignee: '', status: 'todo', due: '' }), [task])
  // 表單走 useFormValidation(2026-10-01;form-validation.spec.md 可執行層):改過的欄位第一下 Esc 回復、第二下才關對話框
  //(keyboard-model-canonical.md「焦點所在的控件自己那一層也算一層」;2026-10-01 前一下就關、打到一半的標題跟著丟掉)。
  // 比對基準 = 已儲存的內容(saved);OpenSnapshot 帶進來的未儲存修改(initialDraft)掛上後逐格寫入,所以一開就是 dirty。
  const [discardOpen, setDiscardOpen] = React.useState(false)
  const form = useFormValidation({
    initialValues: saved,
    intent: task ? 'update' : 'create',
    validate: { title: (v) => (String(v).trim() ? undefined : '標題必填') },
    // 送出成功 → Toast(form-validation.spec.md「Submit 成功宣告」;user 2026-10-01 逐字「…然後送出成功跳提示」,文案是 AI 依 toast.spec 句型擬的),
    // 再交給宿主存檔並關掉對話框(onSave → closeModal)
    onSubmit: (draft) => {
      toast({ variant: 'success', title: task ? '任務已儲存' : '任務已建立' })
      onSave({ ...draft, title: draft.title.trim() })
    },
  })
  const { setFieldValue, isDirty: dirty } = form
  React.useEffect(() => {
    for (const [key, value] of Object.entries(initialDraft ?? {})) setFieldValue(key as keyof TaskDraft, value)
    // 只在掛上時套一次(OpenSnapshot 的初始草稿)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 掛上時套一次 OpenSnapshot 初始草稿(M15),依賴刻意留空;68d7860d 加,2026-10-14 複查
  }, [])
  React.useEffect(() => { onDirtyChange(dirty) }, [dirty, onDirtyChange])
  React.useEffect(() => () => onDirtyChange(false), [onDirtyChange])
  return (
    <Dialog open onOpenChange={(open) => { if (open) return; if (dirty) setDiscardOpen(true); else onCancel() }} persistentElements={persistentElements}>
      {/* 寬 = 預設 md:四個欄位疊成一欄(dialog.spec.md「寬度檔位」) */}
      <DialogContent height="hug" portalContainer={portalContainer} aria-describedby={undefined} onCloseAutoFocus={onCloseAutoFocus}>
        <DialogHeader
          actions={task && onDelete
            ? <Button id="demo-task-delete" variant="text" iconOnly size="sm" startIcon={Trash2} aria-label="刪除任務" onClick={onDelete} />
            : undefined}
        >
          <DialogTitle>{task ? taskLabel(task) : '新增任務'}</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <div className="flex flex-col gap-[var(--layout-space-loose)]">
            <Field required id="demo-task-title" invalid={!!form.errors.title}>
              <FieldLabel>標題</FieldLabel>
              <Input {...form.getInputProps('title')} placeholder="例:修正登入逾時" />
              <FieldError>{form.errors.title}</FieldError>
            </Field>
            <Field>
              <FieldLabel>指派人</FieldLabel>
              <PeoplePicker aria-label="指派人" value={personByName(form.values.assignee)} people={PEOPLE} onChange={(v) => setFieldValue('assignee', v[0] ? personName(v[0]) : '')} />
            </Field>
            <Field>
              <FieldLabel>狀態</FieldLabel>
              <Select aria-label="狀態" options={STATUS_OPTIONS} {...form.getInputProps('status')} />
            </Field>
            <Field>
              <FieldLabel>截止日</FieldLabel>
              <DatePicker aria-label="截止日" typeable {...form.getInputProps('due')} value={form.values.due || null} />
            </Field>
          </div>
        </DialogBody>
        <DialogFooter>
          <Button id="demo-task-cancel" variant="tertiary" onClick={onCancel}>取消</Button>
          {/* 停用照表單的送出狀態:新建不看填了沒、填對沒,一律可按、更新要有改動才可按(form-validation.spec.md「Submit Button 狀態」);標題空白由送出時的驗證報在欄位上(FieldError)。
              送出走 hook 的 handleSubmit(規則 7 / 8)。2026-10-07 起這裡寫成「標題空白就停用」並附一句「漂移棘輪已記這一筆」—— 棘輪其實沒有這一筆(稽核 H10) */}
          <Button id="demo-task-save" variant="primary" disabled={form.submitDisabled} loading={form.isSubmitting} onClick={() => void form.handleSubmit()}>儲存</Button>
        </DialogFooter>
        <DiscardChangesDialog open={discardOpen} onOpenChange={setDiscardOpen} onConfirm={onCancel} portalContainer={confirmContainer}>
          {task ? `${taskLabel(task)} 的修改還沒儲存,關閉會遺失這些修改。` : '「新增任務」填的內容還沒儲存,關閉會遺失這些內容。'}
        </DiscardChangesDialog>
      </DialogContent>
    </Dialog>
  )
}

/** 沒有 URL 的確認框:一般 modal(不傳 persistentElements),傳送到畫布,蓋住一切含代理(v14 條 A)。 */
/**
 * 沒有網址的刪除確認框:照 Dialog 規格的破壞性動作範本(dialog.stories「危險操作」/ dialog.spec「何時用」):
 * header 只放一行問句、body 說明是哪一筆與後果、footer 取消(tertiary)+ 刪除(primary danger)。
 * 2026-09-09 user 抓到:我把任務名稱塞進標題(兩行)、沒有 body、用 DialogDescription 硬撐 —— root cause 是沒照範本,自己拼。
 * 位置:遮罩蓋整張畫布(含代理,v14 條 A),框由 DS Dialog 自己置中於它被傳送進的容器 = 整個模擬視窗(dialog.tsx `left-1/2 top-1/2
 * -translate-x-1/2 -translate-y-1/2`,以帶 transform 的 `portalContainer` 為準)。**消費端不算位置**。
 * 2026-09-09 第二次 user 抓到:「他應該在整個模擬視窗中水平垂直置中才對吧?」—— 前一版我把第三批的「為何會偏移」解讀成
 * 「要對齊後面的任務對話框」,加了 `centerIn` 用 getBoundingClientRect 手算 `left` 蓋掉 DS 置中、推到舞台中心;那是我的推導,
 * 不是 user 說的,而且違反『置中是 Dialog 的事』這條 SSOT。任務對話框置中於舞台是並存面的定義(只蓋舞台、代理仍可用),
 * 確認框擋住整個視窗就置中於整個視窗;兩者中心差半個代理寬是設計結果,不是 bug。閘 S5 量確認框中心 = 視窗中心。
 */
function ConfirmDeleteDialog({ task, onCancel, onConfirm, portalContainer }: {
  task: Task; onCancel: () => void; onConfirm: () => void; portalContainer: HTMLElement
}) {
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onCancel() }}>
      <DialogContent width="sm" height="hug" portalContainer={portalContainer} aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>確定要刪除這個任務?</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <p className="text-body">{taskLabel(task)} 與它的留言、附件都會被永久刪除,無法復原。</p>
        </DialogBody>
        <DialogFooter>
          <Button id="demo-confirm-cancel" variant="tertiary" onClick={onCancel}>取消</Button>
          <Button id="demo-confirm-delete" variant="primary" danger startIcon={Trash2} onClick={onConfirm}>刪除</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/**
 * 沒有網址的「未存檔的修改」確認框(v14 推導表「窄螢幕,內部導航觸發沒有 URL 的未存檔確認框」三列;2026-09-29 補,待辦總帳 OE11):
 * 任務對話框裡改了還沒儲存,代理的內部連結要把宿主帶去別處 → 導航先停下來問。同一套破壞性動作範本(上方 ConfirmDeleteDialog):
 * header 一行問句、body 說是哪一筆與後果、footer 取消(tertiary)+ 不儲存並前往(primary danger —— 放棄修改是破壞性的)。
 * 傳送到畫布、不傳 persistentElements:蓋住一切含代理(條 A);取消 → 留在原內容、代理照舊;確認 → 宿主完成導航
 * (並排代理維持開啟、浮層收成入口鈕,與其他從代理發起的導航同一條路)。
 */
function ConfirmLeaveDialog({ task, onStay, onLeave, portalContainer }: {
  task: Task; onStay: () => void; onLeave: () => void; portalContainer: HTMLElement
}) {
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onStay() }}>
      <DialogContent width="sm" height="hug" portalContainer={portalContainer} aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>要放棄未儲存的修改?</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <p className="text-body">{taskLabel(task)} 的修改還沒儲存,現在前往別處會遺失這些修改。</p>
        </DialogBody>
        <DialogFooter>
          <Button id="demo-leave-cancel" variant="tertiary" onClick={onStay}>取消</Button>
          <Button id="demo-leave-confirm" variant="primary" danger onClick={onLeave}>不儲存並前往</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/**
 * 示意舞台(AppShell 主內容的樣子)的最小寬(示意值;同 AppShell 展示的 Main 最小 600)。
 * 它不是任務表的寬:舞台比表窄時,表格在自己裡面水平捲(`../DataTable/data-table.spec.md`「Body viewport」)。
 */
const DEMO_STAGE_MIN_WIDTH = 600

function AgentColumn({ hostRef, open, onOpenChange, onModeChange, demo, persistentElements }: {
  hostRef: React.Ref<HTMLDivElement>
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 面板形態(並排 / 浮層)回報 —— 宿主用它決定「從代理導向舞台」時要不要收成入口鈕。 */
  onModeChange: (mode: AgentPanelMode) => void
  /** 代理的對話模型(stories-helpers/scene/agent-demo.tsx;所有代理範例同一支) */
  demo: ReturnType<typeof useAgentDemo>
  /** 浮層態仍要可用的宿主外節點(瀏覽器工具列)。 */
  persistentElements: () => Element[]
}) {
  return (
    // 面板必須是畫布 flex 的**直接子節點**(它量的是自己的父層),所以殼用 display:contents;
    // 這則示意不在 AppShell 裡:面板「只算自己」,舞台(宿主那一側)最小寬 600 由 `hostMinWidth` 告訴它(D:30 清單 N14)
    <div ref={hostRef} className="contents">
      <AgentPanelDock open={open} onOpenChange={onOpenChange} logoState="still">
        {({ close }) => (
          <AgentPanel hostMinWidth={DEMO_STAGE_MIN_WIDTH} persistentElements={persistentElements} onModeChange={onModeChange} onClose={close}>
            <AgentPanelHeader {...demo.header} onClose={close} />
            {/* 新對話空狀態 = 「新對話(空狀態)」範例同一套:招喚態標誌 + Empty(DemoConversation) */}
            <DemoConversation messages={demo.messages} />
            <AgentPromptInput {...demo.prompt} placeholder="問我或指派工作…" />
          </AgentPanel>
        )}
      </AgentPanelDock>
    </div>
  )
}

/**
 * 等目標出現、脫離 inert 再聚焦。代理收成入口鈕的那一刻,宿主還在浮層的抑制裡
 * (解除要跨一次 ResizeObserver 與 effect),這時 Dialog 的掛載自動聚焦與 `main.focus()` 都會落空。
 * 看 `inert` 解除的那一刻,不數影格:晚一點才真的關掉面板(先存檔、等伺服器回覆)也等得到。
 * 焦點停著的那一顆還看得到(已經被別的東西接走、或面板沒關、之後變寬並排)→ 不搶。
 */
function focusWhenOperable(resolve: () => HTMLElement | null) {
  const attempt = () => {
    const el = resolve()
    if (!el || el.closest('[inert]')) return
    observer.disconnect()
    const at = document.activeElement
    if (!at || at === document.body || el.contains(at) || !at.getClientRects().length) el.focus()
  }
  const observer = new MutationObserver(attempt)
  observer.observe(document.body, { subtree: true, childList: true, attributeFilter: ['inert'] })
  attempt()
}

/** 從代理發起、被「未存檔的修改」攔下來等確認的導航(v14 推導表:導航等待確認;取消留下、確認才走)。 */
type PendingNavigation = { navigate: () => void; target: 'page' | 'modal' }
/** OpenSnapshot 用的初始狀態(M15):一開場就停在指定網址、任務對話框帶著未儲存的修改、代理的內部連結已被攔下等確認。 */
type SceneInitial = { location: Location; taskDraft: Partial<TaskDraft>; pendingNavigation: 'mine' }

function UrlRegistryScene({ initial }: { initial?: SceneInitial }) {
  const [stage, setStage] = React.useState<HTMLDivElement | null>(null)
  const [canvas, setCanvas] = React.useState<HTMLDivElement | null>(null)
  const mainRef = React.useRef<HTMLElement | null>(null)
  const panelHostRef = React.useRef<HTMLDivElement | null>(null)
  const toolbarRef = React.useRef<HTMLDivElement | null>(null)
  /** 並存 modal 的保留集合:代理殼(面板或入口鈕)+ 瀏覽器工具列。 */
  const keepForDialog = React.useCallback(() => [panelHostRef.current, toolbarRef.current].filter((el): el is HTMLDivElement => !!el), [])
  /** 代理浮層的保留集合:瀏覽器工具列(面板自己由元件保留)。 */
  const keepForPanel = React.useCallback(() => [toolbarRef.current].filter((el): el is HTMLDivElement => !!el), [])
  const [tasks, setTasks] = React.useState<Task[]>(TASKS)
  const [confirmDelete, setConfirmDelete] = React.useState<Task | null>(null)
  const [agentOpen, setAgentOpen] = React.useState(true)
  /** 面板形態(並排 / 浮層),由 AgentPanel `onModeChange` 回報;量到之前是 null。 */
  const [agentMode, setAgentMode] = React.useState<AgentPanelMode | null>(null)
  const agentModeRef = React.useRef(agentMode)
  React.useInsertionEffect(() => { agentModeRef.current = agentMode })
  // 歷史堆疊合成一個 state,`go` 才是穩定的 callback(代理回覆裡的連結閉包會抓住它)
  const [nav, setNav] = React.useState<{ entries: Location[]; index: number }>({ entries: [initial?.location ?? { url: ALL_TASKS.url }], index: 0 })
  const navRef = React.useRef(nav)
  React.useInsertionEffect(() => { navRef.current = nav })
  const go = React.useCallback((next: Location) => setNav((n) => ({ entries: [...n.entries.slice(0, n.index + 1), next], index: n.index + 1 })), [])
  const back = React.useCallback(() => setNav((n) => ({ ...n, index: Math.max(0, n.index - 1) })), [])
  const forward = React.useCallback(() => setNav((n) => ({ ...n, index: Math.min(n.entries.length - 1, n.index + 1) })), [])
  const cur = nav.entries[nav.index]
  const view = resolveView(cur)
  /** 從「目前看得到的 tab」點開 modal:來源 tab 成為背景(已經在 modal 裡時沿用它的背景)。 */
  // 開啟 modal 的元素(表格裡的連結 / 新增任務 / 代理裡的連結):關閉後焦點回這裡;它若已不在畫面或被抑制,退回舞台 main
  const openerRef = React.useRef<HTMLElement | null>(null)
  const rememberOpener = () => { const el = document.activeElement; openerRef.current = el instanceof HTMLElement && el !== document.body ? el : null }
  const returnFocus = React.useCallback((e: Event) => {
    e.preventDefault()
    const el = openerRef.current
    // 開啟元素可能在已收成的代理面板裡(display:none,浮層讓位後):不可見或 .focus() 沒生效都退回舞台 main(Codex R14 反例)
    const visible = !!el && el.isConnected && el.getClientRects().length > 0 && !el.closest('[inert]') && !el.closest('[aria-hidden="true"]')
    if (visible) el!.focus()
    if (!visible || document.activeElement !== el) mainRef.current?.focus()
  }, [])
  const openTask = React.useCallback((num: number) => {
    rememberOpener()
    const tab = resolveView(navRef.current.entries[navRef.current.index]).tab
    go({ url: taskUrl(num), backgroundLocation: tab.url })
  }, [go])
  const openNewTask = () => { rememberOpener(); go({ url: NEW_TASK_URL, backgroundLocation: view.tab.url }) }
  const closeModal = () => go({ url: view.tab.url })
  /**
   * 從代理發起的內部導航(v14 條 C):並排態代理維持開啟;**浮層態代理收成入口鈕、舞台顯示目標**(條 B,2026-09-09 user:
   * 「開啟 agent 點內部連結當然要有優先呈現該連結內容啊,怎麼可能讓 agent 還霸道佔位?」)。
   * 收成不是卸載 —— 對話、草稿、閱讀位置都留著(AgentPanelDock keep-mounted)。目標是頁面 → 焦點交給舞台 `<main>`;
   * 目標是 modal → Dialog 開啟時自己聚焦。面板不知道連結,所以這段住在宿主,不在 DS(agent-panel.spec「浮層時從代理導向 Main」)。
   */
  const stageRef = React.useRef<HTMLDivElement | null>(null)
  React.useInsertionEffect(() => { stageRef.current = stage })
  const runFromAgent = React.useCallback((navigate: () => void, target: 'page' | 'modal') => {
    navigate()
    if (agentModeRef.current !== 'overlay') return
    setAgentOpen(false)
    // 目標是頁面 → 焦點交給舞台 main;目標是 modal → Dialog 掛載時的自動聚焦會撞上尚未解除的抑制而落空,
    // 等它可操作後把焦點放到對話框容器(Radix DialogContent 帶 tabIndex=-1 可直接接焦點;焦點留在對話框內,下一個 Tab 就進第一個控制項)(來源:https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/dialog-modal/dialog-modal-pattern.html#L79-L89)
    requestAnimationFrame(() => focusWhenOperable(() =>
      target === 'page' ? mainRef.current : stageRef.current?.querySelector<HTMLElement>('[role="dialog"]') ?? null,
    ))
  }, [])
  /**
   * 未存檔的修改 → 離開前先確認(v14 推導表「窄螢幕,內部導航觸發沒有 URL 的未存檔確認框」+ 接下來的取消 / 確認前往兩列;
   * 條 A·D·E)。任務對話框回報它有未儲存的修改(`onDirtyChange`),代理的內部連結就先停下來,把要走的導航記著、開沒有網址的
   * 確認框(蓋住一切含代理);取消 → 什麼都不動(對話框、修改、代理面板都還在);確認 → 才真的走原本那條 `runFromAgent`。
   * 對話框裡沒有未儲存的修改時,連結照舊直接走。這是宿主的事(DS 的面板不知道連結、也不知道對話框裡改了什麼)。
   */
  const dirtyRef = React.useRef(false)
  const onDirtyChange = React.useCallback((dirty: boolean) => { dirtyRef.current = dirty }, [])
  const [pendingNav, setPendingNav] = React.useState<PendingNavigation | null>(null)
  // OpenSnapshot 的「已被攔下」狀態要在任務對話框**掛上之後**才出現(與真實順序相同:對話框先開、連結後點)。
  // 兩個一起在第一次 commit 掛上的話,並存對話框的 inertOutside(lib/overlay-coexistence.ts)會把同一批掛上的確認框也設成 inert
  // (它只在自己掛載時盤點一次「其餘」),確認框就點不到 —— 真實流程裡確認框永遠是後來的,不會遇到。
  const initialPending = initial?.pendingNavigation
  React.useEffect(() => {
    if (initialPending === 'mine') setPendingNav({ navigate: () => go({ url: MY_TASKS.url }), target: 'page' })
  }, [initialPending, go])
  const fromAgent = React.useCallback((navigate: () => void, target: 'page' | 'modal') => {
    if (dirtyRef.current) { setPendingNav({ navigate, target }); return }
    runFromAgent(navigate, target)
  }, [runFromAgent])
  const initialSessions = React.useMemo<DemoSession[]>(() => [
    { id: 's1', title: '登入逾時追蹤', group: '今天', messages: [
      { role: 'user', content: '登入逾時那件事現在在哪裡處理?' },
      { role: 'agent', content: (
        <>
          <p>跟你問的有關的有四處:</p>
          {/* 段距、項目符號、縮排與項目間距由 AgentMessage 代理那一側給(agent-panel.spec.md「代理回覆的內文」),清單不加 class */}
          <ul>
            <li><a href={taskUrl(4821)} id="demo-link-task-4821" onClick={(e) => { e.preventDefault(); fromAgent(() => openTask(4821), 'modal') }}>任務 #4821 修正登入逾時</a></li>
            <li><a href={taskUrl(4830)} id="demo-link-task-4830" onClick={(e) => { e.preventDefault(); fromAgent(() => openTask(4830), 'modal') }}>任務 #4830 對帳批次逾時重試</a>(Alan 的,跟登入逾時共用同一組 timeout 設定)</li>
            <li><a href={MY_TASKS.url} id="demo-link-mine" onClick={(e) => { e.preventDefault(); fromAgent(() => go({ url: MY_TASKS.url }), 'page') }}>{MY_TASKS.label}</a>(你名下的「支付失敗通知信」跟它同一條路徑)</li>
            {/* @layout-space-magic-ok: 連結文字 ↔ 外部連結圖示 4px —— 同一個連結內部的行內間距;規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
            <li><a href="https://support.example.com/tickets/88213" id="demo-link-zendesk" target="_blank" rel="noopener noreferrer">Zendesk 客訴 #88213<ExternalLink size={14} className="ml-1 inline-block align-[-2px]" aria-hidden /></a></li>
          </ul>
          <p>另外有人在討論串提到 <span id="demo-unconfirmed">/projects/9999</span>,但系統裡查不到這個專案,我就沒有放連結。</p>
        </>
      ) },
    ] },
    { id: 's2', title: '發布公告草稿', group: '今天', messages: [
      { role: 'user', content: '幫我擬 Sprint 24 的發布公告。' },
      { role: 'agent', content: '草稿已放到 Notion 公告頁,用的是正式版語氣;要改成輕鬆版再跟我說。' },
    ] },
    { id: 's3', title: 'Q3 客訴分類', group: '過去 7 天', messages: [
      { role: 'user', content: '把 Q3 的客訴按原因分類。' },
      { role: 'agent', content: '分成物流、品質、客服態度三類:物流延遲 41%、商品瑕疵 27%、回覆過慢 18%,其餘 14% 為零星原因。' },
    ] },
  ], [go, openTask, fromAgent])
  // 送出後的代理回覆(原 useSessions 的同一句,收進共用模型後由 reply 帶進來)
  const demo = useAgentDemo({ sessions: initialSessions, reply: (text) => `收到,我把「${text}」記到這個專案的討論串了,有進展會再告訴你。` })
  // v14 條 F:重新整理 = 宿主不變、代理回到初始關閉的新對話;瀏覽器同時丟掉記憶體裡的來源頁 →
  // 任務網址等於「直接進入」,疊在預設背景(所有任務)上。
  const reload = () => {
    setNav((n) => ({ ...n, entries: n.entries.map((e, i) => (i === n.index ? { url: e.url } : e)) }))
    setAgentOpen(false)
    demo.reset()
  }
  // v14 條 F 最後半句「原分頁離開宿主後返回」:瀏覽器從 back/forward cache 還原舊畫面(`pageshow` 且 persisted)——
  // 宿主畫面原封不動(來源頁、對話框、tab 都還在),代理仍要回到關閉的新對話。「關閉」AgentPanelDock 自己做
  // (它是開關的 owner,會發 onOpenChange(false));「新對話」是宿主的,這裡只重設 session(同 reload 的後半)。
  const resetSessionsRef = React.useRef(demo.reset)
  React.useInsertionEffect(() => { resetSessionsRef.current = demo.reset })
  React.useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => { if (event.persisted) resetSessionsRef.current() }
    window.addEventListener('pageshow', onPageShow)
    return () => window.removeEventListener('pageshow', onPageShow)
  }, [])
  const modalTaskNum = view.modal?.kind === 'task' ? view.modal.num : null
  const openTaskModal = modalTaskNum == null ? null : tasks.find((t) => t.num === modalTaskNum) ?? null
  const nextNum = Math.max(...tasks.map((t) => t.num)) + 1
  return (
    // 撐滿 story、與邊界四周留 loose(2026-09-09 user);畫布高 = 視窗高 − 上下 loose − 工具列
    <div className="flex h-dvh flex-col p-[var(--layout-space-loose)]">
      <SimulatedBrowser
        url={cur.url}
        height="fill"
        canBack={nav.index > 0}
        canForward={nav.index < nav.entries.length - 1}
        onBack={back}
        onForward={forward}
        onReload={reload}
        canvasRef={setCanvas}
        toolbarRef={toolbarRef}
      >
        {/* Tabs root 要同時包住 header 裡的 TabsList 與 main 裡的 TabsContent(Radix 同 root);
            display:contents 讓舞台仍是畫布 flex 的直接子節點 */}
        <Tabs value={view.tab.value} onValueChange={(v) => go({ url: tabByValue(v).url })} className="contents">
          <Stage
            stageRef={setStage}
            mainRef={mainRef}
            header={
              <PageHeader
                title={PROJECT_TITLE}
                includeSidebarTrigger={false}
                tabsSlot={
                  <TabsList size="sm">
                    {TASK_TABS.map((t) => <TabsTrigger key={t.value} value={t.value}>{t.label}</TabsTrigger>)}
                  </TabsList>
                }
              />
            }
          >
            {TASK_TABS.map((t) => (
              // 分頁內容撐滿舞台、四邊貼著捲動容器 → 焦點框往內(focus-canonical.md「框怎麼畫」:撐滿容器寬度的區塊;SH-clip 同族)
              <TabsContent key={t.value} value={t.value} className="mt-0 flex min-h-0 flex-1 flex-col focus-visible:focus-ring-inset">
                <TaskListView tab={t} tasks={tasks} onOpen={openTask} onCreate={openNewTask} />
              </TabsContent>
            ))}
            {stage && view.modal && (view.modal.kind === 'new' || openTaskModal) && (
              <TaskDialog
                key={cur.url}
                task={openTaskModal}
                portalContainer={stage}
                confirmContainer={canvas}
                persistentElements={keepForDialog}
                onCloseAutoFocus={returnFocus}
                onDirtyChange={onDirtyChange}
                // 只有一開場那一次帶著修改(還停在第一筆歷史);之後再回到同一個網址是全新開啟的乾淨對話框
                initialDraft={initial && nav.entries.length === 1 && initial.location.url === cur.url ? initial.taskDraft : undefined}
                onCancel={closeModal}
                onDelete={openTaskModal ? () => setConfirmDelete(openTaskModal) : undefined}
                onSave={(draft) => {
                  setTasks((ts) => openTaskModal
                    ? ts.map((t) => (t.id === openTaskModal.id ? { ...t, ...draft } : t))
                    : [...ts, { id: `t${nextNum}`, num: nextNum, ...draft }])
                  closeModal()
                }}
              />
            )}
            {canvas && confirmDelete && (
              <ConfirmDeleteDialog
                task={confirmDelete}
                portalContainer={canvas}
                onCancel={() => setConfirmDelete(null)}
                onConfirm={() => {
                  setTasks((ts) => ts.filter((t) => t.id !== confirmDelete.id))
                  setConfirmDelete(null)
                  closeModal()
                }}
              />
            )}
            {canvas && pendingNav && openTaskModal && (
              <ConfirmLeaveDialog
                task={openTaskModal}
                portalContainer={canvas}
                onStay={() => setPendingNav(null)}
                onLeave={() => { const p = pendingNav; setPendingNav(null); runFromAgent(p.navigate, p.target) }}
              />
            )}
          </Stage>
        </Tabs>
        <AgentColumn hostRef={panelHostRef} open={agentOpen} onOpenChange={setAgentOpen} onModeChange={setAgentMode} demo={demo} persistentElements={keepForPanel} />
      </SimulatedBrowser>
      {/* 任務存檔成功的 Toast:每個獨立 story root 掛一個(toast.spec.md「app-level-one 是強制合約」允許 Storybook 各 story root 一個) */}
      <Toaster />
    </div>
  )
}

// v14 條 A–G 的互動一次演完,目的地清單是假資料。真正的註冊表(誰有 URL、由誰確認)在產品／導航層,
// DS 沒有也不該有;`persistentElements` 不讀 URL、不建立資格。(開發備忘用一般註解,不進 docs —— 稽核 L136;讀者看的說明在 docs.description)
export const UrlRegistryDemo: Story = {
  name: '邊問代理邊處理任務',
  parameters: {
    docs: {
      description: {
        story: '在範例專案中，從代理回覆點「我的任務」，再開啟「任務 #4821」。並排時仍能詢問代理，按垃圾桶進入刪除確認後，必須先處理確認框。縮窄畫面重試，跟著連結前往任務時，浮層會收起並保留草稿。改了任務標題還沒儲存就點代理的連結，會先問要留下還是放棄修改。',
      },
    },
  },
  render: () => <UrlRegistryScene />,
}

// 入口鈕畫面探針(test-only;BL-219,2026-12-03):同一則「邊問代理邊處理任務」+ 左下角紀錄框,給下游 owner 在 github.io 上取證(那台開不了 DevTools)。
// story id 已先告訴下游:design-system-components-agentpanel-展示--url-registry-demo-fab-probe —— 改名要同時通知(待辦 BL-219)。
// 只服務取證、不是讀者範例(story-rules「Technical probe visibility」:不進側欄與 Autodocs,仍在 index / 直連)。探針原文 → ./_fab-click-probe.tsx。
export const UrlRegistryDemoFabProbe: Story = {
  name: '入口鈕畫面探針(邊問代理邊處理任務)',
  tags: ['test-only'],
  render: () => (
    <>
      <UrlRegistryScene />
      <FabClickProbe />
    </>
  ),
}

// 同一個世界的第二則示意(2026-09-29,待辦總帳 OE11):任務對話框裡改了標題還沒儲存,代理回覆裡的「我的任務」被點下 ——
// 導航停下來問(沒有網址的確認框,蓋住一切含代理),取消留在原地、確認才前往。一開場就停在這個當口(M15 OpenSnapshot)。
// (開發備忘用一般註解,不進 docs —— 稽核 L136;讀者看的說明在 docs.description)
// 英文介面(2026-11-26,產品 canary 回報 C19):產品在 app 根包一次 I18nProvider,訊息工具列三顆鈕的名稱與提示換成英文;
// 沒給的 key 照舊中文(lib/i18n/README.md「Fallback chain」)。
const AGENT_TOOLBAR_EN = { 'agent-panel': { copy: 'Copy', like: 'Helpful', dislike: 'Not helpful' } }
// 只供互動測試(產品字表換成英文後三顆鈕的名稱):讀者看設計規格「元件總覽」的 I18nProvider 那一列
export const ToolbarI18n: Story = {
  name: '英文介面的訊息工具列',
  tags: ['test-only'],
  render: () => (
    <I18nProvider labels={AGENT_TOOLBAR_EN}>
      <div className="w-fit p-[var(--layout-space-loose)]">
        <div className="w-[360px]">
          <AgentMessage role="agent" toolbar={<AgentToolbar pinned onCopy={() => {}} onLike={() => {}} onDislike={() => {}} />}>
            The release checklist has 3 open items: update the changelog, tag v2.4.0, and notify the support team.
          </AgentMessage>
        </div>
      </div>
    </I18nProvider>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('button', { name: 'Copy' })).toBeInTheDocument()
    await expect(canvas.getByRole('button', { name: 'Helpful' })).toBeInTheDocument()
    await expect(canvas.getByRole('button', { name: 'Not helpful' })).toBeInTheDocument()
  },
}

// 只供量測(layout-body-edges 量確認框疊在代理上):讀者在「邊問代理邊處理任務」那一則改標題、不存檔就點代理的連結
export const UnsavedChangesGuard: Story = {
  name: '未存檔的修改:離開前先確認',
  tags: ['test-only'],
  parameters: {
    docs: {
      story: openOverlayDocsStory('720px'),
      description: {
        story: '任務 #4821 的標題還沒儲存，使用者已點選代理回覆中的「我的任務」。按「取消」可回到原處繼續編輯。按「不儲存並前往」則捨棄修改，切換到「我的任務」。',
      },
    },
  },
  render: () => (
    <UrlRegistryScene
      initial={{
        location: { url: taskUrl(4821), backgroundLocation: ALL_TASKS.url },
        taskDraft: { title: '修正登入逾時(含 SSO 逾時)' },
        pendingNavigation: 'mine',
      }}
    />
  ),
}

// header-first-gap-invariant.mjs 量測兩種開頭在對話捲動前後的間距。
const COMPLAINT_SUMMARY = '摘要草稿:8 月 12–18 日北倉出貨延遲客訴 214 件,佔全季物流客訴 62%;建議颱風週啟動備援出貨與主動通知。'

export const MultipleReplies: Story = {
  name: '多則回覆:工具列常駐與懸停',
  tags: ['test-only'],
  render: function MultipleRepliesStory() {
    const demo = useAgentDemo({
      ...demoScene('c3', {
        messages: [
          { role: 'user', content: '把 Q3 的客訴按原因分類,各給我前三名。' },
          { role: 'agent', content: '分成物流、品質、客服態度三類:物流延遲 41%、商品瑕疵 27%、回覆過慢 18%,其餘 14% 為零星原因。', copyText: '分成物流、品質、客服態度三類:物流延遲 41%、商品瑕疵 27%、回覆過慢 18%,其餘 14% 為零星原因。' },
          { role: 'user', content: '物流那一類再細分,看是哪個倉。' },
          { role: 'agent', content: '物流延遲主要來自北倉(62%),多集中在 8 月中旬颱風週;南倉 23%、外包倉 15%。', copyText: '物流延遲主要來自北倉(62%),多集中在 8 月中旬颱風週;南倉 23%、外包倉 15%。' },
          { role: 'user', content: '好,幫我寫一段給北倉主管的摘要。' },
          { role: 'agent', content: COMPLAINT_SUMMARY, copyText: COMPLAINT_SUMMARY },
        ],
      }),
    })
    return (
      <PanelFrame>
        {({ close }) => (
          <AgentPanel onClose={close}>
            <AgentPanelHeader {...demo.header} onClose={close} />
            <DemoConversation messages={demo.messages} />
            <AgentPromptInput {...demo.prompt} />
          </AgentPanel>
        )}
      </PanelFrame>
    )
  },
}

export const DecisionSummaryInFlow: Story = {
  name: '決策回執',
  tags: ['test-only'],
  render: function DecisionSummaryInFlowStory() {
    const demo = useAgentDemo({
      ...demoScene('c2', {
        messages: [
          {
            role: 'agent',
            content: (
              <>
                <p>已按你的選擇繼續:</p>
                <AgentDecisionSummary
                  entries={[
                    { question: '公告要用哪種語氣?', answer: '正式版' },
                    { question: '什麼時候發布?', answer: '今晚 20:00' },
                  ]}
                />
              </>
            ),
          },
          { role: 'agent', content: '公告排在今晚 20:00 用正式版發出。還差封面圖,需要你決定用哪一張。' },
          decisionCancelReceipt(),
        ],
      }),
    })
    return (
      <PanelFrame>
        {({ close }) => (
          <AgentPanel onClose={close}>
            <AgentPanelHeader {...demo.header} onClose={close} />
            <DemoConversation messages={demo.messages} />
            <AgentPromptInput {...demo.prompt} />
          </AgentPanel>
        )}
      </PanelFrame>
    )
  },
}
