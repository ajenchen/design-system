// 「LinkInput 錯誤說明」閘(scripts/gates/browser/link-input-error-text-invariant.mjs)的測試夾具 —— 閘自己掛載的頁面,不是 story。
// 由 scripts/lib/storybook-css-fixture.mjs 用 esbuild 打包、配同一份 storybook 建置的 CSS 在本機靜態頁開。
//
// 為什麼不是 story:要量使用端拿到的驗證結果回呼(`onInvalidChange`)什麼時候被呼叫、帶什麼字,就得有一個把每次呼叫記下來的使用端;
// 展示頁的範例不該為了量放計數器。另外「包在 Field 裡、使用端自己的 FieldError 有字」這種接法展示頁沒有(那是使用端的錯,不是元件的),在這裡擺一份。
// 四個欄位(閘以 data-eti 找;Tab 順序 = 這個順序,最後一顆「下一個欄位」鈕):
//   typed    單獨用、一開始空白 —— 閘自己打不合法的字再離開;onInvalidChange 每次呼叫記進 data-eti-log(「true:草稿」以 | 分隔)
//   custom   單獨用、errorText 換字、外部值本身不是網址 —— 照 blur 驗證:一掛上、點進去都不驗,閘按 Tab 離開後才出現
//   field    包在 Field 裡(有 FieldDescription、使用端的 FieldError 沒字)、外部值本身不是網址 → 離開後說明畫在 Field 的錯誤區
//   consumer 包在 Field 裡、使用端自己的 FieldError 有字、外部值本身不是網址 → 離開後 LinkInput 也驗出不合法,仍只有使用端那一行
// 2026-11-26 加「控件交給 Field 畫的另一行」:字數計數(field-controls.spec.md「字數計數」,C7)—— 同一個機制(控件 → Field 欄裡的一行),同一支閘守:
//   count-desc  Input 在 Field 裡、有 FieldDescription、上限 100(工單標題)→ 計數在說明那一行的右端
//   count-only  Textarea 在 Field 裡、沒有說明、上限 10 → 那一行只有計數(右端);閘打超過上限的字,量擋住
//   count-alone Input 單獨用、上限 30 → 框下一行、右端
// 2026-12-01 加「超過上限」(field-controls.spec.md「字數計數」超過上限,BL-139 乙;同一個機制再用一次:那一行經 registerControlError 畫在 Field 的錯誤區):
//   count-over       Textarea 在 Field 裡、allowOverLimit、上限 20、一開始空白 → 閘打超過上限的字:可以超打、計數當下變色、離開才報錯、開始編輯收掉
//   count-ext        Input 在 Field 裡、擋住模式(沒開 allowOverLimit)、上限 10、外部給的值 15 字 → 計數一掛上就是錯誤色(同一個狀態同一種樣子)
//   count-readonly / count-disabled  同一個 15 字的值放在唯讀(mode="readonly")/ 停用的 Field 裡 → 超過上限只在可編輯的框:計數不變錯誤色、讀屏照念「上限 10 字」
//   count-over-alone Input 單獨用、allowOverLimit、上限 10 → 離開後「超過上限」那一行畫在計數那一行下面
//   count-submit     useFormValidation 表單(沒有 <form>,footer 鈕 onClick 送出)、Textarea allowOverLimit、上限 10、一開始就超過 →
//                    按「送出報價」:算錯、欄位下方「超過上限 N 字」、焦點移到它、onSubmit 沒被呼叫(送出次數記進 data-eti-submitted)
// 2026-12-24 加「按著指標離開」(form-validation.spec.md 規則 2,BL-1026):
//   press            單獨用、一開始空白,三顆按鈕緊接在下方 → 閘打不合法的字後直接按按鈕:這一下要落在按鈕上,錯誤放開後才出現
// 夾具自己的版面用行內樣式:這個檔不在 Tailwind 的 @source 範圍裡,寫 class 不會產生樣式;DS 元件的樣式來自元件本身。
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { Button } from '@/design-system/components/Button/button'
import { Field, FieldLabel, FieldDescription, FieldError, useFormValidation } from '@/design-system/components/Field/field'
import { LinkInput } from '@/design-system/components/LinkInput/link-input'
import { Input } from '@/design-system/components/Input/input'
import { Textarea } from '@/design-system/components/Textarea/textarea'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'

// 這兩句的原文也寫在閘裡(閘以字面比對畫出來的字)
const CUSTOM_TEXT = '請貼上會議邀請裡的連結'
const CONSUMER_TEXT = '這個網址已經登記在別的專案'

const STACK: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 16 }

/** count-submit:接 useFormValidation 的報價備註(一開始就超過上限 10 字);送出次數記進 data-eti-submitted,閘量「沒被送出」 */
function QuoteNoteForm() {
  const [submitted, setSubmitted] = React.useState(0)
  const form = useFormValidation({
    initialValues: { note: '請在週五前寄出報價單與合約' },
    onSubmit: () => { setSubmitted((n) => n + 1) },
  })
  return (
    <div data-eti="count-submit" data-eti-submitted={submitted} style={STACK}>
      <Field invalid={!!form.errors.note}>
        <FieldLabel>報價備註</FieldLabel>
        <Textarea rows={2} maxLength={10} showCount allowOverLimit {...form.getInputProps('note')} />
        <FieldError>{form.errors.note}</FieldError>
      </Field>
      <div><Button size="sm" onClick={() => void form.handleSubmit()}>送出報價</Button></div>
    </div>
  )
}

const COMPANY_SITE = 'https://www.acme.com'

/** press:三顆按鈕緊接在網址欄下方(中間沒有間距),錯誤那一行一長出來按鈕就被往下推。
 *  next = 記次數(閘量「這一下有沒有落在按鈕上」);send = 送出,這格不合法就擋下、把焦點放回網址欄;company = 外部換值 */
function PressScene() {
  const [link, setLink] = React.useState('')
  const [pressed, setPressed] = React.useState(0)
  const [log, setLog] = React.useState<string[]>([])
  const hostRef = React.useRef<HTMLDivElement | null>(null)
  const invalidRef = React.useRef(false)
  const report = (invalid: boolean) => { invalidRef.current = invalid; setLog((prev) => [...prev, String(invalid)]) }
  const send = () => { if (invalidRef.current) hostRef.current?.querySelector('input')?.focus(); else setPressed((n) => n + 100) }
  return (
    <div ref={hostRef} data-eti="press" data-eti-pressed={pressed} data-eti-press-log={log.join('|')} style={{ display: 'flex', flexDirection: 'column' }}>
      <LinkInput value={link} onChange={setLink} aria-label="作品集網址" onInvalidChange={report} />
      <div style={{ display: 'flex', gap: 8 }}>
        <Button size="sm" data-eti-press="next" onClick={() => setPressed((n) => n + 1)}>下一步</Button>
        <Button size="sm" data-eti-press="send" onClick={send}>送出</Button>
        <Button size="sm" data-eti-press="company" onClick={() => setLink((v) => (v === COMPANY_SITE ? `${COMPANY_SITE}/work` : COMPANY_SITE))}>改用公司網站</Button>
      </div>
    </div>
  )
}

function Fixture() {
  const [typed, setTyped] = React.useState('')
  const [custom, setCustom] = React.useState('週三下午三點 3F 會議室')
  const [inField, setInField] = React.useState('官網還在架設中')
  const [consumer, setConsumer] = React.useState('結帳流程需求文件 v3')
  const [log, setLog] = React.useState<string[]>([])
  const [ticketTitle, setTicketTitle] = React.useState('結帳頁按鈕沒反應')
  const [note, setNote] = React.useState('請款單')
  const [keyword, setKeyword] = React.useState('')
  const [refundReason, setRefundReason] = React.useState('')
  const [shortCode, setShortCode] = React.useState('ACME-2026-Q4-07')
  const [tagline, setTagline] = React.useState('')
  return (
    <div data-eti-log={log.join('|')} style={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 24, width: 360, padding: 24 /* @layout-space-magic-ok: 夾具:固定間距把場景拉開,量的是被測元件自己的座標 */ }}>
      {/* 單獨用的兩個欄位各放在有 gap 的 flex 直欄裡(展示頁的範例區就是這樣):容器的 gap 不得疊進框與說明之間 */}
      <div data-eti="typed" style={STACK}>
        <LinkInput value={typed} onChange={setTyped} aria-label="公司網站" onInvalidChange={(invalid, draft) => setLog((prev) => [...prev, `${invalid}:${draft}`])} />
      </div>
      <div data-eti="custom" style={STACK}>
        <LinkInput value={custom} onChange={setCustom} aria-label="線上會議連結" errorText={CUSTOM_TEXT} />
      </div>
      <div data-eti="field">
        <Field>
          <FieldLabel>官方網站</FieldLabel>
          <LinkInput value={inField} onChange={setInField} />
          <FieldDescription>顯示在對外的公司簡介頁。</FieldDescription>
          <FieldError>{undefined}</FieldError>
        </Field>
      </div>
      <div data-eti="consumer">
        <Field invalid>
          <FieldLabel>需求文件連結</FieldLabel>
          <LinkInput value={consumer} onChange={setConsumer} />
          <FieldError>{CONSUMER_TEXT}</FieldError>
        </Field>
      </div>
      <div data-eti="count-desc">
        <Field>
          <FieldLabel>工單標題</FieldLabel>
          <Input value={ticketTitle} onChange={(e) => setTicketTitle(e.target.value)} maxLength={100} showCount />
          <FieldDescription>會出現在工單列表與通知信的主旨。</FieldDescription>
        </Field>
      </div>
      <div data-eti="count-only">
        <Field>
          <FieldLabel>付款備註</FieldLabel>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={10} rows={2} showCount />
        </Field>
      </div>
      <div data-eti="count-alone" style={STACK}>
        <Input value={keyword} onChange={(e) => setKeyword(e.target.value)} aria-label="搜尋工單關鍵字" maxLength={30} showCount />
      </div>
      <div data-eti="count-over">
        <Field>
          <FieldLabel>退款原因</FieldLabel>
          <Textarea value={refundReason} onChange={(e) => setRefundReason(e.target.value)} maxLength={20} rows={2} showCount allowOverLimit />
          <FieldDescription>會寄給客戶,請簡短說明。</FieldDescription>
        </Field>
      </div>
      <div data-eti="count-ext">
        <Field>
          <FieldLabel>活動代碼</FieldLabel>
          <Input value={shortCode} onChange={(e) => setShortCode(e.target.value)} maxLength={10} showCount />
        </Field>
      </div>
      <div data-eti="count-readonly">
        {/* 唯讀寫在 Field 上(Field 的 mode 先於控件的原生 readOnly,field-context.ts useResolvedFieldMode 的解析順序) */}
        <Field mode="readonly">
          <FieldLabel>原活動代碼</FieldLabel>
          <Input value="ACME-2026-Q4-07" maxLength={10} showCount />
        </Field>
      </div>
      <div data-eti="count-disabled">
        <Field disabled>
          <FieldLabel>已鎖定的活動代碼</FieldLabel>
          <Input value="ACME-2026-Q4-07" maxLength={10} showCount />
        </Field>
      </div>
      <div data-eti="count-over-alone" style={STACK}>
        <Input value={tagline} onChange={(e) => setTagline(e.target.value)} aria-label="商品標語" maxLength={10} showCount allowOverLimit />
      </div>
      <QuoteNoteForm />
      <PressScene />
      <div><Button size="sm">下一個欄位</Button></div>
    </div>
  )
}

const root = document.getElementById('fixture-root')
if (!root) throw new Error('link-input-error-text fixture:找不到 #fixture-root')
// 與 Storybook 預覽同一層包裝(packages/storybook-config/preview.tsx sharedDecorators:TooltipProvider + 畫布底色 / 字色);不開 StrictMode(同其他夾具)
createRoot(root).render(
  <TooltipProvider delayDuration={500} skipDelayDuration={300}>
    <div style={{ backgroundColor: 'var(--canvas)', color: 'var(--foreground)' }}>
      <Fixture />
    </div>
  </TooltipProvider>,
)
