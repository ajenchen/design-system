// Dialog 並存契約(`persistentElements`)的測試夾具 —— 閘自己掛載的頁面,不是 story。
// 2026-09-11 user「Dialog的並存範例給我刪掉」(登記簿 A33):展示範例與 test-only 的 CoexistencePoc story 都刪掉;能力本身沒有退役
// (dialog.spec.md「並存(persistentElements)」),它的機械斷言需要一個掛載目標,所以場景縮到剛好夠閘用的最小 DOM,
// 由 scripts/lib/dialog-coexistence-fixture.mjs 用 esbuild 打包、配同一份 storybook 建置的 CSS 在本機靜態頁開。
// 讀它的閘:dialog-coexistence(B 並存路徑 / G 幾何)、dialog-coexist-scroll-lock(捲動鎖)、layer-order(E1 / E2 本體 z-40)、
// overlay-shortcut-scope(檢視器的方向鍵;`?viewer`)。
// 夾具自己的版面用行內樣式:這個檔不在 Tailwind 的 @source 範圍裡,寫 class 不會產生樣式;DS 元件的樣式來自元件本身。
import { useCallback, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogBody, DialogFooter } from '@/design-system/components/Dialog/dialog'
import { Button } from '@/design-system/components/Button/button'
import { Combobox } from '@/design-system/components/Combobox/combobox'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { Input } from '@/design-system/components/Input/input'
import { FileViewer } from '@/design-system/components/FileViewer/file-viewer'
import { Popover, PopoverBody, PopoverContent, PopoverTrigger } from '@/design-system/components/Popover/popover'
import { Select } from '@/design-system/components/Select/select'
import { SelectMenu } from '@/design-system/components/SelectMenu/select-menu'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'

const ASSIGNEES = Array.from({ length: 40 }, (_, i) => ({ value: `dept-${i + 1}`, label: `部門 ${i + 1}` }))

/** 網址帶 `?swap` 才畫:另一塊常駐區,入口鈕按下去同一次更新換成可捲的面板(只有捲動鎖那支要;其他閘的場景不變) */
const SWAP = new URLSearchParams(location.search).has('swap')
/** 網址帶 `?viewer`:舞台裡開的是檔案檢視器,不是對話框(同一份 `persistentElements` 契約;其他閘的場景不變) */
const VIEWER = new URLSearchParams(location.search).has('viewer')
const PAGE_IMAGE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="900"><rect width="1440" height="900" fill="#dde3ea"/></svg>')}`
const FILES = ['login-otp-error.png', 'console-network-log.png', 'sentry-trace.png'].map((name) => ({ id: name, url: PAGE_IMAGE, name, mimeType: 'image/png' }))

function Fixture() {
  const [stage, setStage] = useState<HTMLDivElement | null>(null)
  const asideRef = useRef<HTMLElement | null>(null)
  const swapRef = useRef<HTMLElement | null>(null)
  const [swapped, setSwapped] = useState(false)
  const keep = useCallback(() => [asideRef.current, swapRef.current].filter((el): el is HTMLElement => !!el), [])
  const [open, setOpen] = useState(true)
  const [index, setIndex] = useState(0)
  const [inside, setInside] = useState('')
  const [aside, setAside] = useState('')
  const [assignee, setAssignee] = useState('')
  const [watchers, setWatchers] = useState<string[]>([])
  return (
    <div style={{ display: 'flex', height: '100svh' }}>
      <div
        ref={setStage}
        id="coexist-stage"
        style={{ position: 'relative', display: 'flex', minWidth: 0, flex: '1 1 0%', flexDirection: 'column', gap: 8, overflow: 'hidden', padding: 16, /* @layout-space-magic-ok: 夾具:固定間距把場景拉開,量的是被測元件自己的座標 */ transform: 'translateZ(0)' }}
      >
        <Button id="coexist-background-btn" variant="primary" onClick={() => setOpen(true)}>開啟</Button>
        {stage && VIEWER && (
          <FileViewer files={FILES} open={open} onOpenChange={setOpen} index={index} onIndexChange={setIndex} persistentElements={keep} portalContainer={stage} />
        )}
        {stage && !VIEWER && (
          <Dialog open={open} onOpenChange={setOpen} persistentElements={keep}>
            <DialogContent width={480} height="hug" portalContainer={stage}>
              <DialogHeader>
                <DialogTitle>任務 #4821</DialogTitle>
                <DialogDescription>並存契約夾具</DialogDescription>
              </DialogHeader>
              <DialogBody>
                <Field id="coexist-inside-input">
                  <FieldLabel>留言</FieldLabel>
                  <Input value={inside} onChange={(e) => setInside(e.target.value)} />
                </Field>
              </DialogBody>
              <DialogFooter>
                <Button id="coexist-inside-btn" variant="primary" disabled={!inside.trim()} onClick={() => setOpen(false)}>儲存</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>
      <aside
        ref={asideRef}
        id="coexist-aside"
        aria-label="評論"
        style={{ display: 'flex', width: 300, flexShrink: 0, flexDirection: 'column', gap: 'var(--layout-space-loose)', borderLeft: '1px solid var(--divider)', background: 'var(--surface)', padding: 'var(--layout-space-loose)' }}
      >
        <Field id="coexist-aside-input">
          <FieldLabel>新增評論</FieldLabel>
          <Input value={aside} onChange={(e) => setAside(e.target.value)} />
        </Field>
        <div><Button id="coexist-aside-btn" variant="primary" disabled={!aside.trim()} onClick={() => setAside('')}>送出</Button></div>
        <Field id="coexist-aside-select">
          <FieldLabel>轉給部門</FieldLabel>
          <Select options={ASSIGNEES} value={assignee} onChange={setAssignee} />
        </Field>
        <Field id="coexist-aside-search">
          <FieldLabel>通知部門</FieldLabel>
          <Combobox searchable searchIn="trigger" options={ASSIGNEES} value={watchers} onChange={setWatchers} />
        </Field>
        <SelectMenu multiple searchable options={ASSIGNEES} value={watchers} onValueChange={(next) => setWatchers(next as string[])}>
          <Button id="coexist-aside-menu">加入部門</Button>
        </SelectMenu>
        <Popover>
          <PopoverTrigger asChild><Button id="coexist-aside-filter">篩選評論</Button></PopoverTrigger>
          <PopoverContent><PopoverBody>
            <Field id="coexist-aside-nested">
              <FieldLabel>留言的部門</FieldLabel>
              <Select options={ASSIGNEES} value={assignee} onChange={setAssignee} />
            </Field>
          </PopoverBody></PopoverContent>
        </Popover>
      </aside>
      {SWAP && (swapped ? (
        <section ref={swapRef} id="coexist-swap-panel" aria-label="助理" style={{ width: 200, flexShrink: 0, height: 200, overflowY: 'auto', background: 'var(--surface)' }}>
          {ASSIGNEES.map((d) => <p key={d.value}>{d.label}</p>)}
        </section>
      ) : (
        <div key="entry" ref={(el) => { swapRef.current = el }} style={{ flexShrink: 0 }}><Button id="coexist-swap-btn" onClick={() => setSwapped(true)}>打開助理</Button></div>
      ))}
    </div>
  )
}

const root = document.getElementById('fixture-root')
if (!root) throw new Error('dialog-coexistence fixture:找不到 #fixture-root')
// 與 Storybook 預覽同一層包裝(packages/storybook-config/preview.tsx sharedDecorators:TooltipProvider + 畫布底色 / 字色;fullscreen 不加內距;
// Storybook 預設不開 StrictMode,這裡也不開 —— 效果跑兩次會讓焦點 / inert 的套用時序跟 story 不同)
createRoot(root).render(
  <TooltipProvider delayDuration={500} skipDelayDuration={300}>
    <div style={{ backgroundColor: 'var(--canvas)', color: 'var(--foreground)' }}>
      <Fixture />
    </div>
  </TooltipProvider>,
)
