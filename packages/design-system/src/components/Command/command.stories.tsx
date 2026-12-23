import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState, useEffect, useRef, type MouseEvent, type ReactNode } from 'react'
import { fn } from 'storybook/test'
import {
  Search,
  FileText,
  Folder,
  Settings,
  User,
  LogOut,
  Plus,
  Inbox,
  Star,
  Archive,
  GitBranch,
  Hash,
  Link,
  BellOff,
} from 'lucide-react'
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandLoading,
  CommandGroup,
  CommandItem,
  CommandDialog,
} from './command'
import { Button } from '@/design-system/components/Button/button'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { Tag } from '@/design-system/components/Tag/tag'
import { Badge } from '@/design-system/components/Badge/badge'
import { demoPersonPhoto, samplePersonCard, type DemoPersonName } from '@/design-system/stories-helpers/scene/person-card'
import { ItemInlineAction, ItemSuffix } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { pressLandedOnInner } from '@/design-system/lib/pointer-press'
import { focusAfterCollectionRemoval } from '@/design-system/lib/collection-removal-focus'
import { useCursorMover } from '@/design-system/hooks/use-input-modality'
import { SpecLabel } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Internal/Command/展示',
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          '讓使用者打字縮小範圍，用鍵盤開啟文件、跳到頻道或執行指令。表單需要留下選取值時，單選用 Select，多選用 Combobox。',
      },
    },
  },
}

export default meta
type Story = StoryObj

// 嵌在頁面裡(不在浮層內)的 Command 外框。規格原文(command.spec.md「禁止事項」Inline 那條,兩段逐字):
// 「shadcn 預設範例即 inline 且包 `rounded-lg border shadow-md`」;
// 「允許但**必須自己包有邊框的容器**(rounded + border,對齊 shadcn 同款),圓角值照 `../../tokens/radius/radius.spec.md`(不浮起來的容器 = `rounded-md`)【AI 推導 2026-11-18】」。
// 所以這裡只有圓角 + 邊框,圓角值的出處是 radius.spec.md「`rounded-md`(4px)— 一般元件」那一節的
// 「不浮起來的容器(頁面上的卡片、內嵌通知;DS 目前沒有 Card 元件)」;shadcn 範例的 rounded-lg 與 shadow-md 不照抄
// (https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/examples/command-demo.tsx#L23)——
// 它不是浮層,不加浮層的底色與陰影。跟設計規格頁「元件總覽」同一個樣子;下面四則共用這一份。
function InlineFrame({ children }: { children: ReactNode }) {
  return <div className="max-w-md rounded-md border border-border overflow-hidden">{children}</div>
}

// 範例裡「選了就跳到那一頁」:讀者不會真的離開 Storybook,改在 Actions 面板記一筆要去哪
const openPage = fn().mockName('前往')

/* ═══════════════════════════════════════════════════════════════════════════
   全域指令面板(Cmd+K)— 在產品任何位置叫出,搜尋後跳頁或直接執行動作
   ═══════════════════════════════════════════════════════════════════════════ */
// 每一項選了都先關面板、再看得到結果:換頁的記到 Actions 面板;做完就沒有畫面可看的(封存)跳 Toast,可以復原
const PaletteDemo = () => {
  const [open, setOpen] = useState(false)
  const run = (command: () => void) => () => { setOpen(false); command() }
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((prev) => !prev)
      }
    }
    document.addEventListener('keydown', down)
    return () => document.removeEventListener('keydown', down)
  }, [])

  return (
    <div className="flex flex-col max-w-xl">
      {/* 開對話框的按鈕宣告彈出型別與開合(Radix DialogTrigger 會自動帶;指令面板沒有 DialogTrigger,由按鈕自己寫) */}
      <Button className="self-start" variant="tertiary" startIcon={Search} onClick={() => setOpen(true)} aria-haspopup="dialog" aria-expanded={open}>搜尋或輸入指令…(⌘K)</Button>
      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder="搜尋 issue、人員,或輸入指令…" />
        <CommandEmpty>沒有結果</CommandEmpty>
        <CommandList>
          <CommandGroup heading="最近開啟">
            <CommandItem startIcon={FileText} description="上次開啟:2 天前" onSelect={run(() => openPage('PRD:多工作區切換 v2'))}>PRD:多工作區切換 v2</CommandItem>
            <CommandItem startIcon={FileText} description="上次開啟:3 天前" onSelect={run(() => openPage('Q2 OKR roadmap'))}>Q2 OKR roadmap</CommandItem>
            <CommandItem startIcon={Folder} description="上次開啟:今天" onSelect={run(() => openPage('Platform / 監控'))}>Platform / 監控</CommandItem>
          </CommandGroup>
          <CommandGroup heading="快速動作">
            <CommandItem startIcon={Plus} shortcut="⌘N" onSelect={run(() => openPage('新 issue'))}>建立 issue</CommandItem>
            <CommandItem startIcon={GitBranch} shortcut="⌘B" onSelect={run(() => openPage('分支清單'))}>切換分支…</CommandItem>
            <CommandItem startIcon={Archive} onSelect={run(() => toast({ variant: 'success', title: '已封存這個 issue', action: { label: '復原', onClick: () => toast({ title: '已復原 issue' }) } }))}>封存這個 issue</CommandItem>
          </CommandGroup>
          <CommandGroup heading="帳號">
            <CommandItem startIcon={User} onSelect={run(() => openPage('個人資料'))}>個人資料</CommandItem>
            <CommandItem startIcon={Settings} shortcut="⌘," onSelect={run(() => openPage('偏好設定'))}>偏好設定</CommandItem>
            <CommandItem startIcon={LogOut} onSelect={run(() => openPage('登入頁'))}>登出</CommandItem>
          </CommandGroup>
        </CommandList>
      </CommandDialog>
      <Toaster />
    </div>
  )
}

export const CommandPalette: Story = {
  name: '全域指令面板',
  render: () => (
    <ExampleSection description="按下面的按鈕，或按 ⌘K / Ctrl+K 打開。選一項就關閉面板並立刻執行。輸入「封存」試著封存 issue，再到通知中按「復原」。">
      <PaletteDemo />
    </ExampleSection>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   嵌在頁面裡的清單(不在 Dialog 內)—— 次要用法,必須自帶邊框容器(spec「禁止事項」)
   ═══════════════════════════════════════════════════════════════════════════ */
// 選項要多到需要打字找(門檻:select-menu.spec.md「何時開搜尋」)
const CHANNELS: { name: string; members: number }[] = [
  { name: 'general', members: 248 }, { name: 'announcements', members: 248 }, { name: 'design-system', members: 42 },
  { name: 'frontend', members: 37 }, { name: 'backend', members: 29 }, { name: 'mobile-app', members: 18 },
  { name: 'data-platform', members: 15 }, { name: 'infra-oncall', members: 12 }, { name: 'release-train', members: 54 },
  { name: 'qa', members: 21 }, { name: 'product-feedback', members: 63 }, { name: 'customer-success', members: 33 },
  { name: 'sales-apac', members: 26 }, { name: 'marketing', members: 31 }, { name: 'hiring', members: 14 },
  { name: 'security', members: 9 }, { name: 'finance', members: 11 }, { name: 'legal', members: 6 },
  { name: 'random', members: 197 }, { name: 'office-taipei', members: 88 }, { name: 'office-tokyo', members: 41 },
  { name: 'book-club', members: 23 }, { name: 'lunch', members: 76 }, { name: 'help-it', members: 152 },
]

export const InlineCommand: Story = {
  name: '行內搜尋清單',
  render: () => (
    <ExampleSection description="輸入 office，找出台北和東京辦公室的頻道。按上下鍵移動，按 Enter 選取。找不到時關鍵字會留著，改幾個字就能再找。">
      <InlineFrame>
        <Command label="搜尋頻道">
          <CommandInput placeholder="搜尋頻道…" />
          <CommandEmpty>沒有符合的頻道</CommandEmpty>
          <CommandList>
            <CommandGroup heading="所有頻道">
              {CHANNELS.map((c) => (
                <CommandItem key={c.name} startIcon={Hash} description={`${c.members} 位成員`} onSelect={() => openPage(`#${c.name}`)}>{c.name}</CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </InlineFrame>
    </ExampleSection>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   跳到對話 —— 選項的名字後面與第二行行尾(BL-370)。測試專用:同一種列加上封存鈕的版本就是下面的「對話列的封存鈕」,讀者看那一則;
   這一則給 row-suffix-first-line-invariant.mjs 量沒有列尾操作時的行尾。
   ═══════════════════════════════════════════════════════════════════════════ */
// 位置照 row-suffix.spec.md「列後面的東西:三個位置」「一翻兩瞪眼:這樣東西放哪」:時間每一列都有、要上下比較 → 第一行行尾(`tag`,第 3 題);
// 未讀數第一行塞不下 → 第二行行尾(`descriptionLineEndContent`,同題);「外部」只有部分人有、補充這個名字 → 名字後面(`labelEndContent`,第 4 題)。
// 這幾列右邊沒有操作 → 沒有列尾;選了就開那段對話。資料同「列後面的三個位置」的聊天列表(item-anatomy.stories.tsx CONVERSATIONS),這裡是可以打字找、方向鍵選的版本。
const RECENT_CONVERSATIONS: { name: DemoPersonName; preview: string; time: string; unread: number; external?: boolean }[] = [
  { name: 'Ada Chen', preview: '首頁主視覺我改了第三版,你有空幫我看一下配色', time: '10:42', unread: 3 },
  { name: 'Carol Lee', preview: '合約已經回簽,掃描檔放在共用資料夾', time: '09:15', unread: 12, external: true },
  { name: 'Bob Wang', preview: 'API 文件更新好了', time: '昨天', unread: 0 },
  { name: 'Dave Lin', preview: '回歸測試全數通過,可以排上線時間了', time: '週一', unread: 0 },
  { name: 'Fiona Lee', preview: '下週二的客戶簡報我先排了大綱', time: '11/28', unread: 1, external: true },
]

export const ConversationSwitcher: Story = {
  tags: ['test-only'],
  name: '跳到對話',
  parameters: { docs: { description: { story: '輸入姓名或訊息內容找到對話。按 Enter 開啟，選項右側分別顯示時間和未讀數。' } } },
  render: () => (
    <InlineFrame>
      <Command label="跳到對話">
        <CommandInput placeholder="搜尋對話…" />
        <CommandEmpty>沒有符合的對話</CommandEmpty>
        <CommandList>
          <CommandGroup heading="最近的對話">
            {RECENT_CONVERSATIONS.map((c) => (
              <CommandItem
                key={c.name}
                value={`${c.name} ${c.preview}`}
                // 人員頭像滑過出名片(avatar.spec.md「Avatar HoverCard 原則」適用範圍含 chat 頭像)
                avatar={{ src: demoPersonPhoto(c.name, 64), alt: c.name, hoverCard: samplePersonCard({ name: c.name, avatarSrc: demoPersonPhoto(c.name, 128) }) }}
                description={c.preview}
                labelEndContent={c.external ? <Tag size="sm">外部</Tag> : undefined}
                // 行尾的純文字用弱化色、字級同那一行(row-suffix.spec.md「怎麼寫」);有沒有第二行行尾的列都寫同一個樣子
                tag={<span className="text-fg-muted">{c.time}</span>}
                descriptionLineEndContent={c.unread > 0 ? <Badge count={c.unread} variant="critical" aria-label={`${c.unread} 則未讀`} /> : undefined}
                onSelect={() => openPage(`與 ${c.name} 的對話`)}
              >
                {c.name}
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </Command>
    </InlineFrame>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   對話列滑過才出現的封存鈕 —— 行尾讓位給列尾(成組切換,BL-370)
   ═══════════════════════════════════════════════════════════════════════════ */
// 位置照 row-suffix.spec.md「一條限制:行尾和列尾不以不同的基準同時出現」倒數第二列:大頭像 + 預覽兩行的列,時間 / 未讀數在行尾(對自己那一行),
// 封存鈕在列尾(跟頭像那條線、在兩行中間)—— 兩者不同高,不同時出現:滑過那一列、或鍵盤 → 走進那一列時封存鈕出現、行尾藏起。
// 寫法 = endContent 只放一顆 `<ItemSuffix hoverReveal>`,其餘位置照「跳到對話」;切換由 MenuItem / ItemContent 自己做,這裡不另寫。
// 每一列滑過出現的都是同一顆「封存」(同檔「滑過才出現的列尾後綴」:同一區塊每一列滑過出現的操作要一樣)。
// 列的 hover 群組 `group/menu-item` 掛在 CommandItem(同 AgentPanel 對話紀錄列);點封存鈕那一下不選列(同 AgentPanel 的 pressLandedOnInner)。
// 選單的聚焦是虛擬游標(反白 = `data-selected`,不是 :focus-visible)→ 方向鍵反白這一列時封存鈕也出現:宿主只掛 `<條件>:hover-reveal-expanded`、
// 只在鍵盤移動游標時掛(滑鼠滑過已由 hover 出現;row-suffix.spec.md「滑過才出現的列尾後綴」實作段;先例 AgentPanel 對話紀錄列 cursorByKeyboard)。
function ConversationRowWithArchive({ conversation: c, onArchive }: { conversation: (typeof RECENT_CONVERSATIONS)[number]; onArchive: (e?: MouseEvent<HTMLButtonElement>) => void }) {
  const pressedActionRef = useRef(false)
  const cursorByKeyboard = useCursorMover() === 'keyboard'
  return (
    <CommandItem
      value={`${c.name} ${c.preview}`}
      className="group/menu-item"
      onClickCapture={(e) => { pressedActionRef.current = pressLandedOnInner(e, '[data-hover-reveal]') }}
      onSelect={() => { if (pressedActionRef.current) pressedActionRef.current = false; else openPage(`與 ${c.name} 的對話`) }}
      avatar={{ src: demoPersonPhoto(c.name, 64), alt: c.name, hoverCard: samplePersonCard({ name: c.name, avatarSrc: demoPersonPhoto(c.name, 128) }) }}
      description={c.preview}
      labelEndContent={c.external ? <Tag size="sm">外部</Tag> : undefined}
      tag={<span className="text-fg-muted">{c.time}</span>}
      descriptionLineEndContent={c.unread > 0 ? <Badge count={c.unread} variant="critical" aria-label={`${c.unread} 則未讀`} /> : undefined}
      endContent={
        <ItemSuffix hoverReveal hoverGroup="menu-item" className={cursorByKeyboard ? 'group-data-[selected=true]/menu-item:hover-reveal-expanded' : undefined}>
          <ItemInlineAction action={{ icon: Archive, label: `封存與 ${c.name} 的對話`, onClick: onArchive }} />
        </ItemSuffix>
      }
    >
      {c.name}
    </CommandItem>
  )
}

function ConversationRowActionsDemo() {
  const [shown, setShown] = useState(RECENT_CONVERSATIONS)
  const listRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  // 封存鈕跟著那一列一起消失 → 先把焦點交回搜尋框(keyboard-model-canonical.md「鍵盤移除接力」)。
  // 這一串只有搜尋框在 Tab 路上(command.spec.md「A11y 預設」),所以封存鈕不掛 data-collection-remove,每次都走退路,不落在下一列的封存鈕上
  const archive = (name: DemoPersonName) => (e?: MouseEvent<HTMLButtonElement>) => {
    focusAfterCollectionRemoval(listRef.current, { removed: e?.currentTarget, fallback: searchRef.current })
    setShown((list) => list.filter((c) => c.name !== name))
    toast({ variant: 'success', title: `已封存與 ${name} 的對話`, action: { label: '復原', onClick: () => setShown((list) => RECENT_CONVERSATIONS.filter((x) => x.name === name || list.includes(x))) } })
  }
  return (
    <>
      <InlineFrame>
        <Command label="最近的對話">
          <CommandInput ref={searchRef} placeholder="搜尋對話…" />
          <CommandEmpty>沒有符合的對話</CommandEmpty>
          <CommandList ref={listRef}>
            <CommandGroup heading="最近的對話">
              {shown.map((c) => <ConversationRowWithArchive key={c.name} conversation={c} onArchive={archive(c.name)} />)}
            </CommandGroup>
          </CommandList>
        </Command>
      </InlineFrame>
      <Toaster />
    </>
  )
}

export const ConversationRowActions: Story = {
  name: '對話列的封存鈕',
  render: () => (
    <ExampleSection description="反白一列後，按兩次右方向鍵，依序移到頭像名片和封存鈕。滑過也會顯示封存鈕，暫時隱藏的時間和未讀數仍可朗讀。封存後可在通知中復原。">
      <ConversationRowActionsDemo />
    </ExampleSection>
  ),
}

// 只給量測閘用(test-only):小圖示的選項有 `tag`(未讀數,第一行行尾)、列尾又是一顆滑過才出現的鈕 —— 列尾在第一行、和行尾並存,不藏行尾;
// 鈕收起時不佔位(row-suffix.spec.md「滑過才出現的列尾後綴:沒出現不佔位」;MenuItem 把 `tag` 排進內容欄行尾、那顆鈕直接當列尾,BL-370 B-7)。
// 情境:團隊聊天工具的頻道切換,每個頻道右邊是未讀數,滑過出現「靜音」
const UNREAD_CHANNELS = [
  { name: 'design-system', unread: 4 },
  { name: 'release-train', unread: 12 },
  { name: 'frontend', unread: 1 },
]
function ChannelRowWithMute({ channel: c }: { channel: (typeof UNREAD_CHANNELS)[number] }) {
  const cursorByKeyboard = useCursorMover() === 'keyboard'
  return (
    <CommandItem
      value={c.name}
      className="group/menu-item"
      startIcon={Hash}
      onSelect={() => openPage(`#${c.name}`)}
      tag={<Badge count={c.unread} variant="critical" aria-label={`${c.unread} 則未讀`} />}
      endContent={
        <ItemSuffix hoverReveal hoverGroup="menu-item" className={cursorByKeyboard ? 'group-data-[selected=true]/menu-item:hover-reveal-expanded' : undefined}>
          <ItemInlineAction action={{ icon: BellOff, label: `靜音 #${c.name}`, onClick: () => toast({ title: `已靜音 #${c.name}` }) }} />
        </ItemSuffix>
      }
    >
      {c.name}
    </CommandItem>
  )
}
export const ChannelRowActionsProbe: Story = {
  name: '小圖示頻道列的靜音鈕',
  tags: ['test-only'],
  render: () => (
    <>
      <InlineFrame>
        <Command label="有未讀的頻道">
          <CommandInput placeholder="搜尋頻道…" />
          <CommandEmpty>沒有符合的頻道</CommandEmpty>
          <CommandList>
            <CommandGroup heading="有未讀的頻道">
              {UNREAD_CHANNELS.map((c) => <ChannelRowWithMute key={c.name} channel={c} />)}
            </CommandGroup>
          </CommandList>
        </Command>
      </InlineFrame>
      <Toaster />
    </>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   純動作指令(選中立即執行,不保留 form value)。測試專用:讀者看「全域指令面板」,同樣是選了就執行、可以復原;
   這一則給 menu-message-row-invariant.mjs 量搜到 0 筆時的訊息列。
   ═══════════════════════════════════════════════════════════════════════════ */
// 每一項選了都有看得到的結果:做完的事跳 Toast、要換頁的記到 Actions 面板;不在畫面上另寫「已執行」字樣
const ActionCommandDemo = () => (
  <>
    <InlineFrame>
      <Command label="指令">
        <CommandInput placeholder="輸入指令…" />
        <CommandEmpty>沒有結果</CommandEmpty>
        <CommandList>
          <CommandGroup heading="目前頁面">
            <CommandItem startIcon={Star} onSelect={() => toast({ variant: 'success', title: '已加入我的最愛' })}>加入我的最愛</CommandItem>
            <CommandItem startIcon={Link} onSelect={() => toast({ title: '已複製頁面連結' })}>複製頁面連結</CommandItem>
            <CommandItem startIcon={Archive} onSelect={() => toast({ variant: 'success', title: '頁面已封存', action: { label: '復原', onClick: () => toast({ title: '已復原頁面' }) } })}>封存目前頁面</CommandItem>
          </CommandGroup>
          <CommandGroup heading="快速動作">
            <CommandItem startIcon={Plus} shortcut="⌘N" onSelect={() => openPage('新文件')}>建立新文件</CommandItem>
            <CommandItem startIcon={Inbox} onSelect={() => openPage('收件匣')}>開啟收件匣</CommandItem>
            <CommandItem startIcon={Settings} shortcut="⌘," onSelect={() => openPage('設定')}>開啟設定</CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>
    </InlineFrame>
    <Toaster />
  </>
)

export const ActionCommand: Story = {
  tags: ['test-only'],
  name: '純動作指令',
  parameters: { docs: { description: { story: '搜尋「封存」並執行，接著可在通知中按「復原」。' } } },
  render: () => <ActionCommandDemo />,
}

/* ═══════════════════════════════════════════════════════════════════════════
   無結果(搜尋字預設就打到 0 筆)。測試專用:讀者在「行內搜尋清單」打一個找不到的字就看得到;這一則給 menu-message-row-invariant.mjs 量。
   ═══════════════════════════════════════════════════════════════════════════ */
// @story-history: EmptyState(要 user 自己輸入「zzz」才看得到空狀態)retired 2026-09-08 → NoResults
//   (M15:stakeholder 看得到的狀態必須有不用點擊就看得到的 story;搜尋字預設就命中 0 筆)。
const PROJECTS = ['設計系統', '行動 App', '資料平台', '客服中心', '計費系統', '搜尋改版', '新手引導', '權限管理', '報表中心', '開放 API', '桌面版', '國際化']

const NoResultsDemo = () => {
  const [search, setSearch] = useState('行銷活動')
  return (
    <InlineFrame>
      <Command label="搜尋專案">
        <CommandInput placeholder="搜尋專案…" value={search} onValueChange={setSearch} />
        <CommandEmpty>沒有結果</CommandEmpty>
        <CommandList>
          <CommandGroup heading="專案">
            {PROJECTS.map((name) => (
              <CommandItem key={name} startIcon={Folder} onSelect={() => openPage(`專案「${name}」`)}>{name}</CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </Command>
    </InlineFrame>
  )
}

export const NoResults: Story = {
  tags: ['test-only'],
  name: '無結果狀態',
  parameters: { docs: { description: { story: '目前工作區沒有「行銷活動」。把搜尋詞改成「設計」，即可找到設計系統專案。' } } },
  render: () => <NoResultsDemo />,
}

/* ═══════════════════════════════════════════════════════════════════════════
   載入中(首次開啟:清單裡一列載入訊息列;搜尋列不轉圈)。測試專用:選單訊息列的共同規則由 SelectMenu 展示「選項狀態」示範;
   這一則給 menu-message-row-invariant.mjs 量。
   ═══════════════════════════════════════════════════════════════════════════ */
export const LoadingFirstOpen: Story = {
  tags: ['test-only'],
  name: '載入中(首次開啟)',
  parameters: { docs: { description: { story: '首次載入專案時，搜尋框仍可輸入。載入提示只出現在清單中。' } } },
  render: () => (
    <InlineFrame>
      <Command label="搜尋專案">
        <CommandInput placeholder="搜尋專案…" />
        <CommandEmpty><CommandLoading label="載入專案中" /></CommandEmpty>
        <CommandList />
      </Command>
    </InlineFrame>
  ),
}

// test-only:滑鼠移到停用項上 → 清掉反白(scripts/gates/browser/virtual-cursor-modality-invariant.mjs (I);BL-134,command.spec.md「邊界案例」Disabled item)——
// 一般停用(「移交擁有權」,沒有原因、指標穿透)與有原因的停用(「封存專案」,收得到指標)各一項;下方的「最近執行」記錄 Enter / 點擊選到了哪一項,
// 閘據此驗「反白被清掉之後按 Enter 不選任何一項」。
function DisabledUnderPointerDemo() {
  const [lastRun, setLastRun] = useState('—')
  const run = (label: string) => () => setLastRun(label)
  return (
    <>
    <InlineFrame>
      <Command label="專案動作">
        <CommandInput placeholder="搜尋動作…" />
        <CommandList>
          <CommandGroup>
            <CommandItem value="rename" startIcon={FileText} onSelect={run('重新命名')}>重新命名</CommandItem>
            <CommandItem value="copy-link" startIcon={Link} onSelect={run('複製專案連結')}>複製專案連結</CommandItem>
            <CommandItem value="transfer" startIcon={User} disabled onSelect={run('移交擁有權')}>移交擁有權</CommandItem>
            <CommandItem value="star" startIcon={Star} onSelect={run('加到我的最愛')}>加到我的最愛</CommandItem>
            <CommandItem value="archive" startIcon={Archive} disabled disabledReason="只有專案擁有者可以封存" onSelect={run('封存專案')}>封存專案</CommandItem>
            <CommandItem value="settings" startIcon={Settings} onSelect={run('專案設定')}>專案設定</CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>
    </InlineFrame>
    <SpecLabel as="p" data-vc-log>最近執行:{lastRun}</SpecLabel>
    </>
  )
}

export const DisabledUnderPointer: Story = {
  name: '滑到停用項',
  tags: ['test-only'],
  render: () => <DisabledUnderPointerDemo />,
}

// test-only:停用原因與產品自己的說明並存(scripts/gates/browser/disabled-reason-invariant.mjs CMD-A;BL-096 規格核對 N3)——
// 「封存專案」停用、給了原因,產品另外用 aria-describedby 指一段常駐說明;讀屏的描述要兩段都在(合併,不互相蓋掉)。
export const DisabledReasonWithOwnDescription: Story = {
  name: '停用原因與自帶說明並存',
  tags: ['test-only'],
  render: () => (
    <InlineFrame>
      <p id="cmd-archive-hint" className="sr-only">封存後成員只能檢視</p>
      <Command label="專案動作">
        <CommandList>
          <CommandGroup>
            <CommandItem value="rename" startIcon={FileText}>重新命名</CommandItem>
            <CommandItem value="archive" startIcon={Archive} disabled disabledReason="只有專案擁有者可以封存" aria-describedby="cmd-archive-hint">封存專案</CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>
    </InlineFrame>
  ),
}
