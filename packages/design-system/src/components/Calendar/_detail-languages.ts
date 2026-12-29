// 「任務用內建詳情」換介面語言用的資料(calendar.stories.tsx 的「介面語言」控制項;`_` 前綴 = 示範用的私有檔,不進 index)。
// 產品換語言要給三樣東西:DS 元件的字(`I18nProvider`)、產品自己的欄位名與選項、`locale`(日期寫法)。
// 英文的 DS 字用內建的 `EN_US_LABELS`;日文、德文 DS 沒有內建,由產品自己給 —— 這裡只列這個畫面用得到的字。
import type { CalendarCategory } from './calendar'
import type { CalendarDemoWords } from './_calendar-demo'
import { EN_US_LABELS } from '@/design-system/lib/i18n/en-us'
import type { I18nLabels } from '@/design-system/lib/i18n/i18n-context'

export type DetailLanguage = 'zh-TW' | 'en-US' | 'ja-JP' | 'de-DE'

/** 一筆事件裡跟著語言換的字(事件的時間、顏色、類別 id 在 calendar.stories.tsx,四種語言共用) */
type EventText = { title: string; location?: string; description?: string; assignee?: string }

export interface DetailLanguageText {
  /** DS 元件的字;繁中 = 內建預設,不用給 */
  ds: I18nLabels
  /** 產品自己的字(新增對話框、刪除…);繁中用示範殼的預設 */
  words?: CalendarDemoWords
  /** 類別的名字,鍵 = 類別 id */
  categories: Readonly<Record<'meeting' | 'review', string>>
  due: string
  assignee: string
  assigneePlaceholder: string
  status: string
  /** 會議自己多的一欄(英文 12 小時制、德文都比標籤欄上限長 → 換成兩行) */
  teamsMeeting: string
  /** 狀態選項的名字,鍵 = 選項的 value */
  statuses: Readonly<Record<'todo' | 'in-progress' | 'done', string>>
  /** 鍵 = 事件 id */
  events: Readonly<Record<'mx1' | 'mx2' | 'mx3' | 'mx4' | 'mx5' | 'mx6' | 'mx7', EventText>>
}

export const DETAIL_LANGUAGE_TEXT: Readonly<Record<DetailLanguage, DetailLanguageText>> = {
  'zh-TW': {
    ds: {},
    categories: { meeting: '內部會議', review: '上線檢查' },
    due: '截止日',
    assignee: '負責人',
    assigneePlaceholder: '指派負責人…',
    status: '狀態',
    teamsMeeting: 'Teams 會議',
    statuses: { todo: '待處理', 'in-progress': '進行中', done: '已完成' },
    events: {
      mx1: { title: '交付結帳頁設計稿', description: '桌機與手機兩版,含付款失敗的錯誤畫面。', assignee: '陳美玲' },
      mx2: { title: '設計審查', location: '3F 大會議室' },
      mx3: { title: '金流串接測試', assignee: '王小明' },
      mx4: { title: '每週站會' },
      mx5: { title: '上線前審查', location: '線上會議' },
      mx6: { title: '更新說明中心文章', assignee: '我' },
      mx7: { title: '公司創立紀念日', description: '全公司放假一天，客服照常輪值。' },
    },
  },
  'en-US': {
    ds: EN_US_LABELS,
    words: {
      moreActions: 'More actions', remove: 'Delete', removed: 'Event deleted', undo: 'Undo',
      createTitle: 'New event', name: 'Name', namePlaceholder: 'e.g. Design review', nameRequired: 'Name is required',
      date: 'Date', cancel: 'Cancel', create: 'Create', created: 'Event created',
      discardTitle: 'Discard unsaved changes?', discardBody: 'This event has not been created yet. Closing will discard what you entered.', discardConfirm: 'Discard and close',
      allDay: 'All day', assignee: 'Assignee', status: 'Status', statuses: { todo: 'To do', 'in-progress': 'In progress', done: 'Done' },
    },
    categories: { meeting: 'Internal meeting', review: 'Launch review' },
    due: 'Due date',
    assignee: 'Assignee',
    assigneePlaceholder: 'Assign someone…',
    status: 'Status',
    teamsMeeting: 'Teams meeting',
    statuses: { todo: 'To do', 'in-progress': 'In progress', done: 'Done' },
    events: {
      mx1: { title: 'Deliver checkout designs', description: 'Desktop and mobile versions, including the payment failure screen.', assignee: 'Emily Chen' },
      mx2: { title: 'Design review', location: 'Main room, 3F' },
      mx3: { title: 'Test payment integration', assignee: 'Alex Lin' },
      mx4: { title: 'Weekly stand-up' },
      mx5: { title: 'Pre-launch review', location: 'Online' },
      mx6: { title: 'Update help center articles', assignee: 'Me' },
      mx7: { title: 'Company anniversary', description: 'Company holiday. Customer support stays on shift.' },
    },
  },
  'ja-JP': {
    ds: {
      calendar: {
        grid: (monthTitle: string) => `${monthTitle}のカレンダー`,
        day: (fullDate: string, eventCount: number) => `${fullDate}、予定${eventCount}件`,
        todayPrefix: '今日、',
        event: (title: string, when: string, allDay: boolean) => `${title}、${when}${allDay ? '、終日' : ''}`,
        more: (fullDate: string, count: number) => `${fullDate}、ほか${count}件`,
        moreListClose: '閉じる',
        navigation: '月の移動',
        previous: '前の月',
        next: '次の月',
        today: '今日',
        create: '予定を追加',
        toolbar: 'カレンダーのツールバー',
        toolbarMore: 'その他の操作',
        detailClose: '閉じる',
        detailTitle: 'タイトル',
        detailStart: '開始',
        detailEnd: '終了',
        detailErrorEndBeforeStart: '終了は開始より後にしてください',
        detailAllDay: '終日',
        detailLocation: '場所',
        detailLocationPlaceholder: '場所を追加…',
        detailDescription: '説明',
        detailDescriptionPlaceholder: '説明を追加…',
        detailCategory: 'カテゴリー',
        detailCategoryPlaceholder: 'カテゴリーを選択…',
      },
      'date-grid': { monthDropdown: '月を選択', next: '次の月', previous: '前の月', selectedSuffix: '、選択中', todayPrefix: '今日、', yearDropdown: '年を選択' },
      'date-picker': { clear: '日付をクリア', confirm: 'OK', now: '現在', nowDisabledReason: '今日は選択できません', panelLabel: '日付を選択', today: '今日' },
      'time-picker': { hour: '時', minute: '分', period: '午前／午後' },
      'inline-edit': { edit: (name?: string) => (name ? `${name}を編集` : '編集') },
      select: { clear: '選択をクリア', placeholder: '選択…' },
    },
    words: {
      moreActions: 'その他の操作', remove: '削除', removed: '予定を削除しました', undo: '元に戻す',
      createTitle: '予定を追加', name: '名前', namePlaceholder: '例：デザインレビュー', nameRequired: '名前を入力してください',
      date: '日付', cancel: 'キャンセル', create: '追加', created: '予定を追加しました',
      discardTitle: '変更を破棄しますか？', discardBody: 'この予定はまだ追加されていません。閉じると入力した内容は失われます。', discardConfirm: '保存せずに閉じる',
      allDay: '終日', assignee: '担当者', status: 'ステータス', statuses: { todo: '未着手', 'in-progress': '進行中', done: '完了' },
    },
    categories: { meeting: '社内会議', review: 'リリース確認' },
    due: '期限',
    assignee: '担当者',
    assigneePlaceholder: '担当者を割り当て…',
    status: 'ステータス',
    teamsMeeting: 'Teams 会議',
    statuses: { todo: '未着手', 'in-progress': '進行中', done: '完了' },
    events: {
      mx1: { title: '決済ページのデザイン納品', description: 'PC版とモバイル版。支払い失敗のエラー画面を含みます。', assignee: '佐藤 美咲' },
      mx2: { title: 'デザインレビュー', location: '3F 大会議室' },
      mx3: { title: '決済連携テスト', assignee: '鈴木 健' },
      mx4: { title: '週次ミーティング' },
      mx5: { title: 'リリース前レビュー', location: 'オンライン会議' },
      mx6: { title: 'ヘルプ記事の更新', assignee: '自分' },
      mx7: { title: '創立記念日', description: '全社休業日。カスタマーサポートは通常どおり対応します。' },
    },
  },
  'de-DE': {
    ds: {
      calendar: {
        grid: (monthTitle: string) => `Monatskalender, ${monthTitle}`,
        day: (fullDate: string, eventCount: number) => `${fullDate}, ${eventCount} ${eventCount === 1 ? 'Termin' : 'Termine'}`,
        todayPrefix: 'Heute, ',
        event: (title: string, when: string, allDay: boolean) => `${title}, ${when}${allDay ? ', ganztägig' : ''}`,
        more: (fullDate: string, count: number) => `${fullDate}, ${count} ${count === 1 ? 'weiterer Termin' : 'weitere Termine'}`,
        moreListClose: 'Schließen',
        navigation: 'Monatsnavigation',
        previous: 'Vorheriger Monat',
        next: 'Nächster Monat',
        today: 'Heute',
        create: 'Neuer Termin',
        toolbar: 'Kalender-Symbolleiste',
        toolbarMore: 'Weitere Aktionen',
        detailClose: 'Schließen',
        detailTitle: 'Titel',
        detailStart: 'Beginn',
        detailEnd: 'Ende',
        detailErrorEndBeforeStart: 'Das Ende darf nicht vor dem Beginn liegen',
        detailAllDay: 'Ganztägig',
        detailLocation: 'Ort',
        detailLocationPlaceholder: 'Ort hinzufügen…',
        detailDescription: 'Beschreibung',
        detailDescriptionPlaceholder: 'Beschreibung hinzufügen…',
        detailCategory: 'Kategorie',
        detailCategoryPlaceholder: 'Kategorie auswählen…',
      },
      'date-grid': { monthDropdown: 'Monat auswählen', next: 'Nächster Monat', previous: 'Vorheriger Monat', selectedSuffix: ', ausgewählt', todayPrefix: 'Heute, ', yearDropdown: 'Jahr auswählen' },
      'date-picker': { clear: 'Datum löschen', confirm: 'OK', now: 'Jetzt', nowDisabledReason: 'Heute ist nicht verfügbar', panelLabel: 'Datum auswählen', today: 'Heute' },
      'time-picker': { hour: 'Stunde', minute: 'Minute', period: 'AM/PM' },
      'inline-edit': { edit: (name?: string) => (name ? `${name} bearbeiten` : 'Bearbeiten') },
      select: { clear: 'Auswahl löschen', placeholder: 'Auswählen…' },
    },
    words: {
      moreActions: 'Weitere Aktionen', remove: 'Löschen', removed: 'Termin gelöscht', undo: 'Rückgängig',
      createTitle: 'Neuer Termin', name: 'Name', namePlaceholder: 'z. B. Designprüfung', nameRequired: 'Name ist erforderlich',
      date: 'Datum', cancel: 'Abbrechen', create: 'Erstellen', created: 'Termin erstellt',
      discardTitle: 'Änderungen verwerfen?', discardBody: 'Der Termin wurde noch nicht erstellt. Beim Schließen gehen die Eingaben verloren.', discardConfirm: 'Verwerfen und schließen',
      allDay: 'Ganztägig', assignee: 'Zuständig', status: 'Status', statuses: { todo: 'Offen', 'in-progress': 'In Bearbeitung', done: 'Erledigt' },
    },
    categories: { meeting: 'Internes Meeting', review: 'Startprüfung' },
    due: 'Fälligkeitsdatum',
    assignee: 'Zuständig',
    assigneePlaceholder: 'Person zuweisen…',
    status: 'Status',
    teamsMeeting: 'Teams-Besprechung',
    statuses: { todo: 'Offen', 'in-progress': 'In Bearbeitung', done: 'Erledigt' },
    events: {
      mx1: { title: 'Kassendesign übergeben', description: 'Desktop- und Mobilversion, einschließlich der Fehlerseite bei Zahlungsproblemen.', assignee: 'Anna Schneider' },
      mx2: { title: 'Designprüfung', location: 'Großer Saal, 3. OG' },
      mx3: { title: 'Zahlungsanbindung testen', assignee: 'Jonas Weber' },
      mx4: { title: 'Wöchentliches Stand-up' },
      mx5: { title: 'Prüfung vor dem Start', location: 'Online' },
      mx6: { title: 'Hilfeartikel aktualisieren', assignee: 'Ich' },
      mx7: { title: 'Firmenjubiläum', description: 'Betriebsfrei. Der Kundendienst ist wie gewohnt erreichbar.' },
    },
  },
}

/** 詳情的類別清單(`eventDetail.categories`):id 與顏色四種語言共用,名字跟著語言換 */
export const detailCategoriesOf = (text: DetailLanguageText): readonly CalendarCategory[] => [
  { id: 'meeting', name: text.categories.meeting, color: 'blue' },
  { id: 'review', name: text.categories.review, color: 'red' },
]
