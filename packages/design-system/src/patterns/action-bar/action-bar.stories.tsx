// @story-baseline: patterns/header-canonical/header-canonical.stories.tsx#SingleRow — 標題列(ChromeHeader + TruncatedText 標題 text-body-lg font-medium + 右側 sm 按鈕)
import { createContext, Fragment, useContext, useState, type ReactNode } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  Plus, Trash2, Settings, RefreshCw, MoreVertical,
  Save, Maximize2, Upload, Download, Filter,
  ArrowUpDown, Layers, HelpCircle, X as XIcon, Share2, Edit,
  Bold, Italic, Underline, ChevronDown, CheckSquare,
  ImageIcon, AtSign, Smile, Link2, Undo2, Redo2,
  Strikethrough, Code, List, ListOrdered, Quote, Archive, UserPlus, BarChart3, Paperclip, type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/design-system/components/Button/button'
import { ButtonGroup, ButtonDivider } from '@/design-system/components/Button/button-group'
import { Alert } from '@/design-system/components/Alert/alert'
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuCheckboxItem, DropdownMenuItem,
  DropdownMenuRadioGroup, DropdownMenuRadioItem,
} from '@/design-system/components/DropdownMenu/dropdown-menu'
import { useOverflowCollapse } from '@/design-system/hooks/use-overflow-items'
import { Toolbar, ToolbarGroup, ToolbarItem } from '@/design-system/patterns/action-bar/toolbar'
import { Select } from '@/design-system/components/Select/select'
import {
  Popover, PopoverTrigger, PopoverContent, PopoverHeader, PopoverTitle, PopoverBody,
} from '@/design-system/components/Popover/popover'
import { Toaster } from '@/design-system/components/Toast/toast'
import { ChromeHeader } from '@/design-system/patterns/header-canonical/chrome-header'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/design-system/components/Tabs/tabs'
import { TruncatedText } from '@/design-system/patterns/element-anatomy/truncated-text'
import { TutorialPage, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ExampleCaption } from '@/design-system/stories-helpers/examples/example-captions'
import { done, DemoToggle as Toggle, DemoMenu, ConfirmDelete, ConfirmTrash } from '@/design-system/stories-helpers/examples/demo-actions'
import { TITLE_ROW_TITLE_GAP, TITLE_ROW_TITLE_MIN } from '@/design-system/stories-helpers/scene/title-row'

const meta: Meta = {
  title: 'Design System/Patterns/Action Bar',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: { description: { component: '先分清楚哪些按鈕用來完成任務，哪些是常駐工具，再決定排列、分組與空間不足時的收合順序。' } },
  },
  // Toaster 是 app 層 Provider(toast.spec.md:consumer 在 app root 放一次)—— 放在 story 外層,不當成教學頁裡的一塊
  //(同 toast.principles.stories.tsx;放在 TutorialPage 裡會佔一格塊距,頁尾多出 loose × 2 的空白)
  decorators: [(Story) => (<><Story /><Toaster /></>)],
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true })

/* 操作列示範 = ChromeHeader 標頭列本身(D9 甲:Action Bar 範例自做外框 → 用 ChromeHeader 標頭列;2026-10-20 T9 已換成
   ChromeHeader,這次再拿掉它外面那層自做的圓角邊框卡片 —— 不另外包容器)。高度 --chrome-header-height(md 48 / lg 56)、
   左右 px-loose、下框線都由 ChromeHeader 擁有;標題 text-body-lg font-medium(header-canonical.spec.md「Title typography」)。
   沒有標題 = 靠左對齊的操作列(action-bar.spec.md:109)。

   示範列上的按鈕都要有反應(F-S2:畫面上看得到的按鈕都要能動),各自接上按鈕本來的行為,不另造演出
   (一次性動作 / 開關 / 溢出選單 / 刪除確認 = stories-helpers/examples/demo-actions.tsx,Button / Badge 頁同一份):
   - 有開關狀態的(篩選 / 排序 / 分組 / 全螢幕 / 粗體 / 斜體 / 底線)= `pressed` 切換(Button 本來的 toggle);
   - 溢出(···、更多格式、更多插入)與設定 = 打開它收的選單;說明 = 打開說明浮層;
   - 刪除(text + danger)= 先開確認框再刪(button.spec.md「danger prop」表:text + danger「工具列刪除 icon(有後續確認)」);
     不可復原的刪除收進末端溢出(`DemoMenu` 的 `confirmDelete`),列上看得見的 danger 鈕只用可還原的「移到垃圾桶」(`ConfirmTrash`)
     —— action-bar.spec.md「danger 可見性」(2026-12-10 BL-379 M-09);
   - 關閉 ✕ = 收起這條操作列,原位留「重新開啟」(同 header-canonical 總覽的 Closable);
   - 結果本來就不在畫面上的一次性動作(匯出 / 新增 / 儲存 / 發佈 / 複製連結…)= 做完跳 Toast(UD-B26「然後送出成功跳提示」);
   - 結果應該出現在畫面上、這裡卻沒有那個畫面的(編輯、插入、復原 / 重做、上傳要先選檔、套用格式或篩選)不接,
     不替它編一句「已…」(登記簿 A13;要不要有反應等 user 決定,見 demo-actions.tsx 檔頭)。 */
const CloseToolbarContext = createContext<() => void>(() => undefined)

const ToolbarFrame = ({ title, children }: { title?: string; children: ReactNode }) => {
  const [open, setOpen] = useState(true)
  if (!open) return <Button variant="tertiary" size="sm" className="self-start" onClick={() => setOpen(true)}>重新開啟</Button>
  return (
    <CloseToolbarContext.Provider value={() => setOpen(false)}>
      <ChromeHeader className="justify-between">
        {title && <span className="shrink-0 mr-[var(--layout-space-loose)] text-body-lg font-medium text-foreground">{title}</span>}
        {children}
      </ChromeHeader>
    </CloseToolbarContext.Provider>
  )
}

/**
 * 設定:打開檢視設定選單 —— 兩項各是一個獨立的即時設定(不是從一組裡挑幾個)→ 開關外觀 indicator="switch"
 *(checkbox.spec.md「與 Switch 的分界」的「選單裡」;2026-11-27 前是勾選外觀)。這兩項判成「獨立設定」是【AI 推導】,user 定的是原則
 *(單獨一個即時設定用開關外觀),不是這兩項
 */
function SettingsMenuTrigger({ children }: { children: ReactNode }) {
  const [archived, setArchived] = useState(false)
  const [compact, setCompact] = useState(false)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuCheckboxItem indicator="switch" checked={archived} onCheckedChange={setArchived}>顯示已封存</DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem indicator="switch" checked={compact} onCheckedChange={setCompact}>緊湊列高</DropdownMenuCheckboxItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** 說明:打開這個頁面的說明浮層 */
function HelpPopoverTrigger({ children }: { children: ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent align="end">
        <PopoverHeader>
          <PopoverTitle>文件管理</PopoverTitle>
        </PopoverHeader>
        <PopoverBody>
          <p className="text-body">勾選文件後可以匯出或刪除;用篩選依擁有者與更新日期縮小範圍。</p>
        </PopoverBody>
      </PopoverContent>
    </Popover>
  )
}

/** 關閉 ✕:收起所在的操作列 */
function CloseToolbar({ children }: { children: (close: () => void) => ReactNode }) {
  return <>{children(useContext(CloseToolbarContext))}</>
}

/**
 * 段落樣式(富文字編輯器工具列):無框(text)、寫著目前的樣式 + 向下箭頭的下拉鈕,選單單選(RadioItem,選了之後選單保持開啟 =
 * dropdown-menu.spec.md「Item 類型」RadioItem 列)。寬 = 最長那一項的字寬:各項的字疊在同一格(看不見、讀屏略過),只顯示目前那一項,
 * 換樣式時按鈕不變寬窄 —— 這個寬度做法(疊放全部選項名)同 Calendar 工具列窄寬時的檢視下拉鈕(calendar-toolbar.tsx CalendarViewSwitch)。
 * 字靠左、箭頭靠右(text-start):照 action-bar.spec.md 第五節例外寫的「字和箭頭中間會空一段」,同 Select 的值靠左(select.tsx 值那一格
 * flex-1、field-text-left-edge-invariant 守左緣)。讀屏名稱照「目前值,控件名」(同 Calendar labels.viewSwitchMenu)。
 * 兩側的分隔線屬 action-bar.spec.md 第五節孤立檢查的「例外」(常見錯誤頁那一則)。
 */
const PARAGRAPH_STYLES = ['內文', '標題 1', '標題 2', '標題 3', '引言', '程式碼區塊']
// @overlay-open-skip: 這一則教的是工具列上段落樣式兩側的分隔線(收起時的樣子);選單預設打開會 portal 蓋住被教的工具列。
// 單選選單(RadioItem)打開的樣子由 dropdown-menu.stories.tsx 負責。
function ParagraphStyleMenu() {
  const [style, setStyle] = useState(PARAGRAPH_STYLES[0])
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="text" size="sm" endIcon={ChevronDown} aria-label={`${style},段落樣式`}>
          <span className="inline-grid text-start">
            {PARAGRAPH_STYLES.map((name) => (
              <span key={name} aria-hidden className={name === style ? 'col-start-1 row-start-1' : 'invisible col-start-1 row-start-1'}>{name}</span>
            ))}
          </span>
        </Button>
      </DropdownMenuTrigger>
      {/* 編輯器工具列靠左 → align="start"(同「溢出機制」群組溢出那則) */}
      <DropdownMenuContent align="start" aria-label="段落樣式">
        <DropdownMenuRadioGroup value={style} onValueChange={setStyle}>
          {PARAGRAPH_STYLES.map((name) => <DropdownMenuRadioItem key={name} value={name}>{name}</DropdownMenuRadioItem>)}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function ConfigurableDemo() {
  const [filterActive, setFilterActive] = useState(false)
  const [sortActive, setSortActive] = useState(false)
  const [groupActive, setGroupActive] = useState(false)

  return (
    <ButtonGroup>
      <Button
        variant="text" pressed={filterActive}
        size="sm" startIcon={Filter} iconOnly aria-label="篩選"
        onClick={() => setFilterActive(v => !v)}
      />
      <Button
        variant="text" pressed={sortActive}
        size="sm" startIcon={ArrowUpDown} iconOnly aria-label="排序"
        onClick={() => setSortActive(v => !v)}
      />
      <Button
        variant="text" pressed={groupActive}
        size="sm" startIcon={Layers} iconOnly aria-label="分組"
        onClick={() => setGroupActive(v => !v)}
      />
    </ButtonGroup>
  )
}

// ── Stories ───────────────────────────────────────────────────────────────────

export const RoleIdentification: Story = {
  name: '角色識別',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="完成任務的操作"
        note="移除後就不能完成任務的按鈕，依重要性排列。"
      >
        <ToolbarFrame title="文件管理">
          <ButtonGroup>
            <Toggle>{(on, flip) => <Button variant="text" size="sm" iconOnly startIcon={Filter} aria-label="篩選" pressed={on} onClick={flip} />}</Toggle>
            <Button variant="tertiary" size="sm" startIcon={Download} onClick={done('已匯出 3 份文件')}>匯出</Button>
            <Button variant="primary" size="sm" startIcon={Plus} onClick={done('已新增「未命名文件」')}>新增</Button>
            {/* 刪除不可復原 → 收進末端溢出(action-bar.spec.md「danger 可見性」;2026-12-10 BL-379 M-09,修前攤在列上);沒有工具層,⋯ 直接接在後面不加線 */}
            <DemoMenu items={['移動到資料夾', { label: '刪除', confirmDelete: { noun: '文件', target: '選取的 3 份文件' } }]}><Button variant="text" size="sm" iconOnly startIcon={MoreVertical} aria-label="更多操作" /></DemoMenu>
          </ButtonGroup>
        </ToolbarFrame>
        <ExampleCaption>篩選、匯出和新增都與文件有關。</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="跨頁面都能用的工具"
        note="重新載入和設定固定靠右，使用無框圖示按鈕。啟用時用 pressed 標示。"
      >
        <ToolbarFrame title="文件管理">
          <ButtonGroup>
            <Button variant="text" size="sm" iconOnly startIcon={RefreshCw} aria-label="重新載入" onClick={done('已重新載入文件清單')} />
            <Toggle>{(on, flip) => <Button variant="text" size="sm" iconOnly startIcon={Maximize2} aria-label="全螢幕" pressed={on} onClick={flip} />}</Toggle>
            <SettingsMenuTrigger><Button variant="text" size="sm" iconOnly startIcon={Settings} aria-label="設定" /></SettingsMenuTrigger>
            <HelpPopoverTrigger><Button variant="text" size="sm" iconOnly startIcon={HelpCircle} aria-label="說明" /></HelpPopoverTrigger>
          </ButtonGroup>
        </ToolbarFrame>
        <ExampleCaption>工具放在右側。</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="資料表的篩選、排序與分組"
        note="這些按鈕會改變目前的資料檢視。按一下圖示，觀察已啟用的條件。"
      >
        {/* 2026-10-20 N2:工具列範例一律放進 ToolbarFrame(example-selection.md:65),說明放在範例下方由 CaptionedExamples 併組 */}
        <ToolbarFrame title="訂單">
          <ConfigurableDemo />
        </ToolbarFrame>
        <ExampleCaption>按下圖示，再按一次即可取消。</ExampleCaption>
        <ToolbarFrame title="商品">
          <ButtonGroup>
            <Toggle>{(on, flip) => <Button variant="tertiary" size="sm" iconOnly startIcon={Filter} aria-label="篩選" pressed={on} onClick={flip} />}</Toggle>
            <Toggle>{(on, flip) => <Button variant="tertiary" size="sm" iconOnly startIcon={ArrowUpDown} aria-label="排序" pressed={on} onClick={flip} />}</Toggle>
          </ButtonGroup>
        </ToolbarFrame>
        <ExampleCaption>空間充足時可加外框。</ExampleCaption>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const Structure: Story = {
  name: '排列與結構',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="先排序，再分組"
        note="按 primary、secondary、tertiary、text 排列，再依功能分組。同一種樣式中，危險操作排在一般操作之後。"
      >
          <ToolbarFrame title="文件">
            <ButtonGroup>
              <Button variant="text" size="sm" iconOnly startIcon={Share2} aria-label="分享" onClick={done('已複製分享連結', 'neutral')} />
              <Button variant="tertiary" size="sm" startIcon={Download} onClick={done('已匯出 3 份文件')}>匯出</Button>
              <Button variant="primary" size="sm" startIcon={Plus} onClick={done('已新增「未命名文件」')}>新增</Button>
              <SettingsMenuTrigger><Button variant="text" size="sm" iconOnly startIcon={Settings} aria-label="設定" /></SettingsMenuTrigger>
              {/* 刪除不可復原 → 收進末端溢出(action-bar.spec.md「danger 可見性」;2026-12-10 BL-379 M-09,修前攤在業務層最左) */}
              <DemoMenu items={['移動到資料夾', { label: '刪除', confirmDelete: { noun: '文件', target: '選取的 3 份文件' } }]}><Button variant="text" size="sm" iconOnly startIcon={MoreVertical} aria-label="更多操作" /></DemoMenu>
            </ButtonGroup>
          </ToolbarFrame>
          <ExampleCaption>主要操作在右，分享排在左側。</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="有標題時，操作靠右"
        note="標題在左，主要按鈕靠近右側的工具。沒有標題時，操作靠左，主要按鈕放最左。"
      >
        <ToolbarFrame title="專案列表">
          <ButtonGroup>
            <Button variant="tertiary" size="sm" startIcon={Download} onClick={done('已匯出專案列表')}>匯出</Button>
            <Button variant="primary" size="sm" startIcon={Plus} onClick={done('已新增「未命名專案」')}>新增</Button>
            <Button variant="text" size="sm" iconOnly startIcon={RefreshCw} aria-label="重新載入" onClick={done('已重新載入專案列表')} />
            <SettingsMenuTrigger><Button variant="text" size="sm" iconOnly startIcon={Settings} aria-label="設定" /></SettingsMenuTrigger>
          </ButtonGroup>
        </ToolbarFrame>
        <ExampleCaption>最右邊保留給工具。</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="沒有固定工具時"
        note="「更多」收納較少使用的操作，直接放在整列末端。"
      >
        <ToolbarFrame title="文件">
          <ButtonGroup>
            <Button variant="tertiary" size="sm" startIcon={Save} onClick={done('已儲存草稿')}>儲存草稿</Button>
            <Button variant="primary" size="sm" onClick={done('已發佈文件')}>發佈</Button>
            <DemoMenu items={[{ label: '複製連結', done: '已複製連結', doneVariant: 'neutral' }, '移動到資料夾']}><Button variant="text" size="sm" iconOnly startIcon={MoreVertical} aria-label="更多操作" /></DemoMenu>
          </ButtonGroup>
        </ToolbarFrame>
        <ExampleCaption>「更多」與操作同組。</ExampleCaption>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const Dividers: Story = {
  name: '分隔線',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="哪些操作要分開"
        note="同類操作用間距分組。功能改變、不容易辨認分組時，才考慮加線。"
      >
          <ToolbarFrame title="檔案操作">
            <ButtonGroup>
              <Button variant="text" size="sm" iconOnly startIcon={Edit} aria-label="編輯" />
              <Button variant="text" size="sm" iconOnly startIcon={Download} aria-label="匯出" onClick={done('已匯出檔案')} />
              <Button variant="text" size="sm" iconOnly startIcon={Share2} aria-label="分享" onClick={done('已複製分享連結', 'neutral')} />
            </ButtonGroup>
          </ToolbarFrame>
          <ExampleCaption>✅ 同類操作用間距分組。</ExampleCaption>
          <ToolbarFrame title="檔案操作">
            <ButtonGroup>
              <Button variant="text" size="sm" iconOnly startIcon={Edit} aria-label="編輯" />
              <Button variant="text" size="sm" iconOnly startIcon={Download} aria-label="匯出" onClick={done('已匯出檔案')} />
              <ButtonDivider />
              {/* 列上看得見的 danger 只准「高頻且可逆」(action-bar.spec.md「danger 可見性」)→ 移到垃圾桶、可還原;2026-12-10 BL-379 M-09 前是不可復原的刪除 */}
              <ConfirmTrash noun="檔案" target="「2026 Q3 營收報告.pdf」">{(open) => <Button variant="text" danger size="sm" iconOnly startIcon={Trash2} aria-label="移到垃圾桶" onClick={open} />}</ConfirmTrash>
            </ButtonGroup>
          </ToolbarFrame>
          <ExampleCaption>✅ 刪除與編輯分組。</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="關閉按鈕前一定要加線"
        note="把關閉按鈕放在最末，與其他操作隔開，避免誤觸。"
      >
        <ToolbarFrame title="面板">
          <ButtonGroup>
            <Button variant="text" size="sm" iconOnly startIcon={Edit} aria-label="編輯" />
            <Button variant="text" size="sm" iconOnly startIcon={Share2} aria-label="分享" onClick={done('已複製分享連結', 'neutral')} />
            <ButtonDivider />
            <CloseToolbar>{(close) => <Button iconOnly dismiss size="sm" startIcon={XIcon} aria-label="關閉" onClick={close} />}</CloseToolbar>
          </ButtonGroup>
        </ToolbarFrame>
        <ExampleCaption>關閉放最後。</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="外觀相同、用途不同時可加線"
        note="同為有框或同為無框時，依功能分組。危險操作也按用途判斷。"
      >
          <ToolbarFrame title="文件">
            <ButtonGroup>
              <Button variant="text" size="sm" iconOnly startIcon={Edit} aria-label="編輯" />
              <Button variant="text" size="sm" iconOnly startIcon={Save} aria-label="儲存" onClick={done('已儲存文件')} />
              <ButtonDivider />
              <Button variant="text" size="sm" iconOnly startIcon={Share2} aria-label="分享" onClick={done('已複製分享連結', 'neutral')} />
              <DemoMenu items={['邀請成員', { label: '匯出 PDF', done: '已匯出 PDF' }]}><Button variant="text" size="sm" iconOnly startIcon={MoreVertical} aria-label="更多" /></DemoMenu>
            </ButtonGroup>
          </ToolbarFrame>
          <ExampleCaption>編輯和協作可以分開。</ExampleCaption>
          <ToolbarFrame title="檔案">
            <ButtonGroup>
              <Button variant="text" size="sm" iconOnly startIcon={Edit} aria-label="編輯" />
              <Button variant="text" size="sm" iconOnly startIcon={Share2} aria-label="分享" onClick={done('已複製分享連結', 'neutral')} />
              <ButtonDivider />
              <ConfirmTrash noun="檔案" target="「2026 Q3 營收報告.pdf」">{(open) => <Button variant="text" danger size="sm" iconOnly startIcon={Trash2} aria-label="移到垃圾桶" onClick={open} />}</ConfirmTrash>
            </ButtonGroup>
          </ToolbarFrame>
          <ExampleCaption>刪除可與其他用途的操作分開。</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="有框接無框時，通常不加線"
        note="外觀已能區分兩組。若還需要區分不同功能，仍可保留分隔線。"
      >
        <ToolbarFrame title="專案列表">
          <ButtonGroup>
            <Button variant="tertiary" size="sm" startIcon={Download} onClick={done('已匯出專案列表')}>匯出</Button>
            <Button variant="primary" size="sm" startIcon={Plus} onClick={done('已新增「未命名專案」')}>新增</Button>
            <Button variant="text" size="sm" iconOnly startIcon={RefreshCw} aria-label="重新載入" onClick={done('已重新載入專案列表')} />
          </ButtonGroup>
        </ToolbarFrame>
        <ExampleCaption>有框與無框的分界已經清楚。</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="群組的「更多」右側要加線"
        note="它代表這一組的結尾，右邊即使接工具也要隔開。"
      >
        <ToolbarFrame title="資料管理">
          <ButtonGroup>
            <Button variant="text" size="sm" startIcon={Upload}>上傳</Button>
            <DemoMenu items={['從雲端硬碟匯入', '上傳整個資料夾']}><Button variant="text" size="sm" iconOnly startIcon={MoreVertical} aria-label="更多上傳操作" /></DemoMenu>
            <ButtonDivider />
            <Button variant="text" size="sm" iconOnly startIcon={RefreshCw} aria-label="重新載入" onClick={done('已重新載入資料')} />
            <SettingsMenuTrigger><Button variant="text" size="sm" iconOnly startIcon={Settings} aria-label="設定" /></SettingsMenuTrigger>
          </ButtonGroup>
        </ToolbarFrame>
        <ExampleCaption>群組選單在此結束。</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="無框操作接無框工具時要加線"
        note="兩邊都是無框按鈕時，在第一個工具前標出分界。"
      >
          {/* 有框結尾那一面 = 上方「不觸發 — 有框 ↔ 無框接壤」那則的同一條操作列,這裡不再畫一次(稽核 L132:同一條操作列不重複出現) */}
          <ToolbarFrame title="資料表">
            <ButtonGroup>
              <Toggle>{(on, flip) => <Button variant="text" size="sm" iconOnly startIcon={Filter} aria-label="篩選" pressed={on} onClick={flip} />}</Toggle>
              <Toggle>{(on, flip) => <Button variant="text" size="sm" iconOnly startIcon={ArrowUpDown} aria-label="排序" pressed={on} onClick={flip} />}</Toggle>
              <ButtonDivider />
              <Button variant="text" size="sm" iconOnly startIcon={RefreshCw} aria-label="重新載入" onClick={done('已重新載入資料表')} />
              <SettingsMenuTrigger><Button variant="text" size="sm" iconOnly startIcon={Settings} aria-label="設定" /></SettingsMenuTrigger>
            </ButtonGroup>
          </ToolbarFrame>
          <ExampleCaption>重新載入前加線。</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="工具始終靠右"
        note="調整操作靠左或靠右時，分隔線仍依相鄰按鈕的用途與外觀決定。"
      >
          <ToolbarFrame title="專案列表">
            <ButtonGroup>
              <Button variant="tertiary" size="sm" startIcon={Download} onClick={done('已匯出專案列表')}>匯出</Button>
              <Button variant="primary" size="sm" startIcon={Plus} onClick={done('已新增「未命名專案」')}>新增</Button>
              <Button variant="text" size="sm" iconOnly startIcon={RefreshCw} aria-label="重新載入" onClick={done('已重新載入專案列表')} />
              <SettingsMenuTrigger><Button variant="text" size="sm" iconOnly startIcon={Settings} aria-label="設定" /></SettingsMenuTrigger>
            </ButtonGroup>
          </ToolbarFrame>
          <ExampleCaption>靠右時，有框按鈕接無框工具。</ExampleCaption>
          <ToolbarFrame>
            <ButtonGroup>
              <Button variant="primary" size="sm" startIcon={Plus} onClick={done('已新增「未命名專案」')}>新增</Button>
              <Button variant="tertiary" size="sm" startIcon={Download} onClick={done('已匯出專案列表')}>匯出</Button>
            </ButtonGroup>
            <ButtonGroup>
              <Button variant="text" size="sm" iconOnly startIcon={RefreshCw} aria-label="重新載入" onClick={done('已重新載入專案列表')} />
              <SettingsMenuTrigger><Button variant="text" size="sm" iconOnly startIcon={Settings} aria-label="設定" /></SettingsMenuTrigger>
            </ButtonGroup>
          </ToolbarFrame>
          <ExampleCaption>靠左時，中間已有留白。</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="先找固定工具，再決定「更多」的位置"
        note="看看有沒有重新載入、設定等工具。只有「更多」時，它仍屬於原本的操作。"
      >
          <ToolbarFrame title="資料表">
            <ButtonGroup>
              <Toggle>{(on, flip) => <Button variant="text" size="sm" iconOnly startIcon={Filter} aria-label="篩選" pressed={on} onClick={flip} />}</Toggle>
              <Toggle>{(on, flip) => <Button variant="text" size="sm" iconOnly startIcon={ArrowUpDown} aria-label="排序" pressed={on} onClick={flip} />}</Toggle>
              <ButtonDivider />
              <Button variant="text" size="sm" iconOnly startIcon={RefreshCw} aria-label="重新載入" onClick={done('已重新載入資料表')} />
              <DemoMenu items={[{ label: '匯出 CSV', done: '已匯出 CSV' }, '列印']}><Button variant="text" size="sm" iconOnly startIcon={MoreVertical} aria-label="全部操作" /></DemoMenu>
            </ButtonGroup>
          </ToolbarFrame>
          <ExampleCaption>有固定工具，從重新載入開始分組。</ExampleCaption>
          <ToolbarFrame title="篩選列">
            <ButtonGroup>
              <Toggle>{(on, flip) => <Button variant="text" size="sm" iconOnly startIcon={Filter} aria-label="篩選" pressed={on} onClick={flip} />}</Toggle>
              <Toggle>{(on, flip) => <Button variant="text" size="sm" iconOnly startIcon={ArrowUpDown} aria-label="排序" pressed={on} onClick={flip} />}</Toggle>
              <DemoMenu items={['儲存這組篩選', '清除全部條件']}><Button variant="text" size="sm" iconOnly startIcon={MoreVertical} aria-label="全部操作" /></DemoMenu>
              <ButtonDivider />
              <CloseToolbar>{(close) => <Button iconOnly dismiss size="sm" startIcon={XIcon} aria-label="關閉" onClick={close} />}</CloseToolbar>
            </ButtonGroup>
          </ToolbarFrame>
          <ExampleCaption>沒有固定工具，只隔開關閉按鈕。</ExampleCaption>
      </TutorialRule>

    </TutorialPage>
  ),
}

/* ── 標題列:議題頁頁首(2026-12-04 BL-183)── 標題 + 業務按鈕,規則 action-bar.spec.md 七「搜尋框 / 標題」+「末端溢出的操作列」:
   ① 標題是列裡唯一可壓縮的項目:外層 flex-1 + 明確下限(TITLE_ROW_TITLE_MIN,與 TITLE_ROW_TITLE_GAP 同住 stories-helpers/scene/title-row.ts)、沒有上限 —— 拿剩下的全部寬,碰到按鈕(差一個 loose)才截斷,
      截斷才出全文(TruncatedText,同 header-canonical.stories.tsx SingleRow 與浮層標題);與按鈕的間距 = loose:ChromeHeader 的欄距 gap-2 + 標題自己補的外距。
   ② 按鈕不靠被擠(hook 設 flex-shrink: 0);useOverflowCollapse 的容器 = ChromeHeader 的 contentRowRef(放 children 的那一列:單列時就是頁首本身,
      帶分頁列時是第一列 —— header-canonical.spec.md「Layer 3」,2026-12-06 BL-253),標題不註冊 —— hook 量的時候標題以下限計,
      所以按鈕在第幾階只看頁首寬,與標題長短無關;「下限 + loose + 這一階的按鈕」放不下才往下一階。
   ③ 降級照末端溢出:封存(低頻,priority 最低、不給 iconOnlyFallback)最先收進「…」;編輯 / 分享(圖示本身認得出 = 第四節脈絡無關那一類
      【AI 推導:示範】)依 priority 先只剩圖示,兩顆都只剩圖示仍放不下才收進「…」;主按鈕「指派」priority 最高、不給 → 一直留著字,最後才收。
   誰先收、誰能只剩圖示由產品決定;這裡的值是示範【AI 推導】。結果該出現在畫面上的(編輯、指派、匯入、統計、建立任務)不接(同檔頭 F-S2 說明)。
   閘 scripts/gates/browser/action-bar-toolbar-invariant.mjs「標題列」段:test-only「收合量測:標題列」兩組按鈕 × 短 / 長標題,同寬逐格量。 */
interface TitleRowAction { id: string; label: string; icon: LucideIcon; priority: number; variant: 'primary' | 'tertiary'; iconOnlyFallback?: boolean; done?: (subject: string) => string; doneVariant?: Parameters<typeof done>[1] }
/** 議題頁頁首:有低頻項(封存)—— 第一步是把它收進「…」 */
const ISSUE_TITLE_ROW_ACTIONS: TitleRowAction[] = [
  { id: 'edit', label: '編輯', icon: Edit, priority: 2, variant: 'tertiary', iconOnlyFallback: true },
  { id: 'share', label: '分享', icon: Share2, priority: 1, variant: 'tertiary', iconOnlyFallback: true, done: (key) => `已複製 ${key} 的連結`, doneVariant: 'neutral' },
  { id: 'archive', label: '封存', icon: Archive, priority: 0, variant: 'tertiary', done: (key) => `已封存 ${key}` },
  { id: 'assign', label: '指派', icon: UserPlus, priority: 5, variant: 'primary' },
]
/** 專案頁首:沒有低頻項 —— 第一步就是只剩圖示(下游回報的頁首:專案名 + 匯入 / 統計 / 建立,BL-183)。只給量測用 */
const PROJECT_TITLE_ROW_ACTIONS: TitleRowAction[] = [
  { id: 'import', label: '匯入', icon: Upload, priority: 1, variant: 'tertiary', iconOnlyFallback: true },
  { id: 'stats', label: '統計', icon: BarChart3, priority: 2, variant: 'tertiary', iconOnlyFallback: true },
  { id: 'create', label: '建立任務', icon: Plus, priority: 5, variant: 'primary' },
]
/** 一列標題列的內容:標題全文 + 按鈕結果訊息裡指稱它的字(議題編號 / 專案名) */
interface TitleRowSubject { title: string; subject: string }
const TITLE_ROW_SHORT: TitleRowSubject = { title: 'PROJ-1388 登入頁錯字', subject: 'PROJ-1388' }
const TITLE_ROW_LONG: TitleRowSubject = { title: 'PROJ-1423 結帳頁在 Safari 無法送出訂單', subject: 'PROJ-1423' }
/** 教學頁的四個寬度(同一寬度上下兩列 = 短 / 長標題)。標題下限 160 時實量(2026-12-04):640 全部有字、長標題截斷;520「封存」收進「⋯」;
 *  440「分享」「編輯」只剩圖示;360 只剩主按鈕與「⋯」—— 下限換值後各寬度落在哪一階會跟著變,說明只寫寬度 */
const TITLE_ROW_WIDTHS = [
  { width: 'w-[640px]', caption: '寬 640px' },
  { width: 'w-[520px]', caption: '寬 520px' },
  { width: 'w-[440px]', caption: '寬 440px' },
  { width: 'w-[360px]', caption: '寬 360px' },
]

/** 頁首下的分頁(帶分頁列的標題列;只給量測用):議題頁的活動分頁 */
interface TitleRowTab { value: string; label: string; content: string }
const ISSUE_TITLE_ROW_TABS: TitleRowTab[] = [
  { value: 'comments', label: '留言', content: '林思妤:Safari 17.4 重現,送出鈕按了沒有反應 · 2 小時前' },
  { value: 'history', label: '變更紀錄', content: '陳柏宇 將狀態改為「處理中」· 昨天' },
  { value: 'worklog', label: '工作紀錄', content: '陳柏宇 記錄 1.5 小時:重現與蒐集主控台錯誤 · 昨天' },
]

// @overlay-open-skip: 標題列的「…」只在有收起時出現,選單打開的樣子由 dropdown-menu.stories.tsx 負責;預設打開會 portal 蓋住被量的頁首。
function TitleRow({ title, subject, actions, titleMin = TITLE_ROW_TITLE_MIN, tabs }: TitleRowSubject & { actions: TitleRowAction[]; titleMin?: string; tabs?: TitleRowTab[] }) {
  const { containerRef, registerItem, registerTrigger, overflowIndices, iconOnlyIndices, overflowsAfterCollapse } = useOverflowCollapse<HTMLElement>()
  const header = (
    <ChromeHeader contentRowRef={containerRef} data-title-row="" data-title-row-overflowing={overflowsAfterCollapse ? '' : undefined}
      tabsSlot={tabs ? <TabsList overflow="scroll">{tabs.map((t) => <TabsTrigger key={t.value} value={t.value}>{t.label}</TabsTrigger>)}</TabsList> : undefined}>
      {/* 與按鈕的間距 = loose:ChromeHeader 欄距 gap-2(按鈕之間,第五節「水平間距」)+ 這裡補 loose − gap-2 */}
      <h2 data-title-row-title="" className={cn('flex-1 text-body-lg font-medium text-foreground', titleMin, TITLE_ROW_TITLE_GAP)}>
        <TruncatedText display="block">{title}</TruncatedText>
      </h2>
      {actions.map((a, i) => {
        const iconOnly = iconOnlyIndices.includes(i)
        return (
          <Button key={a.id} ref={registerItem(i, { priority: a.priority, iconOnlyFallback: a.iconOnlyFallback })}
            variant={a.variant} size="sm" startIcon={a.icon} iconOnly={iconOnly} aria-label={iconOnly ? a.label : undefined}
            onClick={a.done ? done(a.done(subject), a.doneVariant) : undefined}
            data-title-row-item={i} data-title-row-priority={a.priority} data-title-row-fallback={a.iconOnlyFallback ? '' : undefined} data-title-row-text={a.label}>
            {iconOnly ? null : a.label}
          </Button>
        )
      })}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button ref={registerTrigger()} variant="text" size="sm" iconOnly startIcon={MoreVertical} aria-label="更多操作" data-title-row-trigger="" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {overflowIndices.map((i) => {
            const a = actions[i]
            return <DropdownMenuItem key={a.id} onSelect={a.done ? done(a.done(subject), a.doneVariant) : undefined}>{a.label}</DropdownMenuItem>
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    </ChromeHeader>
  )
  if (!tabs) return header
  // 帶分頁列:Tabs 包住頁首與內容(header-canonical.stories.tsx「含分頁列」同一個組法;TabsContent 放 ChromeHeader 之外)
  return (
    <Tabs defaultValue={tabs[0].value}>
      {header}
      {tabs.map((t) => (
        <TabsContent key={t.value} value={t.value}>
          <div className="px-[var(--layout-space-loose)] pb-[var(--layout-space-tight)] text-body text-fg-secondary">{t.content}</div>
        </TabsContent>
      ))}
    </Tabs>
  )
}

/** 「群組溢出」範例的格式群(切換鈕)與插入群;priority 是示範【AI 推導】:群組代表(粗體、核取方塊)最高、越後面越早收 */
const RICH_TEXT_FORMAT_TOGGLES: { label: string; icon: LucideIcon; priority: number }[] = [
  { label: '粗體', icon: Bold, priority: 3 },
  { label: '斜體', icon: Italic, priority: 2 },
  { label: '底線', icon: Underline, priority: 1 },
]
const RICH_TEXT_INSERT_ACTIONS: { label: string; icon: LucideIcon; priority: number }[] = [
  { label: '核取方塊', icon: CheckSquare, priority: 5 },
  { label: '圖片', icon: ImageIcon, priority: 4 },
  { label: '提及', icon: AtSign, priority: 3 },
  { label: '表情', icon: Smile, priority: 2 },
  { label: '連結', icon: Link2, priority: 1 },
]

export const Overflow: Story = {
  name: '溢出機制',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="低頻操作先集中在一個「更多」"
        note="用無框圖示按鈕放在末端，不參與主要操作的排序。"
      >
          <ToolbarFrame title="專案">
            <ButtonGroup>
              <Button variant="tertiary" size="sm" startIcon={Download} onClick={done('已匯出專案列表')}>匯出</Button>
              <Button variant="primary" size="sm" startIcon={Plus} onClick={done('已新增「未命名專案」')}>新增</Button>
              <Button variant="text" size="sm" iconOnly startIcon={RefreshCw} aria-label="重新載入" onClick={done('已重新載入專案列表')} />
              <SettingsMenuTrigger><Button variant="text" size="sm" iconOnly startIcon={Settings} aria-label="設定" /></SettingsMenuTrigger>
              <DemoMenu items={[{ label: '封存專案', done: '已封存專案' }, { label: '複製專案範本', done: '已複製專案範本' }]}><Button variant="text" size="sm" iconOnly startIcon={MoreVertical} aria-label="全部操作" /></DemoMenu>
            </ButtonGroup>
          </ToolbarFrame>
          <ExampleCaption>有框操作直接接工具。</ExampleCaption>
          <ToolbarFrame title="資料表">
            <ButtonGroup>
              <Toggle>{(on, flip) => <Button variant="text" size="sm" iconOnly startIcon={Filter} aria-label="篩選" pressed={on} onClick={flip} />}</Toggle>
              <Toggle>{(on, flip) => <Button variant="text" size="sm" iconOnly startIcon={ArrowUpDown} aria-label="排序" pressed={on} onClick={flip} />}</Toggle>
              <ButtonDivider />
              <Button variant="text" size="sm" iconOnly startIcon={RefreshCw} aria-label="重新載入" onClick={done('已重新載入資料表')} />
              <DemoMenu items={[{ label: '匯出 CSV', done: '已匯出 CSV' }, '列印']}><Button variant="text" size="sm" iconOnly startIcon={MoreVertical} aria-label="全部操作" /></DemoMenu>
            </ButtonGroup>
          </ToolbarFrame>
          <ExampleCaption>無框操作與工具之間加線。</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="合在一起會混淆時，各組才分開收納"
        note="格式和插入各自收合，在群組選單右側加線。用左右鍵在工具間移動。"
      >
        {/* 2026-12-19 BL-633:用 DS 的 Toolbar —— 每一組的收合鈕、選單、組與組之間的分隔線由 Toolbar 放;
            空間不夠時照第七節收(格式 / 插入群收進自己的收合鈕,群組代表留著);整條工具列一個 Tab 停點,← → 換鈕 */}
        <ToolbarFrame>
          <Toolbar aria-label="訊息格式">
            {/* 群組 A：文字格式 + 溢出(常駐:刪除線、程式碼格式本來就收在選單裡) */}
            <ToolbarGroup overflow={{ label: '更多格式', icon: ChevronDown, children: [<DropdownMenuItem key="strike">套用刪除線</DropdownMenuItem>, <DropdownMenuItem key="code">套用程式碼格式</DropdownMenuItem>] }}>
              {RICH_TEXT_FORMAT_TOGGLES.map((t) => (
                <ToolbarItem key={t.label} priority={t.priority} menuItem={<DropdownMenuItem startIcon={t.icon}>{t.label}</DropdownMenuItem>}>
                  {({ itemProps }) => <Toggle>{(on, flip) => <Button {...itemProps} variant="text" size="sm" iconOnly startIcon={t.icon} aria-label={t.label} pressed={on} onClick={flip} />}</Toggle>}
                </ToolbarItem>
              ))}
            </ToolbarGroup>
            {/* 群組 B：插入元素(全部攤開;放不下時從尾端收進 +) */}
            <ToolbarGroup overflow={{ label: '更多插入', icon: Plus, children: [<DropdownMenuItem key="table">插入表格</DropdownMenuItem>, <DropdownMenuItem key="hr">插入分隔線</DropdownMenuItem>] }}>
              {RICH_TEXT_INSERT_ACTIONS.map((a) => (
                <ToolbarItem key={a.label} priority={a.priority} menuItem={<DropdownMenuItem startIcon={a.icon}>{a.label}</DropdownMenuItem>}>
                  <Button variant="text" size="sm" iconOnly startIcon={a.icon} aria-label={a.label} />
                </ToolbarItem>
              ))}
            </ToolbarGroup>
            {/* 群組 C：歷史操作(無溢出;高頻,不包 ToolbarItem = 不收) */}
            <ToolbarGroup>
              <Button variant="text" size="sm" iconOnly startIcon={Undo2} aria-label="復原" />
              <Button variant="text" size="sm" iconOnly startIcon={Redo2} aria-label="重做" />
            </ToolbarGroup>
          </Toolbar>
        </ToolbarFrame>
        <ExampleCaption>格式有自己的選單，插入與歷史操作保持展開。</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="先縮短標題，再收起按鈕"
        note="比較同寬的兩列。按鈕何時收起取決於可用寬度，滑過截短的標題可讀全文。"
      >
        {TITLE_ROW_WIDTHS.map(({ width, caption }) => (
          <Fragment key={width}>
            <div className={cn('flex flex-col', width)}>
              <TitleRow {...TITLE_ROW_SHORT} actions={ISSUE_TITLE_ROW_ACTIONS} />
              <TitleRow {...TITLE_ROW_LONG} actions={ISSUE_TITLE_ROW_ACTIONS} />
            </div>
            <ExampleCaption>{caption}</ExampleCaption>
          </Fragment>
        ))}
      </TutorialRule>
    </TutorialPage>
  ),
}

export const CommonMistakes: Story = {
  name: '常見錯誤',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="❌ 把重新載入混在任務操作中"
        note="分享是文件操作。重新載入和設定放在右側工具區。"
      >
          <ToolbarFrame title="文件">
            <ButtonGroup>
              {/* ↺ 是工具操作，放在業務層是錯的 */}
              <Button variant="text" size="sm" iconOnly startIcon={RefreshCw} aria-label="重新載入" onClick={done('已重新載入文件清單')} />
              <Button variant="text" size="sm" iconOnly startIcon={Share2} aria-label="分享" onClick={done('已複製分享連結', 'neutral')} />
              <ButtonDivider />
              <SettingsMenuTrigger><Button variant="text" size="sm" iconOnly startIcon={Settings} aria-label="設定" /></SettingsMenuTrigger>
            </ButtonGroup>
          </ToolbarFrame>
          <ExampleCaption warn>❌ 分享與重新載入混在一起。</ExampleCaption>
          <ToolbarFrame title="文件">
            <ButtonGroup>
              {/* 業務層(2026-12-10 BL-379 M-09:修前這裡是攤在列上、不可復原的刪除 → 換成分享;刪除該收進溢出,見「排列與結構」) */}
              <Button variant="text" size="sm" iconOnly startIcon={Share2} aria-label="分享" onClick={done('已複製分享連結', 'neutral')} />
              <ButtonDivider />
              {/* 工具層：↺ 在業務層右側末端 */}
              <Button variant="text" size="sm" iconOnly startIcon={RefreshCw} aria-label="重新載入" onClick={done('已重新載入文件清單')} />
              <SettingsMenuTrigger><Button variant="text" size="sm" iconOnly startIcon={Settings} aria-label="設定" /></SettingsMenuTrigger>
            </ButtonGroup>
          </ToolbarFrame>
          <ExampleCaption>✅ 重新載入和設定放在一起。</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="❌ 用主要按鈕顯示設定"
        note="工具使用無框圖示，讓讀者先看到主要操作。"
      >
          <ToolbarFrame title="專案">
            <ButtonGroup>
              <Button variant="primary" size="sm" startIcon={Plus} onClick={done('已新增「未命名專案」')}>新增</Button>
              <SettingsMenuTrigger><Button variant="primary" size="sm" startIcon={Settings}>設定</Button></SettingsMenuTrigger>
            </ButtonGroup>
          </ToolbarFrame>
          <ExampleCaption warn>❌ 設定比文件操作更醒目。</ExampleCaption>
          <ToolbarFrame title="專案">
            <ButtonGroup>
              <Button variant="primary" size="sm" startIcon={Plus} onClick={done('已新增「未命名專案」')}>新增</Button>
              <SettingsMenuTrigger><Button variant="text" size="sm" iconOnly startIcon={Settings} aria-label="設定" /></SettingsMenuTrigger>
            </ButtonGroup>
          </ToolbarFrame>
          <ExampleCaption>✅ 設定改用無框圖示。</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="❌ 用分隔線夾住固定工具"
        note="工具與任務操作之間已有分隔線時，工具之間不必再加。"
      >
          <ToolbarFrame title="任務">
            <ButtonGroup>
              <Button variant="text" size="sm" startIcon={Plus} onClick={done('已新增「未命名任務」')}>新增</Button>
              <ButtonDivider />
              <SettingsMenuTrigger><Button variant="text" size="sm" iconOnly startIcon={Settings} aria-label="設定" /></SettingsMenuTrigger>
              <ButtonDivider />
              <DemoMenu items={[{ label: '匯出任務', done: '已匯出任務' }, { label: '封存已完成', done: '已封存已完成的任務' }]}><Button variant="text" size="sm" iconOnly startIcon={MoreVertical} aria-label="更多" /></DemoMenu>
            </ButtonGroup>
          </ToolbarFrame>
          <ExampleCaption warn>❌ 設定兩側都加了線。</ExampleCaption>
          <ToolbarFrame title="任務">
            <ButtonGroup>
              <Button variant="text" size="sm" startIcon={Plus} onClick={done('已新增「未命名任務」')}>新增</Button>
              <ButtonDivider />
              <SettingsMenuTrigger><Button variant="text" size="sm" iconOnly startIcon={Settings} aria-label="設定" /></SettingsMenuTrigger>
              <DemoMenu items={[{ label: '匯出任務', done: '已匯出任務' }, { label: '封存已完成', done: '已封存已完成的任務' }]}><Button variant="text" size="sm" iconOnly startIcon={MoreVertical} aria-label="更多" /></DemoMenu>
            </ButtonGroup>
          </ToolbarFrame>
          <ExampleCaption>✅ 只在工具區前加線。</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="例外：無框、字寬固定的下拉按鈕，兩側的線都留"
        note="段落樣式預留最長選項的寬度。兩側加線，才看得出箭頭屬於哪個按鈕。"
      >
          <ToolbarFrame>
            <ButtonGroup>
              <Button variant="text" size="sm" iconOnly startIcon={Undo2} aria-label="復原" />
              <Button variant="text" size="sm" iconOnly startIcon={Redo2} aria-label="重做" />
              <ButtonDivider />
              <ParagraphStyleMenu />
              <ButtonDivider />
              <Toggle>{(on, flip) => <Button variant="text" size="sm" iconOnly startIcon={Bold} aria-label="粗體" pressed={on} onClick={flip} />}</Toggle>
              <Toggle>{(on, flip) => <Button variant="text" size="sm" iconOnly startIcon={Italic} aria-label="斜體" pressed={on} onClick={flip} />}</Toggle>
              <Toggle>{(on, flip) => <Button variant="text" size="sm" iconOnly startIcon={Underline} aria-label="底線" pressed={on} onClick={flip} />}</Toggle>
            </ButtonGroup>
          </ToolbarFrame>
          <ExampleCaption>✅ 箭頭和段落樣式在同一組。</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="❌ 在整列的「更多」前加線"
        note="沒有固定工具時，直接接續同組操作。"
      >
          <ToolbarFrame title="文件">
            <ButtonGroup>
              <Button variant="text" size="sm" startIcon={Upload}>上傳</Button>
              <Button variant="text" size="sm" startIcon={Download} onClick={done('已匯出 3 份文件')}>匯出</Button>
              <ButtonDivider />
              <DemoMenu items={['移動到資料夾', { label: '複製連結', done: '已複製連結', doneVariant: 'neutral' }]}><Button variant="text" size="sm" iconOnly startIcon={MoreVertical} aria-label="更多" /></DemoMenu>
            </ButtonGroup>
          </ToolbarFrame>
          <ExampleCaption warn>❌ 多了一條分隔線。</ExampleCaption>
          <ToolbarFrame title="文件">
            <ButtonGroup>
              <Button variant="text" size="sm" startIcon={Upload}>上傳</Button>
              <Button variant="text" size="sm" startIcon={Download} onClick={done('已匯出 3 份文件')}>匯出</Button>
              <DemoMenu items={['移動到資料夾', { label: '複製連結', done: '已複製連結', doneVariant: 'neutral' }]}><Button variant="text" size="sm" iconOnly startIcon={MoreVertical} aria-label="更多" /></DemoMenu>
            </ButtonGroup>
          </ToolbarFrame>
          <ExampleCaption>✅「更多」緊接同組操作。</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="❌ 同等重要的按鈕只有一個帶圖示"
        note="同一層級的操作要一致，一起加上圖示或一起省略。"
      >
          <ToolbarFrame title="檔案">
            <ButtonGroup>
              <Button variant="text" size="sm" startIcon={Upload}>上傳</Button>
              <Button variant="text" size="sm" onClick={done('已匯出檔案')}>匯出</Button>
            </ButtonGroup>
          </ToolbarFrame>
          <ExampleCaption warn>❌ 圖示不一致。</ExampleCaption>
          <ToolbarFrame title="檔案">
            <ButtonGroup>
              <Button variant="text" size="sm" startIcon={Upload}>上傳</Button>
              <Button variant="text" size="sm" startIcon={Download} onClick={done('已匯出檔案')}>匯出</Button>
            </ButtonGroup>
          </ToolbarFrame>
          <ExampleCaption>✅ 兩個操作都帶圖示。</ExampleCaption>
      </TutorialRule>
    </TutorialPage>
  ),
}

/** 關閉之後原位留「重新顯示」把它叫回來(同 ToolbarFrame 的「重新開啟」) */
function DismissibleAlert() {
  const [open, setOpen] = useState(true)
  if (!open) return <Button variant="tertiary" size="sm" className="self-start" onClick={() => setOpen(true)}>重新顯示通知</Button>
  return (
    <Alert
      variant="info"
      title="系統將於今晚 23:00 維護"
      description="維護期間約 30 分鐘無法存檔,請先儲存進行中的文件。"
      onDismiss={() => setOpen(false)}
    />
  )
}

export const DismissVsDanger: Story = {
  name: '取消與危險動作的語意區分',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="只關閉訊息"
        note="用 dismiss 顯示低調的關閉圖示，保留資料。"
      >
          {/* 稽核 L098 / B07:關閉通知直接用 DS 的 Alert(它的 ✕ 就是 Button iconOnly dismiss),不另刻一條假的通知列 */}
          <DismissibleAlert />
          <ExampleCaption>✅ 按關閉可收起通知。</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="刪除資料"
        note="用 danger 和垃圾桶圖示提醒使用者，這個操作會移除資料。"
      >
          <ToolbarFrame title="專案 ACME-1234">
            <ConfirmDelete noun="專案" target="專案 ACME-1234">{(open) => <Button iconOnly variant="text" danger size="sm" startIcon={Trash2} aria-label="刪除專案" onClick={open} />}</ConfirmDelete>
          </ToolbarFrame>
          <ExampleCaption>✅ 刪除會要求確認。</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="❌ 把關閉和刪除混用"
        note="顏色與圖示要符合點擊後的結果，避免讓人誤判。"
      >
          <ToolbarFrame title="專案 ACME-1234">
            <ConfirmDelete noun="專案" target="專案 ACME-1234">{(open) => <Button iconOnly dismiss size="sm" startIcon={Trash2} aria-label="刪除" onClick={open} />}</ConfirmDelete>
          </ToolbarFrame>
          <ExampleCaption warn>❌ 刪除看起來像關閉。</ExampleCaption>
          <ToolbarFrame title="匯入結果">
            <CloseToolbar>{(close) => <Button iconOnly variant="text" danger size="sm" startIcon={XIcon} aria-label="關閉" onClick={close} />}</CloseToolbar>
          </ToolbarFrame>
          <ExampleCaption warn>❌ 關閉看起來像刪除。</ExampleCaption>
      </TutorialRule>
    </TutorialPage>
  ),
}

/* ── 收合量測(test-only)── 客服回覆編輯器的富文字工具列,群組溢出(action-bar.spec.md 第六節)+ 空間不足時的降級(第七節)。
   做法是 DS 的 `Toolbar`(patterns/action-bar/toolbar.tsx,2026-12-19 BL-633;量法仍是 hooks/use-overflow-items.ts `useOverflowCollapse`):格式 / 插入 / 段落三群各自一顆觸發鈕,
   「全螢幕」是單一按鈕的群組(第七節第 3 條:不需要溢出,空間極端不足時整個隱藏,它左邊那條分隔線一起藏)。
   誰先收(priority,數字越大越晚收)由產品決定;這裡的值是示範【AI 推導】:插入群的低頻項 0 → 格式群的低頻項 1 → 各群次要項 2–4
   → 全螢幕 5 → 群組代表 6(第七節的順序:先收各群低頻項、再收到只剩群組代表、單一按鈕的群組在極窄時整個隱藏)。
   閘 scripts/gates/browser/action-bar-toolbar-invariant.mjs「收合」段改第一個 [data-collapse-frame] 的寬逐格量(讀 Toolbar 蓋的 data-toolbar-*):
   全部放得下 → 不收、沒有觸發鈕;放不下 → 依 priority 收、收了東西的那一組才出觸發鈕、再放回一顆就放不下。
   2026-11-29(BL-040):有觸發鈕的群組留一顆代表(priority 最高的,第七節第 2 條)—— 極窄時不會剩觸發鈕夾在兩條線之間;
   段落群的觸發鈕常駐(ToolbarGroup overflow 給 children = hook registerTrigger(group, { pinned: true }):標題 / 程式碼區塊這些低頻樣式本來就收在選單裡,放不下時同一群再收進同一個選單)【AI 推導:示範】;
   能收的都收了仍放不下 → 工具列帶 data-toolbar-overflowing(hook 的 overflowsAfterCollapse,窄寬怎麼辦由產品決定)。 */
interface RichTextAction { id: string; label: string; icon: LucideIcon; priority: number }
interface RichTextGroup { group: string; actions: RichTextAction[]; trigger?: { label: string; icon: LucideIcon; pinned?: boolean; permanent?: string[] } }
const RICH_TEXT_GROUPS: RichTextGroup[] = [
  {
    group: 'format', trigger: { label: '更多格式', icon: ChevronDown },
    actions: [
      { id: 'bold', label: '粗體', icon: Bold, priority: 6 },
      { id: 'italic', label: '斜體', icon: Italic, priority: 4 },
      { id: 'underline', label: '底線', icon: Underline, priority: 3 },
      { id: 'strike', label: '刪除線', icon: Strikethrough, priority: 1 },
      { id: 'code', label: '行內程式碼', icon: Code, priority: 1 },
    ],
  },
  {
    group: 'insert', trigger: { label: '更多插入', icon: Plus },
    actions: [
      { id: 'link', label: '連結', icon: Link2, priority: 6 },
      { id: 'image', label: '圖片', icon: ImageIcon, priority: 4 },
      { id: 'mention', label: '提及同事', icon: AtSign, priority: 2 },
      { id: 'emoji', label: '表情符號', icon: Smile, priority: 0 },
      { id: 'checklist', label: '待辦清單', icon: CheckSquare, priority: 0 },
    ],
  },
  {
    group: 'paragraph', trigger: { label: '更多段落樣式', icon: ChevronDown, pinned: true, permanent: ['標題 1', '標題 2', '程式碼區塊'] },
    actions: [
      { id: 'bullets', label: '項目符號清單', icon: List, priority: 6 },
      { id: 'numbers', label: '編號清單', icon: ListOrdered, priority: 3 },
      { id: 'quote', label: '引言', icon: Quote, priority: 2 },
    ],
  },
  { group: 'fullscreen', actions: [{ id: 'fullscreen', label: '全螢幕編輯', icon: Maximize2, priority: 5 }] },
]

// @overlay-open-skip: 收合量測是 test-only 的寬度量測 story,量的是工具列本身(哪些鈕收起、哪一組出觸發鈕);觸發鈕的選單預設打開會 portal 蓋住被量的工具列,
// 而且收起時才有內容、寬度足時觸發鈕根本不出現。選單打開的樣子由 dropdown-menu.stories.tsx 負責。
// 2026-12-19 BL-633:改用 DS 的 Toolbar(toolbar.tsx)—— 產品只給分群、priority、收起時的選單項;觸發鈕、選單、分隔線、整組藏線都由 Toolbar 做。
// 閘讀 Toolbar 自己蓋的 data-toolbar-*(項目 / priority / 群組 / 觸發鈕 / 藏線的分隔線 / 收完仍放不下),量到的行為與改用前同一份(hook 沒動)。
function CollapsingRichTextToolbar() {
  return (
    <ChromeHeader>
      <Toolbar aria-label="回覆格式" data-collapse-toolbar="">
        {RICH_TEXT_GROUPS.map((g) => (
          // 群組之間的線由 Toolbar 放:前一組有觸發鈕 → 第五節理由 1;沒出觸發鈕時兩側都是無框圖示鈕 → 理由 2;
          // 單一按鈕的群組(沒有觸發鈕)整組收起時,前面那條線一起藏
          <ToolbarGroup key={g.group}
            overflow={g.trigger && {
              label: g.trigger.label, icon: g.trigger.icon,
              // 常駐觸發鈕:常駐項目在前,收起的項目接在後面(Toolbar 放分隔線)
              children: g.trigger.pinned ? g.trigger.permanent?.map((label) => <DropdownMenuItem key={label}>{label}</DropdownMenuItem>) : undefined,
            }}>
            {g.actions.map((a) => (
              <ToolbarItem key={a.id} priority={a.priority} menuItem={<DropdownMenuItem startIcon={a.icon}>{a.label}</DropdownMenuItem>}>
                <Button variant="text" size="sm" iconOnly startIcon={a.icon} aria-label={a.label} />
              </ToolbarItem>
            ))}
          </ToolbarGroup>
        ))}
      </Toolbar>
    </ChromeHeader>
  )
}

export const CollapseMeasureContract: Story = {
  name: '收合量測:群組溢出',
  tags: ['test-only'],
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-loose)]">
      <div data-collapse-frame="" className="w-full"><CollapsingRichTextToolbar /></div>
      <div className="w-[320px]"><CollapsingRichTextToolbar /></div>
    </div>
  ),
}

/* ── 收合量測:末端溢出先收文字(test-only)── 議題清單頁的工具列:末端溢出(action-bar.spec.md 第六節)+ 空間不足時的降級
   第七節「末端溢出的操作列」第 1–4 條(2026-12-01 BL-144,量法同上方 useOverflowCollapse,項目多給 iconOnlyFallback):
   ① 低頻業務操作(封存已完成)priority 最低、不給 iconOnlyFallback → 最先收進「…」;
   ② 工具操作(重新載入)本來就只有圖示、不註冊給 hook → 維持不變;
   ③ 匯出 / 分享給 iconOnlyFallback(下載、分享的圖示本身認得出 = 第四節「Icon 的適用性」的脈絡無關那一類【AI 推導:示範】)
      → 依 priority 先收成只剩圖示(照 iconOnlyIndices 畫成 Button iconOnly + aria-label,自動 Tooltip,第四節),兩顆都收成圖示之後才收進「…」;
   ④ 主按鈕「新增議題」priority 最高、不給 iconOnlyFallback → 一直留著字,最後才收進「…」(第 3 條「主按鈕最後保留 label」)。
   誰先收、誰能只剩圖示由產品決定;這裡的值是示範【AI 推導】。
   閘 scripts/gates/browser/action-bar-toolbar-invariant.mjs「收文字」段改 [data-label-frame] 的寬逐格量:全部放得下 → 不收;放不下 → 照上面的順序
   一步一步收、退回最後一步就放不下;只剩圖示的那幾顆讀屏名 = 原本的字、有 Tooltip;換樣子時握著焦點的那一顆焦點不掉。 */
// 複製類的 Toast 用 neutral(toast.spec.md 變體表 neutral 例「已複製到剪貼簿」)
interface IssueToolbarAction { id: string; label: string; icon: LucideIcon; priority: number; variant: 'primary' | 'tertiary'; iconOnlyFallback?: boolean; done: string; doneVariant?: Parameters<typeof done>[1] }
const ISSUE_TOOLBAR_ACTIONS: IssueToolbarAction[] = [
  { id: 'export', label: '匯出', icon: Download, priority: 1, variant: 'tertiary', iconOnlyFallback: true, done: '已匯出議題清單' },
  { id: 'share', label: '分享', icon: Share2, priority: 2, variant: 'tertiary', iconOnlyFallback: true, done: '已複製議題清單連結', doneVariant: 'neutral' },
  { id: 'archive', label: '封存已完成', icon: Archive, priority: 0, variant: 'tertiary', done: '已封存 12 筆已完成議題' },
  { id: 'create', label: '新增議題', icon: Plus, priority: 5, variant: 'primary', done: '已新增「未命名議題」' },
]

// @overlay-open-skip: 收文字量測是 test-only 的寬度量測 story,量的是工具列本身(哪些鈕只剩圖示、哪些收起);「…」的選單預設打開會 portal 蓋住被量的工具列,
// 而且收起時才有內容、寬度足時觸發鈕根本不出現。選單打開的樣子由 dropdown-menu.stories.tsx 負責。
function LabelCollapsingIssueToolbar() {
  // 2026-12-19 BL-633:改用 DS 的 Toolbar(末端溢出模式:沒有任何一組給 overflow → 末端「⋯」由 Toolbar 接上,收了東西才出現)
  return (
    <ChromeHeader>
      <span className="shrink-0 mr-[var(--layout-space-loose)] text-body-lg font-medium text-foreground">議題</span>
      <Toolbar aria-label="議題操作" className="justify-end" data-label-toolbar="">
        {ISSUE_TOOLBAR_ACTIONS.map((a, i) => (
          <ToolbarItem key={a.id} priority={a.priority} fallback={a.iconOnlyFallback ? 'iconOnly' : undefined}
            menuItem={<DropdownMenuItem startIcon={a.icon} onSelect={done(a.done, a.doneVariant)}>{a.label}</DropdownMenuItem>}>
            {({ iconOnly, itemProps }) => (
              <Button {...itemProps}
                variant={a.variant} size="sm" startIcon={a.icon} iconOnly={iconOnly} aria-label={iconOnly ? a.label : undefined} onClick={done(a.done, a.doneVariant)}
                data-label-item={i} data-label-priority={a.priority} data-label-fallback={a.iconOnlyFallback ? '' : undefined} data-label-text={a.label}>
                {iconOnly ? null : a.label}
              </Button>
            )}
          </ToolbarItem>
        ))}
        {/* 工具操作本來就只有圖示、不包 ToolbarItem = 不收(第七節第 2 條) */}
        <Button variant="text" size="sm" iconOnly startIcon={RefreshCw} aria-label="重新載入" onClick={done('已重新載入議題清單')} data-label-tool="" />
      </Toolbar>
    </ChromeHeader>
  )
}

export const LabelCollapseMeasureContract: Story = {
  name: '收合量測:末端溢出先收文字',
  tags: ['test-only'],
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-loose)]">
      <div data-label-frame="" className="w-full"><LabelCollapsingIssueToolbar /></div>
      <div className="w-[360px]"><LabelCollapsingIssueToolbar /></div>
    </div>
  ),
}

/* ── 收合量測:標題列(test-only,2026-12-04 BL-183)── 同一個 TitleRow(上方「溢出機制」的標題列),兩組按鈕各一對短 / 長標題框:
   議題頁(有低頻項,第一步是收進「…」)與專案頁首(沒有低頻項,第一步就是只剩圖示 —— 下游回報的那一型;量的時候標題若照樣撐開,
   只有這一型會卡在只剩圖示、放寬變不回有字),另加帶分頁列的議題頁首(2026-12-06 BL-253:收合接在 ChromeHeader 的第一列)。閘 scripts/gates/browser/action-bar-toolbar-invariant.mjs「標題列」段把框改成同一個寬、逐格量:
   每組兩列按鈕在同一階、標題不比下限窄、標題右緣 = 第一顆看得見的按鈕左緣 − loose、列不溢出、按鈕不被擠、退回最後一步就放不下(縮與放兩個方向)。 */
const TITLE_ROW_MEASURE_SETS: { set: string; actions: TitleRowAction[]; short: TitleRowSubject; long: TitleRowSubject; tabs?: TitleRowTab[] }[] = [
  { set: 'issue', actions: ISSUE_TITLE_ROW_ACTIONS, short: TITLE_ROW_SHORT, long: TITLE_ROW_LONG },
  {
    set: 'project', actions: PROJECT_TITLE_ROW_ACTIONS,
    short: { title: '官網改版', subject: '官網改版' }, long: { title: '2027 年度官網全面改版與多語系上線', subject: '2027 年度官網全面改版與多語系上線' },
  },
  // 帶分頁列的議題頁首(2026-12-06 BL-253):收合容器是第一列(contentRowRef),不是外層直向的 header;按鈕與 issue 組同一份
  { set: 'tabs', actions: ISSUE_TITLE_ROW_ACTIONS, short: TITLE_ROW_SHORT, long: TITLE_ROW_LONG, tabs: ISSUE_TITLE_ROW_TABS },
]
export const TitleRowMeasureContract: Story = {
  name: '收合量測:標題列',
  tags: ['test-only'],
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-loose)]">
      {TITLE_ROW_MEASURE_SETS.map(({ set, actions, short, long, tabs }) => (
        <Fragment key={set}>
          <div data-title-set={set} data-title-frame="short" className="w-full"><TitleRow {...short} actions={actions} tabs={tabs} /></div>
          <div data-title-set={set} data-title-frame="long" className="w-full"><TitleRow {...long} actions={actions} tabs={tabs} /></div>
        </Fragment>
      ))}
    </div>
  ),
}

/* ── 收合量測:標題下限隨斷點(test-only,2026-12-04 BL-183)── 同上一則,只把標題下限換成隨視窗斷點變的寫法:確認消費端技術上做得到
   (user 2026-12-04 原話「不要這樣建議不建議，我覺得消費端有很多情境的可能，反正就先不管，確認消費者技術上做得到即可」;值只為了量測,不是建議)。
   閘「標題列」段的斷點案:框寬由閘固定,視窗在斷點兩側來回 —— 標題列寬不變、下限變了,收合也要照當下的下限。 */
const TITLE_ROW_BREAKPOINT_MIN = 'min-w-30 md:min-w-40'
export const TitleRowBreakpointMeasureContract: Story = {
  name: '收合量測:標題下限隨斷點',
  tags: ['test-only'],
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-loose)]">
      {TITLE_ROW_MEASURE_SETS.map(({ set, actions, short, long, tabs }) => (
        <Fragment key={set}>
          <div data-title-set={set} data-title-frame="short" className="w-full"><TitleRow {...short} actions={actions} titleMin={TITLE_ROW_BREAKPOINT_MIN} tabs={tabs} /></div>
          <div data-title-set={set} data-title-frame="long" className="w-full"><TitleRow {...long} actions={actions} titleMin={TITLE_ROW_BREAKPOINT_MIN} tabs={tabs} /></div>
        </Fragment>
      ))}
    </div>
  ),
}

/* ── 收合量測:會縮的下拉(test-only,2026-12-05 BL-183 延伸)── 任務詳情標題下那一排(下游回報的那一排):「類型」「狀態」兩個 Select
   各包在一層會縮、不撐開、宣告了下限的 div + 撐開的空白 + 業務按鈕。規則 action-bar.spec.md 七「搜尋框 / 標題」第一列:可壓縮的項目先縮到下限,
   按鈕才收;按鈕在第幾階只看列寬,與下拉的值長短無關。兩個框同寬、值一短一長;閘 scripts/gates/browser/action-bar-toolbar-invariant.mjs「會縮的子項」段逐格量。
   下限值只為量測【AI 推導】;產品端照規格「越小越好、因地制宜」自訂。 */
const SHRINK_ROW_SELECT_MIN = 'min-w-24'
const SHRINK_ROW_ACTIONS: TitleRowAction[] = [
  { id: 'attach', label: '新增附件', icon: Paperclip, priority: 1, variant: 'tertiary', iconOnlyFallback: true },
  { id: 'link', label: '連結議題', icon: Link2, priority: 2, variant: 'tertiary', iconOnlyFallback: true },
]
const SHRINK_ROW_TYPES = [{ value: 'bug', label: '錯誤' }, { value: 'story', label: '使用者故事' }]
const SHRINK_ROW_STATUSES = [{ value: 'todo', label: '待辦' }, { value: 'review', label: '等待外部安全審查' }]
// @overlay-open-skip: 這一排的「…」只在有收起時出現、Select 的選單由 select.stories.tsx 負責;預設打開會 portal 蓋住被量的那一排(同上方 TitleRow)。
function ShrinkingSelectRow({ subject, type, status }: { subject: string; type: string; status: string }) {
  const [typeValue, setTypeValue] = useState(type)
  const [statusValue, setStatusValue] = useState(status)
  const { containerRef, registerItem, registerTrigger, overflowIndices, iconOnlyIndices, overflowsAfterCollapse } = useOverflowCollapse<HTMLDivElement>()
  return (
    <div ref={containerRef} data-shrink-row="" data-shrink-row-overflowing={overflowsAfterCollapse ? '' : undefined} className="flex w-full min-w-0 items-center gap-2">
      <div data-shrink-row-select="" className={SHRINK_ROW_SELECT_MIN}>
        <Select size="sm" options={SHRINK_ROW_TYPES} value={typeValue} onChange={setTypeValue} aria-label="類型" />
      </div>
      <div data-shrink-row-select="" className={SHRINK_ROW_SELECT_MIN}>
        <Select size="sm" options={SHRINK_ROW_STATUSES} value={statusValue} onChange={setStatusValue} aria-label="狀態" />
      </div>
      <span aria-hidden="true" className="flex-1" />
      {SHRINK_ROW_ACTIONS.map((a, i) => {
        const iconOnly = iconOnlyIndices.includes(i)
        return (
          <Button key={a.id} ref={registerItem(i, { priority: a.priority, iconOnlyFallback: a.iconOnlyFallback })}
            variant={a.variant} size="sm" startIcon={a.icon} iconOnly={iconOnly} aria-label={iconOnly ? a.label : undefined}
            onClick={done(`${subject}:${a.label}`)}
            data-title-row-item={i} data-title-row-priority={a.priority} data-title-row-fallback={a.iconOnlyFallback ? '' : undefined} data-title-row-text={a.label}>
            {iconOnly ? null : a.label}
          </Button>
        )
      })}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button ref={registerTrigger()} variant="text" size="sm" iconOnly startIcon={MoreVertical} aria-label="更多操作" data-title-row-trigger="" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {overflowIndices.map((i) => <DropdownMenuItem key={SHRINK_ROW_ACTIONS[i].id} onSelect={done(`${subject}:${SHRINK_ROW_ACTIONS[i].label}`)}>{SHRINK_ROW_ACTIONS[i].label}</DropdownMenuItem>)}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
export const ShrinkRowMeasureContract: Story = {
  name: '收合量測:會縮的下拉',
  tags: ['test-only'],
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-loose)]">
      <div data-shrink-frame="short" className="w-full"><ShrinkingSelectRow subject="PROJ-1388" type="bug" status="todo" /></div>
      <div data-shrink-frame="long" className="w-full"><ShrinkingSelectRow subject="PROJ-1423" type="story" status="review" /></div>
    </div>
  ),
}
