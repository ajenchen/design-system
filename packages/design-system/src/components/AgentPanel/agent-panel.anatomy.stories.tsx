import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  AgentPanel,
  AgentPanelHeader,
  AgentConversation,
  AgentMessage,
  AgentToolbar,
  AgentPromptInput,
} from './agent-panel'
import { AGENT_BRAND, AgentLogo } from './agent-panel-logo'
import { AgentFab, type AgentFabDock, AgentPanelDock } from './agent-panel-fab'
import { AgentThinking } from './agent-panel'
import { Slider } from '@/design-system/components/Slider/slider'
import { Toaster } from '@/design-system/components/Toast/toast'
import { DocTable, DocText, LivePx, SpecLabel, Swatch, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack, StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'
import { useAgentDemo, toolbarActions, DemoConversation } from '@/design-system/stories-helpers/scene/agent-demo'
import { ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'

const meta: Meta<typeof AgentPanel> = {
  title: 'Design System/Components/AgentPanel/設計規格',
  component: AgentPanel,
  parameters: { layout: 'fullscreen' },
}
export default meta

// 型別守門(`npm run typecheck:stories`):入口鈕不停用(agent-panel-fab.spec.md「不停用」);任一顆型別再收 `disabled`,對應那行的 @ts-expect-error 變成沒用到而編不過。
// @ts-expect-error AgentFab 不收 disabled(agent-panel-fab.spec.md「不停用」)
void ({ disabled: true } satisfies React.ComponentProps<typeof AgentFab>)
// @ts-expect-error AgentFabDock 不收 disabled(agent-panel-fab.spec.md「不停用」)
void ({ disabled: true } satisfies React.ComponentProps<typeof AgentFabDock>)

type Story = StoryObj<typeof AgentPanel>

const OVERVIEW_REPLY = '有 3 筆逾期。付款測試和結帳頁驗收已指派給小安，對帳報表還沒人接手。要我比對本週值班表嗎？'

const PARTS: readonly (readonly [part: React.ReactNode, note: React.ReactNode])[] = [
  [<code>AgentPanelHeader</code>, '固定在頂端。左邊是標誌與目前對話的名稱，按名稱開歷史對話；右邊是開新對話與關閉面板。'],
  [<code>AgentConversation</code>, '對話區，填滿剩餘空間，訊息過多時在這一區捲動。'],
  [<code>AgentToolbar</code>, '回覆下方的複製、讚、倒讚。最後一則常駐，其餘滑過或聚焦才出現。'],
  ['附件', '選填，加了檔案才出現在輸入盒裡、文字上方，可逐一移除。'],
  [<code>AgentPromptInput</code>, '固定在底部，隨內容增高。右下角是送出，回覆中改成停止。'],
]

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <div className="p-12">
      <ExampleStack>
        <ExampleSection title="部位" description={<>從上到下依序排列，畫面見<StoryLink kind="Design System/Components/AgentPanel/設計規格" name="元件檢閱器">元件檢閱器</StoryLink>。附件的樣子見<StoryLink kind="Design System/Components/AgentPanel/展示" name="附件:氣泡內與輸入盒溢出">附件範例</StoryLink>。</>}>
          <DocTable>
            <thead><tr><Th>元件</Th><Th>說明</Th></tr></thead>
            <tbody>
              {PARTS.map(([part, note], index) => <tr key={index}><Td className="whitespace-nowrap">{part}</Td><Td>{note}</Td></tr>)}
            </tbody>
          </DocTable>
        </ExampleSection>
        <ExampleSection title="標題列、工具列與標誌">
          <DocTable>
            <thead><tr><Th>元件</Th><Th>屬性</Th><Th>用途</Th></tr></thead>
            <tbody>
              <tr><Td>AgentPanelHeader</Td><Td mono>defaultHistoryOpen</Td><Td>進來就展開歷史對話，預設收起。到<StoryLink kind="Design System/Components/AgentPanel/展示" name="任務助理完整對話">任務助理完整對話</StoryLink>切換比較</Td></tr>
              <tr><Td>AgentToolbar</Td><Td mono>actionStates</Td><Td>個別停用複製、讚或倒讚，並說明原因。到<StoryLink kind="Design System/Components/AgentPanel/展示" name="附件:氣泡內與輸入盒溢出">附件範例</StoryLink>切換「評分已關閉」</Td></tr>
              <tr><Td>AgentToolbar</Td><Td mono>pinned</Td><Td>工具列是否常駐。對話區會自動讓最後一則回覆常駐，不必自己傳</Td></tr>
              <tr><Td>AgentLogo</Td><Td mono>state</Td><Td>still 靜止、attract 有新訊息、think 思考中，畫面見<StoryLink kind="Design System/Components/AgentPanel/設計規格" name="入口鈕:位置與狀態">入口鈕的狀態</StoryLink></Td></tr>
              <tr><Td>I18nProvider</Td><Td mono>agent-panel</Td><Td>介面<StoryLink kind="Design System/Components/Pagination/展示" name="換成其他語言">換語言</StoryLink>時，換掉三顆工具鈕等文字，沒給的維持中文</Td></tr>
            </tbody>
          </DocTable>
        </ExampleSection>
      </ExampleStack>
    </div>
  ),
}

// 只供自動檢查(附件標籤在輸入盒裡的截斷寬度):讀者看展示的附件範例
export const AttachmentRoom: Story = {
  name: '元件總覽:輸入盒帶附件',
  tags: ['test-only'],
  render: function OverviewStory() {
    // 解剖圖上看得到的按鈕都能動(F-S2;範例依據 Q-specimen 判可推導):× 關面板、入口鈕開回來、+ 開新對話、輸入盒打得進字、
    // 送出把訊息加進對話、加附件開檔案選擇器、附件 × 移除、工具列複製 / 讚 / 倒讚跳 Toast(共用對話模型 stories-helpers/scene/agent-demo.tsx)
    const demo = useAgentDemo({
      sessions: [
        {
          id: 'anatomy',
          title: '逾期待辦追蹤',
          group: '今天',
          messages: [
            { role: 'user', content: '本週有幾筆待辦逾期？都有人處理嗎？' },
            { role: 'agent', content: OVERVIEW_REPLY, copyText: OVERVIEW_REPLY },
          ],
        },
      ],
      attachments: [{ id: 'a', label: '本週值班表.csv' }],
    })
    return (
      <>
        <div className="relative flex h-dvh justify-end bg-canvas">
          <AgentPanelDock defaultOpen logoState="still">
            {({ close }) => (
              <AgentPanel onClose={close}>
                <AgentPanelHeader {...demo.header} onClose={close} />
                <DemoConversation messages={demo.messages} />
                <AgentPromptInput {...demo.prompt} />
              </AgentPanel>
            )}
          </AgentPanelDock>
        </div>
        <Toaster />
      </>
    )
  },
}

/** 調整面板寬度，觀察訊息換行和可捲動範圍。 */
export const Inspector: Story = {
  name: '元件檢閱器',
  render: () => <InspectorView />,
}

/** 入口鈕、訊息和面板的色彩。 */
export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    // 兩段有標題的對照上下疊:距離由標題級數決定(ExampleStack;typography.spec.md「文件樣式」)
    <div className="p-12">
      <ExampleStack>
        <ExampleSection title="入口鈕外框與光圈" description="外框和光圈共用這兩種顏色，切換深淺主題時維持不變。">
          <DocTable>
            <thead><tr><Th /><Th>值</Th><Th>色階</Th></tr></thead>
            <tbody>
              <tr><Td><Swatch value={AGENT_BRAND.blue} /> 藍</Td><Td mono>{AGENT_BRAND.blue}</Td><Td><TokenCell token="--color-blue-4" /></Td></tr>
              <tr><Td><Swatch value={AGENT_BRAND.purple} /> 紫</Td><Td mono>{AGENT_BRAND.purple}</Td><Td><TokenCell token="--color-purple-4" /></Td></tr>
            </tbody>
          </DocTable>
        </ExampleSection>
        <ExampleSection title="面與訊息">
          <DocTable>
            <thead><tr><Th>用途</Th><Th>Token</Th></tr></thead>
            <tbody>
              <tr><Td>並排面板</Td><Td><TokenCell token="--surface" /></Td></tr>
              <tr><Td>浮層面板與入口鈕</Td><Td><TokenCell token="--surface-raised" /></Td></tr>
              <tr><Td>我方氣泡</Td><Td><TokenCell token="--secondary" /></Td></tr>
              <tr><Td>代理內文連結</Td><Td><TokenCell token="--primary" display="--primary / hover --primary-hover" /></Td></tr>
              <tr><Td>左緣分隔線</Td><Td><TokenCell token="--divider" /></Td></tr>
              <tr><Td>停靠帶底 / 邊框</Td><Td><TokenCell token="--drop-target" display="--drop-target / --drop-target-border" /></Td></tr>
            </tbody>
          </DocTable>
        </ExampleSection>
      </ExampleStack>
    </div>
  ),
}

const INSPECTOR_REPLY = '「付款重試」和「對帳報表」都同時指派給小安與小林。'

const InspectorView = () => {
  const [width, setWidth] = React.useState(400)
  const clamped = Math.round(Math.min(Math.max(width, 360), 640))
  const demo = useAgentDemo({
    sessions: [
      {
        id: 'c1',
        title: '衝刺待辦整理',
        group: '今天',
        messages: [
          { role: 'user', content: '這週哪些待辦重複指派了？' },
          { role: 'agent', content: INSPECTOR_REPLY, copyText: INSPECTOR_REPLY },
        ],
      },
    ],
  })
  return (
    <>
    {/* Toast 區放在版面外(它是 fixed 的播報區,不佔版面;放進 flex gap 容器會多吃一格 gap) */}
    <Toaster />
    <div className="grid gap-[calc(var(--layout-space-loose)*2)] p-8 xl:grid-cols-[minmax(0,1fr)_340px]">
      <ExampleSection title="即時預覽" description="標題列高度固定，輸入盒隨內容增高。中間的對話填滿剩餘空間，訊息過多時可在這一區捲動。" className="min-w-0">
        <div className="border border-divider rounded-md overflow-hidden" style={{ height: 420 }}>
          <div className="relative flex h-full justify-end bg-canvas">
            {/* × 關面板 → 右下角入口鈕接手,點一下開回來(同展示頁);面板上的按鈕都接上真的行為(共用對話模型) */}
            <AgentPanelDock defaultOpen logoState="still">
              {({ close }) => (
                <AgentPanel width={clamped} resizable={false} onClose={close}>
                  <AgentPanelHeader {...demo.header} onClose={close} />
                  <DemoConversation messages={demo.messages} />
                  <AgentPromptInput {...demo.prompt} />
                </AgentPanel>
              )}
            </AgentPanelDock>
          </div>
        </div>
        {/* 寬度滑桿 = DS Slider(原本是原生 <input type="range">;範例依據 native-control) */}
        <div className="flex items-center gap-3">
          <SpecLabel mono>width</SpecLabel>
          <Slider
            min={320}
            max={700}
            value={[width]}
            onValueChange={(v) => setWidth(v[0])}
            className="flex-1"
            aria-label="面板寬度"
          />
          <SpecLabel mono>
            設定 {width} px → 傳入 {clamped} px
            {width !== clamped ? '（已達預設界限）' : ''}
          </SpecLabel>
        </div>
      </ExampleSection>

      <ExampleSection
        className="min-w-0"
        title="寬度設定"
        description="滑桿示範預設範圍 360–640 px。放入實際頁面時，還要扣掉其他區域的最小寬度。視窗變窄、並排放不下就改用浮層，左側至少留 48 px。使用者自己打開右側面板而放不下時，會直接關閉。"
      >
        <DocTable>
          <thead><tr><Th>屬性</Th><Th>用途</Th></tr></thead>
          <tbody>
            <tr><Td mono>widthRange</Td><Td>設定最小、初始、最大寬度</Td></tr>
            <tr><Td mono>width</Td><Td>由外部控制寬度</Td></tr>
            <tr><Td mono>defaultWidth</Td><Td>只指定初始寬度</Td></tr>
            <tr><Td mono>onWidthChange</Td><Td>拖曳時同步更新畫面</Td></tr>
            <tr><Td mono>onWidthCommit</Td><Td>放開把手或按鍵調整後，儲存新寬度</Td></tr>
            <tr><Td mono>resizable</Td><Td>預設可調寬，設為 false 可隱藏把手</Td></tr>
          </tbody>
        </DocTable>
      </ExampleSection>
    </div>
    </>
  )
}

/** 標誌、入口鈕、面板與對話的常用尺寸。 */
export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    // 兩段有標題的對照上下疊:距離由標題級數決定(ExampleStack;typography.spec.md「文件樣式」)
    <div className="p-12">
      <ExampleStack>
        <ExampleSection title="標誌">
          <div className="flex items-end gap-8">
            {[16, 24, 32, 48].map((size) => (
              <ExampleGroup key={size} align="center">
                <AgentLogo state="still" size={size} label={`標誌 ${size}px`} />
                <SpecLabel>{size}</SpecLabel>
              </ExampleGroup>
            ))}
          </div>
        </ExampleSection>
        <ExampleSection title="尺寸來源" description="標題列高與對話區內距隨密度調整，下表是目前密度的數值。">
          <DocTable>
            <thead>
              <tr><Th>用途</Th><Th>尺寸</Th><Th>來源或計算方式</Th></tr>
            </thead>
            <tbody>
              <tr><Td>入口鈕（右下角）</Td><Td mono>40 px</Td><Td>固定值，不隨密度變</Td></tr>
              <tr><Td>入口鈕（貼邊）</Td><Td mono>28 px</Td><Td>固定值，不隨密度變</Td></tr>
              <tr><Td>貼邊帶寬</Td><Td mono>36 px</Td><Td>固定值，不隨密度變</Td></tr>
              <tr><Td>面板寬(預設 / 最小 / 最大)</Td><Td mono>400 / 360 / 640 px</Td><Td>AGENT_PANEL_WIDTH_DEFAULT / MIN / MAX</Td></tr>
              <tr><Td>標題列高</Td><Td mono><LivePx length="--chrome-header-height" /></Td><Td mono>--chrome-header-height</Td></tr>
              <tr><Td>對話區內距（上、左右）</Td><Td mono><LivePx length="--layout-space-loose" /></Td><Td mono>--layout-space-loose</Td></tr>
              <tr><Td>訊息間距</Td><Td mono>40 px</Td><Td>工具列高 24，上下各 8</Td></tr>
              <tr><Td>使用者氣泡</Td><Td mono>8 / 12 px</Td><Td>上下 / 左右內距，靠右且寬度不超過 85%</Td></tr>
              <tr><Td>最後一則 → 輸入盒</Td><Td mono>48 px</Td><Td mono>--layout-space-bottom</Td></tr>
            </tbody>
          </DocTable>
        </ExampleSection>
      </ExampleStack>
    </div>
  ),
}

/** 代理處理中和完成後，思考過程與輸入盒會一同切換。 */
export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => <StateBehaviorView />,
}

/** 家族 ARIA 角色與鍵盤約定一覽。 */
// 規格出處:agent-panel.spec.md「Loading / 無障礙預設」(檔名指標不放進 docs 說明;讀者在 Storybook 打不開 spec)
export const Accessibility: Story = {
  name: '無障礙與鍵盤',
  render: () => (
    <div className="p-12">
      <ExampleSection title="各部位的角色與鍵盤">
        <DocTable>
          <thead><tr><Th>元件</Th><Th>角色 / 屬性</Th><Th>鍵盤</Th></tr></thead>
          <tbody>
            <tr><Td>AgentPanel</Td><Td>role=complementary，aria-label</Td><Td>開啟時焦點移入輸入框，並排與浮層相同；頁面載入時就開著的不會搶焦點。並排時 Esc 不會收起面板。浮層有內層時先關閉內層，再按 Esc 關面板並回到入口鈕。</Td></tr>
            <tr><Td>調寬把手</Td><Td>role=separator，aria-controls</Td><Td>← / → 每次 16 px，Home 調到最窄，End 調到最寬。</Td></tr>
            <tr><Td>AgentPanelHeader</Td><Td>aria-haspopup=dialog，aria-expanded</Td><Td>Enter 或空白鍵開啟歷史。↑ / ↓ 選對話，游標在字尾時按 → 進入改名或刪除，← 返回。這兩個操作不在 Tab 順序內。</Td></tr>
            <tr><Td>AgentConversation</Td><Td>role=log，aria-live=polite</Td><Td>—</Td></tr>
            <tr><Td>AgentThinking</Td><Td>button，aria-expanded。內文不重複播報。</Td><Td>Enter 或空白鍵展開、收合。</Td></tr>
            <tr><Td>AgentToolbar</Td><Td>各按鈕有 aria-label</Td><Td>按 Tab 逐一移動焦點，焦點在工具列內時持續顯示。</Td></tr>
            <tr><Td>AgentPromptInput</Td><Td>輸入框名為「訊息」，停止鈕名為「停止生成」</Td><Td>Enter 送出，Shift+Enter 換行。輸入法組字時，Enter 只選字。</Td></tr>
            <tr><Td>AgentDecisionCard</Td><Td>role=group，aria-labelledby。必答單選有 aria-required，選填題會讀出「選填」。</Td><Td>方向鍵切換單選，空白鍵勾選複選。在卡內按 Esc 取消整張卡，不送出答案，焦點回到輸入框。</Td></tr>
            <tr><Td>AgentLogo / AgentFab</Td><Td>標誌有名稱時為 role=img，否則 aria-hidden。入口鈕名為「開啟智慧代理」。</Td><Td>Enter 或空白鍵開啟面板。</Td></tr>
            <tr><Td>AgentFabDock</Td><Td>button，aria-label，aria-haspopup=menu，aria-expanded</Td><Td>→ 貼邊，↑ / ↓ 每次移動 16 px，← 或 Home 回右下角。Shift+F10 開選單，拖曳時按 Esc 取消。</Td></tr>
          </tbody>
        </DocTable>
      </ExampleSection>
    </div>
  ),
}

const EARLIER_REPLY = '48 筆待辦中有 6 筆同時指派給兩個人。'
const LAST_REPLY = '已將這 6 筆待辦改派給你。'

/**
 * 標本上看得到的按鈕都能動(F-S2;範例依據 Q-specimen 判可推導):工具列複製 / 讚 / 倒讚跳 Toast;
 * 兩格輸入盒打得進字、送出 = 清空輸入盒(這兩格只示範輸入盒的樣子,沒有對話可接)、加附件開檔案選擇器;
 * 「停止」那格按停止 = 代理停止回覆、換回送出鈕。
 */
/** 只示範輸入盒時的那一段對話(畫面上不顯示對話;送出 = 清空輸入盒) */
const PROMPT_ONLY: Parameters<typeof useAgentDemo>[0]['sessions'] = [{ id: 'prompt', title: '', group: '今天', messages: [] }]

function StateBehaviorView() {
  // 兩格輸入盒各自一份共用對話模型:打得進字、送出清空、加附件開檔案選擇器、附件 × 移除(stories-helpers/scene/agent-demo.tsx)
  const sendDemo = useAgentDemo({ sessions: PROMPT_ONLY, draft: '幫我找出重複指派的待辦。' })
  const busyDemo = useAgentDemo({ sessions: PROMPT_ONLY })
  const [busy, setBusy] = React.useState(true)
  return (
    <>
    <Toaster />
    <ExampleStack className="p-8">
      <div className="flex gap-12 max-md:flex-wrap">
        <ExampleGroup className="w-72">
          <SpecLabel as="div">處理中，自動展開</SpecLabel>
          <AgentThinking thinking steps={[<span key="1">已讀取 48 筆待辦</span>]} currentStep={<span>正在標記衝突項目…</span>} />
        </ExampleGroup>
        <ExampleGroup className="w-72">
          <SpecLabel as="div">完成後，自動收合</SpecLabel>
          <AgentThinking steps={[<span key="1">已讀取 48 筆待辦</span>, <span key="2">比對排程規則 12 條</span>]} />
        </ExampleGroup>
      </div>
      {/* 常駐 vs 懸停必須放進 `AgentConversation` 裡示範,不能用 `pinned` 覆寫單獨一則:
          spec.md「常駐判定 = 本元件」明文寫著 **consumer 不設 `pinned`**(由容器判定哪一則是
          最後的代理訊息,各 agent 才會一致)。規格層 story 是讀者照抄的樣板,示範被規格禁止的
          寫法等於教錯用法 —— 改成讓真實機制自己產生差異,順便把「憑什麼是這一則」也講清楚。 */}
      <ExampleGroup className="w-[34rem] max-w-full">
        <DocText>最後一則回覆保留工具列。將滑鼠移到較早的回覆或按 Tab 聚焦，就能顯示另一組工具。</DocText>
        <div className="h-64 border border-divider rounded-md">
          <AgentConversation>
            <AgentMessage role="agent" toolbar={<AgentToolbar {...toolbarActions(EARLIER_REPLY)} />}>
              {EARLIER_REPLY}
            </AgentMessage>
            <AgentMessage role="user">把這 6 筆改派給我。</AgentMessage>
            <AgentMessage role="agent" toolbar={<AgentToolbar {...toolbarActions(LAST_REPLY)} />}>
              {LAST_REPLY}
            </AgentMessage>
          </AgentConversation>
        </div>
      </ExampleGroup>
      <div className="flex gap-12 max-md:flex-wrap">
        <ExampleGroup className="w-80">
          <SpecLabel as="div">有內容時可送出</SpecLabel>
          {/* 輸入盒的上距是 0(在面板裡由對話區的底距隔開),單獨擺時由外框補上,四邊同距 */}
          <div className="border border-divider rounded-md pt-[var(--layout-space-loose)]">
            <AgentPromptInput {...sendDemo.prompt} />
          </div>
        </ExampleGroup>
        <ExampleGroup className="w-80">
          <SpecLabel as="div">回覆中可停止</SpecLabel>
          <div className="border border-divider rounded-md pt-[var(--layout-space-loose)]">
            <AgentPromptInput {...busyDemo.prompt} busy={busy} onStop={() => setBusy(false)} />
          </div>
        </ExampleGroup>
      </div>
    </ExampleStack>
    </>
  )
}

/** 標誌的三種狀態(AgentLogo `state` = 入口鈕 `logoState`) */
const LOGO_STATES = [
  ['still', '閒置'],
  ['attract', '有新訊息'],
  ['think', '思考中'],
] as const

/** 拖曳或用右鍵選單切換位置。入口鈕的標誌反映代理當前的狀態。 */
export const FabPlacements: Story = {
  name: '入口鈕:位置與狀態',
  render: () => (
    <ExampleStack className="p-8">
      <div className="flex gap-8 max-md:flex-wrap">
      <ExampleGroup>
        <SpecLabel as="div">右下角，直徑 40 px</SpecLabel>
        <div className="relative h-64 w-96 max-w-full overflow-hidden rounded-md border border-divider bg-canvas">
          <AgentPanelDock defaultOpen={false} logoState="attract">{() => null}</AgentPanelDock>
        </div>
      </ExampleGroup>
      <ExampleGroup>
        <SpecLabel as="div">貼齊右緣，高 28 px</SpecLabel>
        <div className="relative h-64 w-96 max-w-full overflow-hidden rounded-md border border-divider bg-canvas">
          <AgentPanelDock defaultOpen={false} defaultPlacement={{ kind: 'dock', y: 96 }}>{() => null}</AgentPanelDock>
        </div>
      </ExampleGroup>
      </div>
      <ExampleGroup>
        <SpecLabel as="div">標誌的三種狀態，單獨放標誌時 state 也用這三個值</SpecLabel>
        <div className="flex items-start gap-12">
          {LOGO_STATES.map(([state, label]) => (
            <ExampleGroup key={state} align="center">
              <AgentFab logoState={state} />
              <SpecLabel>{label}</SpecLabel>
              <SpecLabel mono>{state}</SpecLabel>
            </ExampleGroup>
          ))}
        </div>
      </ExampleGroup>
    </ExampleStack>
  ),
}
