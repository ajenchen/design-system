// 「欄位名特別長的事件詳情」量測夾具(test-only;calendar.stories.tsx「欄位名特別長的詳情」渲染它)。
// 只服務自動量測:scripts/gates/browser/calendar-month-invariant.mjs 的 DT-lang-* 幾格 —— 標籤欄碰到上限時換行、不截短,而且日期加時間編輯中放得下(calendar.spec.md「事件詳情浮層」)。
// 一筆會議列出全部內建欄位,產品再加三欄:前兩欄的名字都比上限長(德文第二欄是一個拆不開的複合字),最後一欄是一行的短名字。加的 Field 不寫排列方向,跟著詳情那一組走。
// 短名字放最後:最後一列要是換行的名字,面板下緣最近的就是字、不是值的框,layout-body-edges-invariant.mjs 量不到底距。
// 四種語言其餘的字共用 ./_detail-languages.ts;這裡的日文、德文沒有經過母語者校對,讀者看不到這一則。
// @story-baseline: packages/design-system/src/components/Calendar/calendar.stories.tsx#TaskBuiltInDetail
// ── 消費的 SSOT ──
// - components: [Calendar(經 ./_calendar-demo.tsx 的示範殼), Field / FieldLabel, InlineEdit]
// - patterns: [lib/i18n I18nProvider(整組字換語言), ./_detail-languages.ts(四種語言的字)]
// - spec refs: [calendar.spec.md「事件詳情浮層」(標籤欄上限、換行不截短)]
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { InlineEdit } from '@/design-system/components/InlineEdit/inline-edit'
import { I18nProvider } from '@/design-system/lib/i18n/i18n-context'
import { CalendarDemo } from './_calendar-demo'
import { DETAIL_LANGUAGE_TEXT, detailCategoriesOf, type DetailLanguage } from './_detail-languages'
import type { CalendarEvent } from './calendar'

const LONG_NAMES: Readonly<Record<DetailLanguage, readonly [link: string, owner: string]>> = {
  'zh-TW': ['線上會議連結與撥入號碼', '負責彙整會議紀錄的人'],
  'en-US': ['Video conference link', 'Meeting notes owner'],
  'ja-JP': ['オンライン会議のリンク', '議事録をまとめる担当者'],
  'de-DE': ['Teams-Besprechung', 'Besprechungsverantwortliche'],
}

export function DetailLongNamesFixture({ language }: { language: DetailLanguage }) {
  const text = DETAIL_LANGUAGE_TEXT[language]
  const [link, owner] = LONG_NAMES[language]
  const now = new Date(2026, 1, 16, 9, 0)
  const events: CalendarEvent[] = [
    // 最寬的日期時間:數字裡 1 最窄,所以日期不含 1;開始 = 12 小時制最寬(半夜 12 點,小時兩位數、英文 AM 比 PM 寬),結束 = 24 小時制最寬(小時兩位數、不含 1)
    { id: 'long-names', title: text.events.mx2.title, start: '2026-02-02T00:00', end: '2026-02-02T22:44', categoryId: 'meeting', location: text.events.mx2.location, description: text.events.mx1.description },
  ]
  return (
    <I18nProvider labels={text.ds}>
      <CalendarDemo
        key={language}
        defaultReferenceDate={now}
        today={now}
        events={events}
        locale={language}
        words={text.words}
        categories={detailCategoriesOf(text)}
        renderExtra={() => (
          <>
            <Field>
              <FieldLabel>{link}</FieldLabel>
              <InlineEdit value="teams.example.com/design" label={link} onCommit={() => {}} />
            </Field>
            <Field>
              <FieldLabel>{owner}</FieldLabel>
              <InlineEdit value={text.events.mx1.assignee ?? ''} label={owner} onCommit={() => {}} />
            </Field>
            <Field>
              <FieldLabel>{text.assignee}</FieldLabel>
              <InlineEdit value={text.events.mx3.assignee ?? ''} label={text.assignee} onCommit={() => {}} />
            </Field>
          </>
        )}
      />
    </I18nProvider>
  )
}
