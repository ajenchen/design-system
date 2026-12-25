// 「Textarea 撐滿」閘(scripts/gates/browser/textarea-fill-height-invariant.mjs)的測試夾具 —— 閘自己掛載的頁面,不是 story。
// 由 scripts/lib/storybook-css-fixture.mjs 用 esbuild 從原始碼打包、配同一份 storybook 建置的 CSS 在本機靜態頁開,
// 量到的是「這次 checkout 的 textarea.tsx / field.tsx + 那份建置的樣式」。
//
// 為什麼不是 story:要在同一個對話框上換好幾種接法(有計數、包在 FieldGroup 裡、水平排)量幾何,讀者看的範例只需要一種
// (textarea.stories.tsx「撐滿對話框的高度」,同一個情境:批次匯入成員)。
// 一次只掛一個對話框(height 用預設的 fill),主體寫 flex flex-col + 表單欄位間距 loose(同 dialog.stories.tsx「表單」),參數走網址:
//   ?count=1        名單框開字數計數(maxLength 2000)→ 計數那一行在框下面,框撐到它上緣
//   ?group=1        兩個欄位包在 FieldGroup 裡(FieldGroup 跟著長高)
//   ?layout=horizontal  兩個欄位水平排(標籤在左)
//   ?fill=0         名單框不撐滿(對照組:撐滿欄位的底 loose 只給登記撐滿的欄位,沒登記的照一般欄位 48;BL-775)
//   ?auto=rows|plain|min  名單框改成跟著內容長高、空的(rows={2} + maxRows 8 / 沒寫 rows / rows={2} 再加產品自己的 min-h)→ 最少行數
//   ?custom=1       名單框換成產品自己做的控件(標籤框),經公開的 useFieldFillHeight 撐滿(BL-775)
// 夾具自己的版面用行內樣式:這個檔不在 Tailwind 的 @source 範圍裡,寫 class 不會產生樣式;DialogBody 的 class 只用 DS 原始碼裡已有的
// (flex / flex-col / gap-[var(--layout-space-loose)],dialog.stories.tsx 同款)。
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter } from '@/design-system/components/Dialog/dialog'
import { Field, FieldGroup, FieldLabel, useFieldFillHeight, useFieldState } from '@/design-system/components/Field/field'
import { Select } from '@/design-system/components/Select/select'
import { Textarea } from '@/design-system/components/Textarea/textarea'
import { Button } from '@/design-system/components/Button/button'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'

const params = new URLSearchParams(window.location.search)
const withCount = params.get('count') === '1'
const inGroup = params.get('group') === '1'
const orientation = params.get('layout') === 'horizontal' ? 'horizontal' : 'vertical'
const noFill = params.get('fill') === '0'
const custom = params.get('custom') === '1'
const auto = params.get('auto')
const ROLE_OPTIONS = [
  { value: 'member', label: '成員' },
  { value: 'viewer', label: '檢視者' },
]

// 產品自己做的控件(workspace 名單匯入的標籤框那一型):呼叫公開的 useFieldFillHeight,不自己量高度、不在 Field 上寫 grow;
// 自己的根在直欄裡 flex-grow 接住高度、給最矮高度。aria 照 field.spec.md「產品自己寫的控件怎麼接 aria-*」
function TagImportBox() {
  useFieldFillHeight()
  const field = useFieldState()
  return (
    <div
      role="textbox"
      aria-multiline="true"
      aria-labelledby={field?.labelId}
      tabIndex={0}
      data-tf="control"
      className="rounded-md"
      style={{ flexGrow: 1, minHeight: 96, boxSizing: 'border-box', border: 'var(--field-border-width) solid var(--border)' }}
    />
  )
}

function Fields() {
  const [role, setRole] = React.useState('member')
  const [emails, setEmails] = React.useState('alan.chen@acme.com\nbetty.wu@acme.com')
  return (
    <>
      <Field orientation={orientation} labelWidth={orientation === 'horizontal' ? 96 : undefined}>
        <FieldLabel>角色</FieldLabel>
        <Select options={ROLE_OPTIONS} value={role} onChange={setRole} />
      </Field>
      <Field orientation={orientation} labelWidth={orientation === 'horizontal' ? 96 : undefined} data-tf="field">
        <FieldLabel>Email(一行一個)</FieldLabel>
        {custom ? <TagImportBox /> : <Textarea
          height={noFill || auto ? undefined : 'fill'}
          rows={!auto ? 4 : auto === 'plain' ? undefined : 2}
          {...(auto ? { autoSize: { maxRows: 8 } } : {})}
          {...(auto === 'min' ? { className: 'min-h-32' } : {})}
          value={auto ? '' : emails}
          onChange={(e) => setEmails(e.target.value)}
          data-tf="control"
          {...(withCount ? { maxLength: 2000, showCount: true } : {})}
        />}
      </Field>
    </>
  )
}

function Fixture() {
  return (
    <Dialog open>
      <DialogContent id="tf-dialog" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>批次匯入成員</DialogTitle>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-[var(--layout-space-loose)]">
          {inGroup ? <FieldGroup data-tf="group"><Fields /></FieldGroup> : <Fields />}
        </DialogBody>
        <DialogFooter>
          <Button variant="tertiary">取消</Button>
          <Button variant="primary">匯入</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const root = document.getElementById('fixture-root')
if (!root) throw new Error('textarea-fill-height fixture:找不到 #fixture-root')
// 與 Storybook 預覽同一層包裝(TooltipProvider + 畫布底色 / 字色);不開 StrictMode(同 dialog-width 夾具)
createRoot(root).render(
  <TooltipProvider delayDuration={500} skipDelayDuration={300}>
    <div style={{ backgroundColor: 'var(--canvas)', color: 'var(--foreground)' }}>
      <Fixture />
    </div>
  </TooltipProvider>,
)
