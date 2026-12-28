/**
 * @internal — 字數計數:畫在 Field 說明那一行的右端(field-controls.spec.md「字數計數」是唯一住所;本檔只放實作)。
 *
 * 由來:2026-11-26 第五輪決策卡 C7,user 點選「A:放在說明那一行的右端(「12 / 100」);沒有說明時那一行只有計數」(選項是 AI 擬的)。
 * 開關 = Input / Textarea 的 `showCount`;上限 = 原生 `maxLength`(預設瀏覽器照原生規則擋住超過上限的輸入;
 * 控件開 `allowOverLimit` 時不交給原生、可以超打 —— 2026-12-01 BL-139 乙,見下方「超過上限」)。
 *
 * 超過上限(字數 > 上限;可以超打的控件打超過、或外部給的值本來就超過 —— 同一個狀態只有一種樣子):
 *   · 計數當下就改錯誤色(即時回饋,不是錯誤訊息);讀屏句改「已輸入 120 字，超過上限 20 字」。
 *   · 紅框 + 「超過上限 N 字」那一行照 DS 驗證時機:離開欄位才出現、開始編輯就收掉(form-validation.spec.md 規則 2 / 5 / 6;
 *     指標按著時離開的,等這一下按完才出現 —— 同一支 lib/press-settle.ts)。包在 Field 裡經 `registerControlError` 畫在 Field 的錯誤區
 *     (同 LinkInput);單獨用畫在計數那一行下面。送出時算錯由 useFormValidation 讀輸入元素上的 `data-over-limit`(值 = 那一行的字)。
 *
 * 誰畫:
 *   · 包在 Field 裡 → 控件經 `registerControlCount`(field-context.ts)把字數交給 Field,Field 把說明那一行換成 `FieldDescriptionRow`
 *     (說明在左、計數在右端;沒有說明時那一行只有計數)。同 LinkInput 把錯誤說明交給 Field 的錯誤區畫(`registerControlError`)的做法。
 *   · 單獨用 → 控件自己在框下畫同一個 `FieldDescriptionRow`(只有計數),外面包 `flex-col gap-1` = Field 欄內的排法(同 link-input.tsx 單獨用的錯誤說明)。
 *
 * 讀屏:
 *   · 輸入元素的 `aria-describedby` 接到計數那一格(id = Field 的 `countId`,單獨用時自己產生);那一格裡看得見的「12 / 100」對讀屏隱藏,
 *     念的是旁邊的整句(`countSpeech`)。
 *   · 字數變了、停下來 `COUNT_ANNOUNCE_PAUSE_MS` 之後,而且焦點還在這個輸入元素上,才以禮貌模式念一次目前的整句 ——
 *     形狀照 DS 既有的播報區(`../SelectMenu/select-menu-removal-status.tsx` RemovalStatus、`../Command/command.tsx` CommandEmptyStatus:
 *     sr-only + `role="status"` + `aria-live="polite"`,一直掛著、只換裡面的字;同一句再念一次時內層換 key)。
 *     字數一變,上一句立刻收掉(過期的句子不留著給虛擬游標讀到,同 RemovalStatus「只在它還是現況時掛著」)。
 *   · 播報區放在計數那一格**外面**(兄弟節點):放在裡面的話,`aria-describedby` 算描述時會把播報的字一起念進去(念兩次)。
 */
import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { cn } from '@/lib/utils'
import { cancelAfterPress, isPointerPressed, retainPressTracking, runAfterPress } from '@/design-system/lib/press-settle'
import { FIELD_TEXT_CLASS, useFieldContext } from './field-context'
import { useI18nLabels } from '@/design-system/lib/i18n/i18n-context'
import { formatCount } from '@/design-system/lib/format-count'

/** 控件交給 Field 畫的字數(`FieldContextValue.registerControlCount`;`null` = 收回) */
export interface FieldCountValue {
  /** 目前字數 = 值的 `.length`(UTF-16 碼元,與原生 `maxLength` 擋字的數法同一種:一個表情符號可能算 2) */
  count: number
  /** 上限 = 控件的原生 `maxLength`(大於 0 才算);沒有上限 → 只顯示字數 */
  max?: number
  /** 計數屬於哪一個輸入元素的 id:播報只在它有焦點時念 */
  controlId?: string
  /** 控件停用 → 計數跟說明文字一樣改停用色(M24:停用優先) */
  disabled?: boolean
  /** 可編輯的框裡字數超過上限 → 計數改錯誤色(唯讀 / 停用不算:使用者改不了,不報錯) */
  over?: boolean
}

/** 字數超過上限多少(沒有上限或沒超過 = 0) */
export function overLimitBy(count: number, max: number | undefined): number {
  return max != null && count > max ? count - max : 0
}

/**
 * 超過上限時那一行錯誤說明的字(Field 錯誤區 / 單獨用時計數下面那一行;送出時也是這一句)。
 * 預設字住下方 FIELD_COUNT_DEFAULT_LABELS.overLimitError(研究 2026-12-01 BL-139 定的句子;同讀屏句「超過上限 N 字」);
 * `labels` = useControlOverLimit 解析好的字(I18nProvider `field.overLimitError`)。
 */
export function overLimitErrorText(over: number, labels: Pick<FieldCountLabels, 'overLimitError'> = FIELD_COUNT_DEFAULT_LABELS): string {
  return labels.overLimitError(over)
}

/**
 * 字數停下來多久才念(毫秒)。值取 Carbon TextArea 字元模式的延遲(`counterMode === 'word' ? 2000 : 1000`,
 * https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/react/src/components/TextArea/TextArea.tsx );
 * 每打一個字就念會跟讀屏自己的按鍵回音搶話。只在焦點還在這個輸入元素上時念:Polaris TextField 的計數 `aria-live={focus ? 'polite' : 'off'}`
 *(https://raw.githubusercontent.com/Shopify/polaris/main/polaris-react/src/components/TextField/TextField.tsx )。
 * 禮貌等級照 DS 既有的播報區一律 polite(Carbon 用 assertive,DS 不跟:`../../lib/drag-announcements.ts`「播報的禮貌等級 = polite」同一條理由)。
 */
export const COUNT_ANNOUNCE_PAUSE_MS = 1000

/** 看得見的計數:有上限「12 / 100」,沒有上限「12」;四位數起加逗號「1,234 / 2,000」 */
export function countDisplay({ count, max }: Pick<FieldCountValue, 'count' | 'max'>): string {
  return max != null ? `${formatCount(count)} / ${formatCount(max)}` : formatCount(count)
}

/**
 * 計數此刻是不是「超過上限」的樣子:可編輯的框字數超過上限(`over`),而且沒有停用(停用優先,M24)。
 * 看得見的錯誤色與讀屏句都只看這一支(field-controls.spec.md「字數計數」:超過上限只在可編輯的框、讀屏跟錯誤色同一個判斷)——
 * 唯讀 / 停用的框外部值超過上限時,顏色照說明色 / 停用色,讀屏也照念「上限 N 字」。
 */
export function countShowsOver(value: Pick<FieldCountValue, 'over' | 'disabled'>): boolean {
  return !value.disabled && !!value.over
}

/**
 * 讀屏念的整句(描述與播報同一句)與「超過上限」那一行錯誤說明的 DS 預設字(同 RemovalStatus「已移除」句型的語氣;
 * 超過上限的兩句 = 研究 2026-12-01 BL-139 定的句子);I18nProvider `field.<鍵>` 可換(FieldCount / useControlOverLimit 裡解析,BL-087)。
 */
const FIELD_COUNT_DEFAULT_LABELS = {
  characterCount: (count: number) => `已輸入 ${formatCount(count)} 字`,
  characterCountWithMax: (count: number, max: number) => `已輸入 ${formatCount(count)} 字，上限 ${formatCount(max)} 字`,
  characterCountOverLimit: (count: number, over: number) => `已輸入 ${formatCount(count)} 字，超過上限 ${formatCount(over)} 字`,
  overLimitError: (over: number) => `超過上限 ${formatCount(over)} 字`,
}
type FieldCountLabels = typeof FIELD_COUNT_DEFAULT_LABELS

/**
 * 讀屏念的整句(描述與播報同一句);計數是超過上限的樣子時(countShowsOver)念超過多少。
 * `labels` = FieldCount 解析好的字(I18nProvider `field.*`);沒給 = DS 預設中文。
 */
export function countSpeech(value: Pick<FieldCountValue, 'count' | 'max' | 'over' | 'disabled'> & { labels?: FieldCountLabels }): string {
  const { count, max, labels = FIELD_COUNT_DEFAULT_LABELS } = value
  if (max == null) return labels.characterCount(count)
  const over = countShowsOver(value) ? overLimitBy(count, max) : 0
  return over > 0 ? labels.characterCountOverLimit(count, over) : labels.characterCountWithMax(count, max)
}

function sameCount(a: FieldCountValue | null, b: FieldCountValue | null): boolean {
  if (a === b) return true
  if (!a || !b) return false
  return a.count === b.count && a.max === b.max && a.controlId === b.controlId && a.disabled === b.disabled && a.over === b.over
}

/** Field 收控件字數的 state(field.tsx 用):相同就不換物件,不多重繪一次 */
export function useFieldCountRegistry() {
  const [count, setCount] = React.useState<FieldCountValue | null>(null)
  const register = React.useCallback((next: FieldCountValue | null) => {
    setCount((current) => (sameCount(current, next) ? current : next))
  }, [])
  return [count, register] as const
}

/**
 * 控件(Input / Textarea)用:開了 `showCount` 時算字數,包在 Field 裡就交給 Field 畫。
 * @returns countId = 輸入元素的 `aria-describedby` 要接的 id(沒開計數 = undefined);
 *          controlId = 輸入元素要掛的 `id`(開了計數又沒有 id 時自動給一個,見下方);
 *          standalone = 不在 Field 裡時控件自己要畫的計數(在 Field 裡 / 沒開 = null)
 */
export function useControlCharCount({ enabled, value, maxLength, controlId, disabled, over = false }: {
  enabled: boolean
  value: unknown
  maxLength: number | undefined
  controlId: string | undefined
  disabled: boolean
  /** 字數超過上限、而且框可以編輯(`useControlOverLimit` 的 `over > 0`)→ 計數改錯誤色 */
  over?: boolean
}): { countId: string | undefined; controlId: string | undefined; standalone: FieldCountValue | null } {
  const fieldCtx = useFieldContext()
  const register = fieldCtx?.registerControlCount
  const autoId = React.useId()
  const standaloneId = `${autoId}-count`
  // 播報只在焦點還在這個輸入元素上時念,FieldCount 以 id 找它(field-controls.spec.md「字數計數」讀屏)。
  // 不在 Field 裡、使用端也沒給 id 時沒有 id 可找 → 開了計數就自動給一個,否則單獨用的計數永遠不念;沒開計數照舊不給,DOM 不變。
  const resolvedControlId = controlId ?? (enabled ? `${autoId}-control` : undefined)
  const count = enabled ? String(value ?? '').length : null
  const max = countLimit(maxLength)
  const countValue = React.useMemo<FieldCountValue | null>(
    () => (count == null ? null : { count, max, controlId: resolvedControlId, disabled, over }),
    [count, max, resolvedControlId, disabled, over],
  )
  // layout effect:計數跟著這一格畫面一起出現 / 更新,不先畫一格沒有計數的說明行
  useLayoutEffect(() => {
    if (!register || !countValue) return undefined
    register(countValue)
    return () => register(null)
  }, [register, countValue])
  if (!countValue) return { countId: undefined, controlId: resolvedControlId, standalone: null }
  return register && fieldCtx
    ? { countId: fieldCtx.countId, controlId: resolvedControlId, standalone: null }
    : { countId: standaloneId, controlId: resolvedControlId, standalone: countValue }
}

/** 上限 = 原生 `maxLength`,大於 0 才算(計數與超過上限共用這一個判斷) */
export function countLimit(maxLength: number | undefined): number | undefined {
  return typeof maxLength === 'number' && maxLength > 0 ? maxLength : undefined
}

/**
 * 控件(Input / Textarea)用:字數超過上限時的錯誤(檔頭「超過上限」)。
 * 「顯示錯誤」是控件自己的狀態(同 LinkInput 的 localError):離開欄位時字數仍超過 → 顯示;開始編輯 → 收掉(規則 5),再離開再驗(規則 6)。
 * @returns over = 超過多少(0 = 沒超過;計數的錯誤色與 `data-over-limit` 都看它,不等離開);
 *          errorText = 此刻要畫的那一行(沒有 = null);errorLineId = 那一行的 id(輸入元素 aria-describedby / aria-errormessage 接它);
 *          standaloneError = 不在 Field 裡時控件自己要畫的那一行;submitMarker = 輸入元素的 `data-over-limit`(送出時算錯,useFormValidation 讀);
 *          onBlur / onChange = 控件在輸入元素的 blur / change 呼叫
 */
export function useControlOverLimit({ count, maxLength, editable, controlRef }: {
  count: number
  maxLength: number | undefined
  /** 編輯態、而且不是表格格(naked):唯讀 / 停用 / 純顯示 / 表格格不報這個錯(表格格的錯誤由表格顯示) */
  editable: boolean
  /** 輸入元素:指標按著時離開、等這一下按完再驗,焦點若已回到它就不驗(規則 1 / 2) */
  controlRef: React.RefObject<HTMLElement | null>
}) {
  const fieldCtx = useFieldContext()
  const max = countLimit(maxLength)
  const over = editable ? overLimitBy(count, max) : 0
  const [shown, setShown] = React.useState(false)
  // 錯誤那一行的字:I18nProvider `field.overLimitError` → DS 預設(BL-087)
  const countLabels = useI18nLabels('field', FIELD_COUNT_DEFAULT_LABELS)
  const errorText = shown && over > 0 ? overLimitErrorText(over, countLabels) : null
  const register = fieldCtx?.registerControlError
  const standaloneErrorId = `${React.useId()}-over-limit`
  // 這一行的 id:Field 裡 = Field 的 errorId(那一行由 Field 畫;使用端的字勝出時同一個 id 指的是使用端那行),單獨用 = 自己那行
  const errorLineId = errorText == null ? undefined : register ? fieldCtx?.errorId : standaloneErrorId
  // layout effect:跟紅框同一格畫面出現,不先閃一格沒字的紅框(同 LinkInput)
  useLayoutEffect(() => {
    if (!register || errorText == null) return undefined
    register(errorText)
    return () => register(null)
  }, [register, errorText])
  // 指標按著時離開的,等這一下按完才驗(lib/press-settle.ts;form-validation.spec.md 規則 2 的延後):有上限的可編輯框才掛整頁的按壓追蹤
  const hasLimit = editable && max != null
  React.useEffect(() => (hasLimit ? retainPressTracking() : undefined), [hasLimit])
  const pending = React.useRef<(() => void) | null>(null)
  const dropPending = React.useCallback(() => {
    if (pending.current) cancelAfterPress(pending.current)
    pending.current = null
  }, [])
  React.useEffect(() => dropPending, [dropPending])
  // 離開欄位的那一下(與延後的那一筆)讀的是當下的字數,不是建立 handler 那一格的
  const overRef = React.useRef(over)
  useLayoutEffect(() => { overRef.current = over }, [over])
  const onBlur = React.useCallback(() => {
    dropPending()
    if (!isPointerPressed()) { setShown(overRef.current > 0); return }
    const run = () => {
      if (pending.current !== run) return
      pending.current = null
      // 焦點回到這一格(這一下按的是它自己)→ 規則 1 focus 中不驗,留給下一次離開
      if (controlRef.current && controlRef.current === document.activeElement) return
      setShown(overRef.current > 0)
    }
    pending.current = run
    runAfterPress(run)
  }, [controlRef, dropPending])
  const onChange = React.useCallback(() => {
    dropPending()
    setShown(false)
  }, [dropPending])
  return {
    over,
    errorText,
    errorLineId,
    standaloneError: !register && errorText != null ? { id: standaloneErrorId, text: errorText } : null,
    submitMarker: over > 0 ? overLimitErrorText(over, countLabels) : undefined,
    onBlur,
    onChange,
  }
}

/** 計數那一格 + 一直掛著的禮貌播報區(兄弟節點,見檔頭「讀屏」) */
function FieldCount({ id, value }: { id: string; value: FieldCountValue }) {
  const { count, max, controlId } = value
  const showsOver = countShowsOver(value)
  // 讀屏整句(描述與播報同一句):I18nProvider `field.*` → FIELD_COUNT_DEFAULT_LABELS;字表沒變時身分固定(下方 effect 的依賴)
  const speechLabels = useI18nLabels('field', FIELD_COUNT_DEFAULT_LABELS)
  const [said, setSaid] = React.useState({ text: '', n: 0 })
  const previousCount = React.useRef(count)
  React.useEffect(() => {
    if (previousCount.current === count) return undefined
    previousCount.current = count
    // 上一句已經過期 → 立刻收掉(拿掉文字不會被念出來)
    setSaid((p) => (p.text ? { ...p, text: '' } : p))
    const timer = window.setTimeout(() => {
      const control = controlId ? document.getElementById(controlId) : null
      if (!control || document.activeElement !== control) return
      // 播報與描述同一句、同一個判斷(countShowsOver:停用 / 唯讀不念超過)
      setSaid((p) => ({ text: countSpeech({ count, max, over: showsOver, labels: speechLabels }), n: p.n + 1 }))
    }, COUNT_ANNOUNCE_PAUSE_MS)
    return () => window.clearTimeout(timer)
  }, [count, max, controlId, showsOver, speechLabels])
  return (
    <>
      <span
        id={id}
        data-field-slot="count"
        // 字級 / 顏色 = FieldDescription(同一行的另一半;field.spec.md「樣式規範」);數字等寬(同 TimePicker / Pagination 的數字),打字時寬度不跳。
        // 超過上限 = FieldError 的錯誤色;判斷同讀屏句(countShowsOver,停用優先 M24)
        className={cn(FIELD_TEXT_CLASS, 'ml-auto shrink-0 whitespace-nowrap tabular-nums', showsOver ? 'text-error-text' : value.disabled ? 'text-fg-disabled' : 'text-fg-secondary')}
        // 同 FieldDescription:停用色的字必須明告 inactive(axe color-contrast 不把它當一般文字)
        aria-disabled={value.disabled || undefined}
      >
        <span aria-hidden="true">{countDisplay(value)}</span>
        <span className="sr-only">{countSpeech({ ...value, labels: speechLabels })}</span>
      </span>
      <span role="status" aria-live="polite" className="sr-only" data-field-count-status="">
        <span key={said.n}>{said.text}</span>
      </span>
    </>
  )
}

/**
 * 說明那一行:說明在左(可多行換行)、計數在右端;沒有說明時那一行只有計數(field-controls.spec.md「字數計數」)。
 * 只在開了計數時才換成這一行 —— 沒開計數的 Field,說明照舊是欄裡的直接子元素,DOM 與畫面都不變。
 */
export function FieldDescriptionRow({ description, count, countId }: {
  description?: React.ReactNode[]
  count: FieldCountValue
  countId: string
}) {
  return (
    // 說明 ↔ 計數 = Field 欄與欄的水平間距 gap-x-3(field.spec.md「樣式規範」表;同 horizontal 的 label ↔ control)
    <div className="flex items-start gap-x-3 min-w-0" data-field-slot="description-row">
      {description && description.length > 0 && (
        // 多個 FieldDescription 時照舊上下疊(gap-1 = Field 欄內 gap)
        <div className="flex flex-col gap-1 min-w-0 flex-1">{description}</div>
      )}
      <FieldCount id={countId} value={count} />
    </div>
  )
}
