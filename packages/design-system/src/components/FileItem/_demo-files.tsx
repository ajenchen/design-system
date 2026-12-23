// FileItem 範例(展示 / 設計規格)共用的「點了會有反應」的檔案動作與上傳管理器面板。
// 底線開頭 = 不進套件出口(gen-design-system-barrel 略過 `_` 開頭檔,同 AppShell/_demo-helpers.tsx)。
//
// 為什麼有這支(2026-10-28):三層的刪除 / 下載 / 重試 / 收合 / 點列原本全接空函式,點了沒有任何反應
// (user 2026-09-08「一堆按鈕都無法正常反應」〔UD-A16〕)。行為只用 FileItem 規格寫過的:
// - 刪除 = 那一列拿掉;重試 = 回到上傳中、跑完變完成;下載 = 跳一則通知(Toast);
// - 點已上傳 / 已完成的列 = 用 FileViewer 開(file-item.spec.md「`surface="upload-manager"`」表的 Row-click 列);
// - 錯誤說明裡的「查看紀錄」= 導覽到這一筆上傳的紀錄頁(範例環境改開對話框顯示;連結長相照 file-item.spec.md「Description ReactNode 可含 clickable 元素」;規格那段程式範例 2026-11-21 起也寫「查看紀錄」,與範例畫面同一個字樣 —— AGENTS.md「單一檔案不中英夾雜」)。
// 進度只在按下「重試」之後才開始跑:靜止畫面沒有任何計時器,截圖每次相同。
// 用到通知的 story 自己掛 <Toaster />(toast.spec.md:每個獨立 story root 一個)。
import * as React from 'react'
import { Trash2, ChevronDown, ChevronUp } from 'lucide-react'
import { FileItem } from './file-item'
import { Button } from '@/design-system/components/Button/button'
import { FileViewer } from '@/design-system/components/FileViewer/file-viewer'
import type { FileInfo } from '@/design-system/components/FileViewer/file-viewer-types'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogBody } from '@/design-system/components/Dialog/dialog'
import { toast } from '@/design-system/components/Toast/toast'
import { SurfaceHeader, SurfaceBody, COMPACT_HEADER_SLOT } from '@/design-system/patterns/overlay-surface/overlay-surface'
import { PopoverTitle } from '@/design-system/components/Popover/popover'

export type DemoFileStatus = 'uploading' | 'completed' | 'error'

export interface DemoFile {
  /** 這一筆上傳的識別:同一個檔可以上傳很多次、每次一筆(命名同 Ant Design Upload 的 UploadFile.uid,https://ant.design/components/upload#uploadfile)。
   *  不用 id:`name` + `id` 是人員範例資料的形狀,overlay-story-contract S12 會拿它比「同一個人只有一組 ID」,同檔同一張照片的三種狀態因此被當成同一人三個編號(2026-11-04 審查) */
  uid: string
  name: string
  mimeType: string
  /** 不傳 = 已上傳的靜態附件(無進度條、無狀態圖示) */
  status?: DemoFileStatus
  progress?: number
  /** 檔案大小(完成 / 靜態時當說明顯示;上傳中顯示 uploadingText) */
  size: string
  /** 上傳中的說明,例「3.0 MB / 7.5 MB」;沒給就顯示「上傳中 N%」 */
  uploadingText?: string
  /** 完成 / 靜態時的說明;沒給就顯示 size */
  description?: string
  /** 錯誤說明(後面接「查看紀錄」) */
  errorText?: string
  /** false = 錯誤說明後面不接「查看紀錄」 */
  errorLog?: boolean
  thumbnailSrc?: string
  /** FileViewer 預覽來源;沒給就用 thumbnailSrc(FileViewer 對不能預覽的類型有自己的退回畫面) */
  url?: string
}

/** 錯誤說明裡的「查看紀錄」:導覽到這一筆上傳的紀錄頁。範例環境不離開頁面,點了改用 Dialog 顯示那一頁的內容(按 × / Esc / 點外面關) */
function ErrorWithLog({ text, file, uid }: { text: string; file: string; uid: string }) {
  const [open, setOpen] = React.useState(false)
  return (
    <>
      {text}{' '}
      {/* 導覽 → <a href>(button.spec.md「何時不用」表「句子裡的導覽(換頁 / 開網址)」那列:`<Button variant="link" inline asChild>` 包 `<a href>`),href 是這一筆上傳的紀錄頁、不是 `#` 假網址(2026-12-11 協調者定,BL-419);
          長相照 user 2026-09-26 選的乙案:紅字加底線、滑過不變(file-item.spec.md:245)。
          範例環境離開頁面會讓 story 變空白,所以攔下點擊、改開對話框顯示紀錄頁內容 —— 同 breadcrumb.stories.tsx 真實路徑 + preventDefault 的範例寫法 */}
      <a href={`/uploads/${uid}/log`} className="underline" onClick={(e) => { e.preventDefault(); setOpen(true) }}>
        查看紀錄
      </a>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent height="hug" width="sm">
          <DialogHeader>
            <DialogTitle>上傳紀錄 · {file}</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <p className="text-body text-foreground">伺服器 30 秒內沒有回應(408 Request Timeout),上傳已停止。按列上的重試可以從頭再傳一次。</p>
          </DialogBody>
        </DialogContent>
      </Dialog>
    </>
  )
}

/** 沒給 errorText 時的錯誤說明(2026-11-18 前是一句英文,連結也是英文 —— 稽核 A113,範例畫面一律中文) */
const DEFAULT_ERROR_TEXT = '上傳失敗。'

/** 重試後每一格進度的間隔與步幅(只在按下重試之後才跑) */
const RETRY_TICK_MS = 300
const RETRY_STEP = 25

/**
 * 一份可以真的操作的檔案清單。回傳 `itemProps(f)` = 一列 FileItem 需要的 props(說明、狀態圖示的滑過替換、
 * 點列開檔、列尾刪除鈕),`viewer` = 點列開出來的 FileViewer(放在 story 裡任何位置)。
 * `clickable: false` = 這幾列不傳 onClick(示範「點列本身沒反應的列不上滑過底色」)。
 * `attachWhenDone` = 重試傳完就變成已存的附件(拿掉狀態與進度條;file-item.spec.md「`surface="form"`」);不傳 = 完成的列保留狀態。
 */
export function useFileDemo(initial: readonly DemoFile[], { clickable = true, attachWhenDone = false }: { clickable?: boolean; attachWhenDone?: boolean } = {}) {
  const [files, setFiles] = React.useState<DemoFile[]>(() => [...initial])
  const timers = React.useRef(new Map<string, number>())
  React.useEffect(() => () => { timers.current.forEach((t) => window.clearInterval(t)) }, [])

  const remove = React.useCallback((id: string) => {
    window.clearInterval(timers.current.get(id))
    setFiles((fs) => fs.filter((f) => f.uid !== id))
  }, [])
  const retry = React.useCallback((id: string) => {
    window.clearInterval(timers.current.get(id))
    setFiles((fs) => fs.map((f) => (f.uid === id ? { ...f, status: 'uploading', progress: 0, uploadingText: undefined } : f)))
    timers.current.set(id, window.setInterval(() => {
      setFiles((fs) => fs.map((f) => {
        if (f.uid !== id || f.status !== 'uploading') return f
        const progress = Math.min(100, (f.progress ?? 0) + RETRY_STEP)
        if (progress < 100) return { ...f, progress }
        window.clearInterval(timers.current.get(id))
        return { ...f, status: attachWhenDone ? undefined : 'completed', progress: undefined }
      }))
    }, RETRY_TICK_MS))
  }, [attachWhenDone])
  const download = React.useCallback((f: DemoFile) => { toast({ title: `已開始下載 ${f.name}` }) }, [])

  const openable = files.filter((f) => f.status === undefined || f.status === 'completed')
  const [viewing, setViewing] = React.useState<number | null>(null)
  const open = (id: string) => setViewing(openable.findIndex((o) => o.uid === id))
  const viewerFiles: FileInfo[] = openable.map((f) => ({ id: f.uid, name: f.name, url: f.url ?? f.thumbnailSrc ?? '', mimeType: f.mimeType, description: f.size }))
  const viewer = (
    <FileViewer files={viewerFiles} open={viewing !== null} onOpenChange={(o) => { if (!o) setViewing(null) }} index={viewing ?? 0} onIndexChange={setViewing} />
  )

  const itemProps = (f: DemoFile) => ({
    name: f.name,
    status: f.status,
    progress: f.status === 'uploading' || f.status === 'error' ? (f.progress ?? 0) : undefined,
    thumbnailSrc: f.thumbnailSrc,
    description:
      f.status === 'uploading' ? (f.uploadingText ?? `上傳中 ${f.progress ?? 0}%`)
        : f.status === 'error'
          ? (f.errorLog === false ? (f.errorText ?? DEFAULT_ERROR_TEXT) : <ErrorWithLog text={f.errorText ?? DEFAULT_ERROR_TEXT} file={f.name} uid={f.uid} />)
          : (f.description ?? f.size),
    onDownload: f.status === 'completed' ? () => download(f) : undefined,
    onRetry: f.status === 'error' ? () => retry(f.uid) : undefined,
    onClick: clickable && (f.status === undefined || f.status === 'completed')
      ? () => open(f.uid)
      : undefined,
    // 列內操作的讀屏名稱帶檔名(file-item.anatomy.stories.tsx「無障礙與鍵盤」:只寫「刪除」分不出是哪一列)
    actions: <Button size="xs" iconOnly variant="text" startIcon={Trash2} aria-label={`刪除 ${f.name}`} onClick={() => remove(f.uid)} />,
  })

  return { files, itemProps, viewer, open, remove, retry, download }
}

/** 全部成功後,面板自己收起前停留的時間(5 秒;file-item.spec.md upload-manager「全部成功」那一列〔UD-U1021-17〕) */
export const UPLOAD_MANAGER_DISMISS_MS = 5000
/** 收起倒數每隔多久看一次「有沒有人在看面板」 */
const DISMISS_CHECK_MS = 200

/**
 * 上傳管理器面板(file-item.spec.md「upload-manager 浮層面板 composition」)。
 * - 標頭只有收合鈕:傳輸中只能收合,沒有 ×(file-item.spec.md「upload-manager 浮層面板 composition」第一點);收合 = 把清單收起來,只留標頭。
 * - 全部成功 → 5 秒後整個面板收起;滑鼠在面板上或鍵盤焦點在面板裡時暫停,離開重新計時。
 * - 有失敗的檔案就不收起;收合著時出現新的失敗,自動展開讓使用者看到(同上那一列)。
 * - 清單刪到一列都不剩,面板就沒有東西可管理,直接收起。
 */
export function UploadManagerPanel({
  mode,
  title,
  files: initial,
  hoverTargetId,
}: {
  mode: 'rich' | 'compact'
  /** 標題;傳函式就跟著清單變(還在傳送幾個、失敗幾個) */
  title: string | ((count: { uploading: number; failed: number }) => string)
  files: readonly DemoFile[]
  /** 視覺稽核滑過截圖要滑的那一列(data-visual-hover-target) */
  hoverTargetId?: string
}) {
  const demo = useFileDemo(initial)
  const [expanded, setExpanded] = React.useState(true)
  const [dismissed, setDismissed] = React.useState(false)
  const panelRef = React.useRef<HTMLDivElement>(null)

  const uploading = demo.files.filter((f) => f.status === 'uploading').length
  const failed = demo.files.filter((f) => f.status === 'error').length
  const allDone = demo.files.length > 0 && demo.files.every((f) => f.status === 'completed')

  // 收合著時出現新的失敗 → 自動展開(只看「變多」,使用者自己收起時不會被立刻彈開)
  const prevFailed = React.useRef(failed)
  React.useEffect(() => {
    if (failed > prevFailed.current) setExpanded(true)
    prevFailed.current = failed
  }, [failed])

  // 全部成功才開始看:滑鼠停在面板上(:hover)或鍵盤焦點在面板裡(:focus-visible)就重新起算,連續 5 秒都不是才收起。
  // 每一拍直接問 DOM,不靠 pointerleave / blur 事件記狀態 —— 被按的重試 / 刪除鈕自己消失時,瀏覽器既不送 blur、
  // 滑鼠移開時也不對面板送 pointerleave(兩種都由探針實測過),記成狀態會以為一直有人在看、面板永遠不收。
  // 還沒全部成功時不開任何計時器(靜止畫面截圖每次相同)。清單有變動也重新起算。
  React.useEffect(() => {
    if (!allDone) return
    let quietSince = Date.now()
    const t = window.setInterval(() => {
      const panel = panelRef.current
      if (panel && (panel.matches(':hover') || panel.querySelector(':focus-visible'))) { quietSince = Date.now(); return }
      if (Date.now() - quietSince >= UPLOAD_MANAGER_DISMISS_MS) setDismissed(true)
    }, DISMISS_CHECK_MS)
    return () => window.clearInterval(t)
  }, [allDone, demo.files])

  if (dismissed || demo.files.length === 0) return demo.viewer
  return (
    <>
      <div
        ref={panelRef}
        data-upload-manager
        className="max-w-md flex flex-col rounded-lg border border-border bg-surface-raised shadow-[var(--elevation-200)]"
      >
        {/* header 消費 overlay-surface SurfaceHeader + PopoverTitle(輕量浮層 chrome SSOT,非手刻) */}
        {/* 右側收合鈕走 SurfaceHeader 的右側按鈕位(overlay-surface.spec.md「SurfaceHeader」右側按鈕位;沒有 × 所以不放分隔線) */}
        <SurfaceHeader
          className={`justify-between ${COMPACT_HEADER_SLOT}`}
          actions={
            <Button
              iconOnly
              variant="text"
              size="sm"
              startIcon={expanded ? ChevronDown : ChevronUp}
              aria-label={expanded ? '收合' : '展開'}
              aria-expanded={expanded}
              onClick={() => setExpanded((v) => !v)}
            />
          }
        >
          <PopoverTitle>{typeof title === 'function' ? title({ uploading, failed }) : title}</PopoverTitle>
        </SurfaceHeader>
        {/* body 消費 overlay-surface SurfaceBody:左右 0、上下 tight/2、列間 0(列自己帶 gutter 與另一半上下,見 file-item.spec.md) */}
        {expanded && (
          <SurfaceBody className="flex flex-col gap-0 !px-0 !py-[calc(var(--layout-space-tight)/2)]">
            {demo.files.map((f) => (
              <FileItem key={f.uid} mode={mode} surface="upload-manager" {...demo.itemProps(f)}
                {...(f.uid === hoverTargetId ? { 'data-visual-hover-target': true } : {})} />
            ))}
          </SurfaceBody>
        )}
      </div>
      {demo.viewer}
    </>
  )
}
