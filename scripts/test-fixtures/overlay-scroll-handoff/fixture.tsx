// 在浮層上捲動的執行期閘(scripts/gates/browser/overlay-scroll-handoff-invariant.mjs)的測試夾具 —— 閘自己掛載的頁面,不是 story。
// 由 scripts/lib/storybook-css-fixture.mjs 用 esbuild 從原始碼打包,量到的是這次 checkout 的浮層元件。
//
// 為什麼不是 story:要量的是「指標停在浮層上捲動,錨點所在的捲動區動不動」,每種浮層 × 對話框內外 × 自己有沒有東西可捲各一格;
// 寫成 story 等於拿量具的排列組合當範例。
// 一次只開一格,走網址 ?case=<CASES 的 id>。捲動區 = #pane、浮層內容 = #layer。版面用行內樣式(本檔不在 Tailwind 的 @source 裡)。
import { useRef, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { Popover, PopoverAnchor, PopoverTrigger, PopoverContent } from '@/design-system/components/Popover/popover'
import { HoverCard, HoverCardTrigger, HoverCardContent, HOVER_CARD_SURFACE_CLASS } from '@/design-system/components/HoverCard/hover-card'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { ContextMenu, ContextMenuTrigger, ContextMenuContent } from '@/design-system/components/ContextMenu/context-menu'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/design-system/components/Tooltip/tooltip'
import { ScrollArea } from '@/design-system/components/ScrollArea/scroll-area'
import { Dialog, DialogContent, DialogTitle } from '@/design-system/components/Dialog/dialog'

const kase = new URLSearchParams(window.location.search).get('case') ?? ''
const NOTES = Array.from({ length: 40 }, (_, i) => `第 ${i + 1} 週:結帳逾時率、重試次數與付款供應商回應時間。`)
const text = { padding: 12, width: 220 } as const
const para = { marginBlock: '0 var(--layout-space-loose)' } as const

/**
 * 捲動區:錨點在第三段,前後都有內容可捲。
 * 一定要有不透明底色(產品的捲動區都有):透明的捲動區,Chromium 有些合成方式會自己穿過浮層捲到它,同一格有時捲有時不捲,量不出是誰捲的。
 */
function Pane({ children, height = 420 }: { children: ReactNode; height?: number }) {
  return (
    <div id="pane" style={{ height, overflowY: 'auto', padding: 'var(--layout-space-loose)', backgroundColor: 'var(--surface-raised)' }}>
      {NOTES.slice(0, 2).map((n) => <p key={n} style={para}>{n}</p>)}
      {children}
      {NOTES.slice(2).map((n) => <p key={n} style={para}>{n}</p>)}
    </div>
  )
}

/** 跟著一段文字走的小浮層(虛擬錨點 + contextElement,同富文字編輯器選字後的工具) */
function SelectionLayer({ children, square = false }: { children: ReactNode; square?: boolean }) {
  const paragraph = useRef<HTMLParagraphElement>(null)
  const anchor = useRef({
    getBoundingClientRect: () => paragraph.current?.getBoundingClientRect() ?? new DOMRect(),
    get contextElement() { return paragraph.current ?? undefined },
  })
  return (
    <>
      <p id="anchor" ref={paragraph} style={para}>選取的這一段</p>
      <Popover open>
        <PopoverAnchor virtualRef={anchor} />
        <PopoverContent id="layer" align="start" width="hug" aria-label="編輯選取的文字" style={square ? { borderRadius: 0 } : undefined} onOpenAutoFocus={(e) => e.preventDefault()}>{children}</PopoverContent>
      </Popover>
    </>
  )
}

const short = <div style={text}>改寫這一段</div>
const list = <div id="own" style={{ height: 120, overflowY: 'auto' }}>{NOTES.map((n) => <div key={n} style={text}>{n}</div>)}</div>
const listContained = <div id="own" style={{ height: 120, overflowY: 'auto', overscrollBehavior: 'contain' }}>{NOTES.map((n) => <div key={n} style={text}>{n}</div>)}</div>
const drag = <div id="drag" style={{ ...text, touchAction: 'none' }}>拖曳調整</div>

const LAYERS: Record<string, ReactNode> = {
  popover: <SelectionLayer>{short}</SelectionLayer>,
  'own-scroll': <SelectionLayer>{list}</SelectionLayer>,
  'own-contain': <SelectionLayer>{listContained}</SelectionLayer>,
  // 清單自己一層、外框不照圓角裁(瀏覽器自己判得出要捲誰)
  'layered-list': <SelectionLayer square><div id="own" style={{ height: 120, overflowY: 'auto', willChange: 'scroll-position' }}>{NOTES.map((n) => <div key={n} style={text}>{n}</div>)}</div></SelectionLayer>,
  // 只有一份 DS 清單(Select、選單的樣子)
  'ds-list': (
    <SelectionLayer>
      <ScrollArea style={{ height: 120 }} ref={(area) => { const viewport = area?.querySelector('[data-radix-scroll-area-viewport]'); if (viewport) viewport.id = 'own' }}>
        {NOTES.map((n) => <div key={n} style={text}>{n}</div>)}
      </ScrollArea>
    </SelectionLayer>
  ),
  // 清單上下有標題列與底列,清單用 ScrollArea(捲軸是捲動區的兄弟)
  'own-parts': (
    <SelectionLayer>
      <div style={text}>最近的查詢</div>
      <ScrollArea type="always" style={{ height: 120 }} ref={(area) => { const viewport = area?.querySelector('[data-radix-scroll-area-viewport]'); if (viewport) viewport.id = 'own' }}>
        {NOTES.map((n) => <div key={n} style={text}>{n}</div>)}
      </ScrollArea>
      <div id="footer" style={text}>共 40 週</div>
    </SelectionLayer>
  ),
  // 矮的捲動區 + 底下一列:浮層下半截蓋在那一列上,捲一下浮層就離開指標
  leave: <SelectionLayer><div style={{ ...text, height: 90 }}>改寫這一段</div><div id="layer-foot" style={text}>用在這一段</div></SelectionLayer>,
  'touch-none': <SelectionLayer>{drag}</SelectionLayer>,
  nested: (
    <Popover open>
      <PopoverTrigger id="anchor">篩選</PopoverTrigger>
      <PopoverContent aria-label="篩選">
        <Popover open>
          <PopoverTrigger>狀態</PopoverTrigger>
          <PopoverContent id="layer" aria-label="狀態">{short}</PopoverContent>
        </Popover>
      </PopoverContent>
    </Popover>
  ),
  // 外層浮層的清單裡再開一個:內層邊緣外側打到的是外層的清單
  'nested-list': (
    <Popover open>
      <PopoverTrigger id="anchor">篩選</PopoverTrigger>
      <PopoverContent id="outer" aria-label="篩選">
        <div id="own" style={{ height: 240, overflowY: 'auto' }}>
          {NOTES.slice(0, 2).map((n) => <div key={n} style={text}>{n}</div>)}
          <Popover open>
            <PopoverTrigger>狀態</PopoverTrigger>
            <PopoverContent id="layer" width="hug" aria-label="狀態">{short}</PopoverContent>
          </Popover>
          {NOTES.slice(2).map((n) => <div key={n} style={text}>{n}</div>)}
        </div>
      </PopoverContent>
    </Popover>
  ),
  'popover-modal': (
    <Popover open modal>
      <PopoverTrigger id="anchor">篩選</PopoverTrigger>
      <PopoverContent id="layer" aria-label="篩選">{short}</PopoverContent>
    </Popover>
  ),
  dropdown: (
    <DropdownMenu open>
      <DropdownMenuTrigger id="anchor">更多動作</DropdownMenuTrigger>
      <DropdownMenuContent id="layer"><DropdownMenuItem>複製連結</DropdownMenuItem><DropdownMenuItem>封存</DropdownMenuItem></DropdownMenuContent>
    </DropdownMenu>
  ),
  'hover-card': (
    <HoverCard open>
      <HoverCardTrigger id="anchor" href="#">陳冠宇</HoverCardTrigger>
      <HoverCardContent id="layer" className={HOVER_CARD_SURFACE_CLASS}>{short}</HoverCardContent>
    </HoverCard>
  ),
  tooltip: (
    <TooltipProvider><Tooltip open>
      <TooltipTrigger id="anchor">逾時率</TooltipTrigger>
      <TooltipContent id="layer">過去 48 小時付款確認逾時的比例</TooltipContent>
    </Tooltip></TooltipProvider>
  ),
  // 閘用右鍵打開
  'context-menu': (
    <ContextMenu>
      <ContextMenuTrigger><div id="anchor" style={{ height: 80 }}>付款服務</div></ContextMenuTrigger>
      <ContextMenuContent id="layer"><DropdownMenuItem>複製連結</DropdownMenuItem><DropdownMenuItem>封存</DropdownMenuItem></ContextMenuContent>
    </ContextMenu>
  ),
}

const [place, layer] = kase.split(':')
const pane = layer === 'leave'
  ? <><Pane height={150}>{LAYERS[layer]}</Pane><div style={{ height: 220 }}>新增留言</div></>
  // 整頁直向捲、錨點住在只有橫向捲得動的區塊(寬表格)裡
  : place === 'document'
    ? <div style={{ height: 2400 }}><div id="pane" style={{ height: 420, overflowX: 'auto', backgroundColor: 'var(--surface-raised)' }}><div style={{ width: 1600 }}>{NOTES.slice(0, 2).map((n) => <p key={n} style={para}>{n}</p>)}{LAYERS[layer]}</div></div></div>
    // 錨點正上方另有一個捲到一半的捲動區:浮層往下移開,指標就落到它上面
    : place === 'near' ? <Pane><div id="other" ref={(el) => { if (el) el.scrollTop = 60 }} style={{ height: 100, overflowY: 'auto' }}>{NOTES.slice(0, 12).map((n) => <div key={n} style={text}>{n}</div>)}</div>{LAYERS[layer]}</Pane>
    // 錨點外面沒有捲動區
    : place === 'bare' ? <div id="pane" style={{ height: 420 }}>{LAYERS[layer]}</div>
    : <Pane>{LAYERS[layer]}</Pane>
const root = createRoot(document.getElementById('fixture-root')!)
Object.assign(window, { unmountFixture: () => root.unmount() })
root.render(
  place === 'dialog'
    ? <Dialog open><DialogContent aria-describedby={undefined}><DialogTitle>逾時調查</DialogTitle>{pane}</DialogContent></Dialog>
  // 對話框裡再開的對話框
  : place === 'dialog-in-dialog'
    ? (
      <Dialog open><DialogContent aria-describedby={undefined}><DialogTitle>付款服務</DialogTitle>
        <Dialog open><DialogContent aria-describedby={undefined}><DialogTitle>逾時調查</DialogTitle>{pane}</DialogContent></Dialog>
      </DialogContent></Dialog>
    )
    : <div style={{ width: 640 }}>{pane}</div>,
)
