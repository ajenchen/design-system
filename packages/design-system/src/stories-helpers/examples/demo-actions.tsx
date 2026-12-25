import React from 'react'
import { Button } from '@/design-system/components/Button/button'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter, DialogClose,
} from '@/design-system/components/Dialog/dialog'
import { Trash2 } from 'lucide-react'
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator,
} from '@/design-system/components/DropdownMenu/dropdown-menu'
import { toast, type ToastVariant } from '@/design-system/components/Toast/toast'

/**
 * 範例裡的按鈕接上「按鈕本來的行為」(2026-10-28 BA-specimen):畫面上看得到的按鈕都要能動(ssot F-S2;
 * 登記簿 A16「一堆按鈕都無法正常反應」),接的是按鈕本來的行為、不另造演出(登記簿 A13「為何要多做這種沒有意義讓人誤會的東西?」):
 * - 結果本來就不在畫面上的一次性動作(送出 / 儲存 / 匯出 / 下載 / 複製連結 / 刪除…)= 做完跳 Toast,寫做了什麼
 *   (登記簿 B26 送出成功跳提示)→ `done('已匯出 3 份文件')`;
 * - 有開關狀態的 = `pressed` 切換(Button 本來的 toggle)→ `<DemoToggle>{(on, flip) => <Button pressed={on} onClick={flip} … />}</DemoToggle>`;
 * - 溢出(···)、下拉指示、帶計數的入口 = 打開它收的那一串 → `<DemoMenu items={…}>`;
 * - 後面還有一層確認的危險動作(secondary / text + danger,button.spec.md「danger prop — 語意意圖」表)= 先開確認框
 *   → `<ConfirmAction>`;刪除用 `<ConfirmDelete>`(標題寫要不要刪哪一類、內文寫刪的是哪一個,登記簿 E17)。
 * **結果應該出現在畫面上、這則範例卻沒有那個畫面的動作不用 `done`**(進入編輯、插入、復原 / 重做、取消、重設、開啟 / 前往 /
 * 預覽 / 查看、搜尋、上傳 / 匯入要先選檔、套用格式或篩選):Toast 說「已…」會宣稱一件畫面上沒發生的事(A13)。
 * 這類先不接;點了要不要有反應,跟「純比外觀的按鈕格」併成同一題等 user 決定(在那之前不替它編結果)。
 * 用到 `done` / 選單 / 確認框的 story 檔,meta 要掛 `<Toaster />`(toast.spec.md:consumer 在 app root 放一次)。
 * 原本 Action Bar 教學頁自己寫一份(2026-10-28 前),Button / Badge 頁要用同一套 → 收成這一份(M17)。
 */

/**
 * 一次性動作做完的回饋:Toast 寫「做了什麼」。`variant` 預設 success;複製到剪貼簿(複製連結 / 分享連結)傳 `'neutral'` ——
 * toast.spec.md 變體表 neutral 那一列的例子就是「已複製到剪貼簿」,toast.stories.tsx 檔頭「複製類一律 neutral」。
 * 閘:scripts/gates/static/audit-content-quality.mjs「複製類 Toast 用了 success」(test:content-quality)。
 */
export const done = (title: string, variant: ToastVariant = 'success') => () => { toast({ variant, title }) }

/** 有開關狀態的按鈕:子節點拿到目前狀態與切換函式,按鈕本身照舊寫在原位(操作列的順序閘看得到) */
export function DemoToggle({ defaultOn = false, children }: { defaultOn?: boolean; children: (on: boolean, flip: () => void) => React.ReactNode }) {
  const [on, setOn] = React.useState(defaultOn)
  return <>{children(on, () => setOn((v) => !v))}</>
}

/**
 * 選單的一項。`done` = 選了之後跳的 Toast,只給結果本來就不在畫面上的動作(例:`{ label: '複製連結', done: '已複製連結', doneVariant: 'neutral' }`);
 * `doneVariant` 同 `done()` 的第二個參數(預設 success;複製到剪貼簿給 neutral)。
 * 沒給的(開啟某一則通知、前往設定、要先選檔或另開對話框的)選了只收起選單 —— 不替它編一句「已…」(見檔頭)。
 */
export type DemoMenuEntry = string | {
  label: string; description?: string; done?: string; doneVariant?: ToastVariant
  /**
   * 收在溢出裡的刪除(2026-12-10 BL-379 M-09):選了先開 `ConfirmDelete` 確認框。畫法照 DropdownMenu 規格「破壞性動作」
   * (Trash2 + `text-error`)、前面一條分隔線(同 ContextMenu / DropdownMenu 範例);一個選單最多一項。
   * action-bar.spec.md「danger 可見性」:不可復原的破壞性操作預設收進溢出選單。
   */
  confirmDelete?: { noun: string; target: string }
}

/**
 * 按下打開它收的那一串:溢出(···)收的低頻動作,或帶計數的入口(訊息 / 通知)。`title` = 選單標題(寫「是什麼、共幾則」)。
 */
export function DemoMenu({
  items, title, align = 'end', children,
}: { items: DemoMenuEntry[]; title?: string; align?: 'start' | 'end'; children: React.ReactElement }) {
  const deleteEntry = items.find((item) => typeof item !== 'string' && item.confirmDelete)
  const toDelete = typeof deleteEntry === 'string' ? undefined : deleteEntry?.confirmDelete
  const menu = (openDelete?: () => void) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent align={align}>
        {title && <DropdownMenuLabel>{title}</DropdownMenuLabel>}
        {items.map((item) => {
          const { label, description, done: doneTitle, doneVariant, confirmDelete } = typeof item === 'string' ? { label: item, description: undefined, done: undefined, doneVariant: undefined, confirmDelete: undefined } : item
          if (confirmDelete) {
            return (
              <React.Fragment key={label}>
                <DropdownMenuSeparator />
                <DropdownMenuItem startIcon={Trash2} className="text-error" onSelect={openDelete}>{label}</DropdownMenuItem>
              </React.Fragment>
            )
          }
          return (
            <DropdownMenuItem key={label} description={description} onSelect={doneTitle ? done(doneTitle, doneVariant) : undefined}>
              {label}
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
  return toDelete ? <ConfirmDelete noun={toDelete.noun} target={toDelete.target}>{(open) => menu(open)}</ConfirmDelete> : menu()
}

/**
 * 後面還有一層確認的危險動作:先開確認框,確認後才做(Toast 寫做了什麼)。
 * 最後那一顆預設紅底(`primary` + `danger` = 按下去就救不回來,button.spec.md「danger prop — 語意意圖」);救得回來的傳 `danger={false}`,用一般主按鈕。
 */
export function ConfirmAction({
  title, body, confirmLabel, doneTitle, danger = true, children,
}: { title: string; body: string; confirmLabel: string; doneTitle: string; danger?: boolean; children: (open: () => void) => React.ReactNode }) {
  const [open, setOpen] = React.useState(false)
  // 後果那一句寫在主體裡 → 綁成對話框的說明,讀屏打開時連同標題一起念(dialog.spec.md「確認框的後果句要綁成說明」)
  const bodyId = React.useId()
  return (
    <>
      {children(() => setOpen(true))}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent height="hug" width="sm" aria-describedby={bodyId}>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <p id={bodyId} className="text-body">{body}</p>
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="tertiary">取消</Button>
            </DialogClose>
            <Button variant="primary" danger={danger} onClick={() => { setOpen(false); done(doneTitle)() }}>{confirmLabel}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

/**
 * 刪除:先確認再刪(登記簿 E17:標題寫要不要刪哪一類東西、內文寫刪的是哪一個)。內文說「無法復原」——
 * 操作列裡不可復原的刪除要收進溢出(`DemoMenu` 的 `confirmDelete`;action-bar.spec.md「danger 可見性」),不攤在列上。
 */
export function ConfirmDelete({ noun, target, children }: { noun: string; target: string; children: (open: () => void) => React.ReactNode }) {
  return (
    <ConfirmAction title={`是否刪除${noun}`} body={`確定要刪除${target}嗎?刪除後無法復原。`} confirmLabel="刪除" doneTitle={`已刪除${target}`}>
      {children}
    </ConfirmAction>
  )
}

/**
 * 移到垃圾桶:可以復原的刪除(2026-12-10 BL-379 M-09)。action-bar.spec.md「danger 可見性」只准「高頻且可逆」的破壞性操作攤在列上
 * —— 範例要示範列上看得見的 danger 鈕(分隔線那幾則)就用這一個,不用內文寫「無法復原」的 `ConfirmDelete`。
 * 救得回來,所以確認框最後那一顆是一般主按鈕,不用紅底(閘:scripts/gates/static/audit-content-quality.mjs Detects 11)。
 */
export function ConfirmTrash({ noun, target, children }: { noun: string; target: string; children: (open: () => void) => React.ReactNode }) {
  return (
    <ConfirmAction danger={false} title={`是否將${noun}移到垃圾桶`} body={`${target}會移到垃圾桶,30 天內可以從垃圾桶還原。`} confirmLabel="移到垃圾桶" doneTitle={`已將${target}移到垃圾桶`}>
      {children}
    </ConfirmAction>
  )
}
