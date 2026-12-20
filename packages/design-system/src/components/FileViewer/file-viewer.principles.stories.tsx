import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Trash2, FolderOpen, Info, Keyboard } from 'lucide-react'
import { FileViewer, type FileInfo } from './file-viewer'
import {
  Dialog,
  DialogClose,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter,
} from '@/design-system/components/Dialog/dialog'
import { Button } from '@/design-system/components/Button/button'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/FileViewer/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

const TutorialRule = createTutorialRule({ examples: true, layout: 'wrap' })

const photos: FileInfo[] = [
  { id: '1', url: 'https://picsum.photos/seed/demo-1100/1920/1200', name: '秋季封面.jpg', mimeType: 'image/jpeg', size: 812_000, description: '保留林間的步道，讓視線延伸到遠處。' },
  { id: '2', url: 'https://picsum.photos/seed/demo-1764/1920/1200', name: '冬季封面.jpg', mimeType: 'image/jpeg', size: 742_000, description: '以雪景與極光作為冬季專刊封面。' },
  { id: '3', url: 'https://picsum.photos/seed/demo-1262/1920/1200', name: '夏季封面.jpg', mimeType: 'image/jpeg', size: 684_000, description: '椰林的留白處可排入標題。' },
]
const cover = photos.slice(0, 1)

// ── UsageGuidance — 何時用 / 何時不用 / vs 近親元件 ──

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => {
    const [fvOpen, setFvOpen] = React.useState(false)
    return (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialRule
          title="需要放大、比對多張附件時，用 FileViewer"
          note="打開旅行專刊的封面候選圖，逐張查看構圖，再放大核對細節。"
        >
          <Button variant="tertiary" startIcon={FolderOpen} onClick={() => setFvOpen(true)}>
            比對專刊封面
          </Button>
          <FileViewer
            files={photos}
            readOnly
            open={fvOpen}
            onOpenChange={setFvOpen}
            showFilmstrip
          />
        </TutorialRule>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialRule
          title="需要確認或填寫表單時，用 Dialog"
          note="刪除專案前，讓使用者先讀完影響範圍，再決定是否繼續。"
        >
          <Dialog>
            <DialogTrigger asChild>
              {/* 點下去還會再跳一層確認 → secondary + danger(button.spec.md 強調等級表:「有警示意圖，但點下去**還可以反悔**——後面還有一層確認」) */}
              <Button variant="secondary" danger startIcon={Trash2}>
                永久刪除專案
              </Button>
            </DialogTrigger>
            <DialogContent height="hug" width="sm">
              <DialogHeader>
                <DialogTitle>確定要永久刪除此專案?</DialogTitle>
              </DialogHeader>
              <DialogBody>
                <p className="text-body">此動作無法復原,所有任務、評論、附件都將一併刪除。</p>
              </DialogBody>
              <DialogFooter>
                {/* 兩顆都真的關掉對話框(之前點了沒反應) */}
                <DialogClose asChild>
                  <Button variant="tertiary">取消</Button>
                </DialogClose>
                <DialogClose asChild>
                  <Button variant="primary" danger>
                    永久刪除
                  </Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </TutorialRule>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialList>
          <li>只要在頁面上固定配圖比例，用 AspectRatio。</li>
          <li>列出檔名和大小，用 FileItem。想從指定附件開始預覽，見<StoryLink kind="Design System/Components/FileViewer/展示" name="從清單開啟指定配圖">從清單開啟指定配圖</StoryLink>。</li>
          <li>裁切或標註會改變原圖，請另開編輯器。檢視器只能修改檔案說明。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
    )
  },
}

export const InfoPanelDefaultRule: Story = {
  name: '檔案資訊面板預設關閉',
  render: () => {
    const [open, setOpen] = React.useState(false)
    return (
      <TutorialPage>
        <TutorialRule
          title="先讓圖片占滿檢視區"
          note="第一次開啟時收起資訊面板。要讀取說明或查看檔案大小，再按 I 或點工具列的資訊按鈕。"
        >
          <Button variant="tertiary" startIcon={FolderOpen} onClick={() => setOpen(true)}>
            查看封面資料
          </Button>
          <FileViewer
            files={photos}
            open={open}
            onOpenChange={setOpen}
            readOnly
            showFilmstrip
          />
        </TutorialRule>
      </TutorialPage>
    )
  },
}

export const CloseButtonPositionRule: Story = {
  name: '工具列按鈕順序（關閉永遠最右）',
  render: () => {
    const [open, setOpen] = React.useState(false)
    return (
      <TutorialPage>
        <TutorialRule
          title="讓使用者在固定位置離開"
          note="從左到右依序是縮放、資訊、下載與關閉。即使檔案不支援縮放或未提供下載，關閉仍在工具列最右側。"
        >
          <Button variant="tertiary" startIcon={FolderOpen} onClick={() => setOpen(true)}>
            預覽不提供下載按鈕的封面
          </Button>
          <FileViewer
            files={cover}
            allowDownload={false}
            open={open}
            onOpenChange={setOpen}
            readOnly
          />
        </TutorialRule>
      </TutorialPage>
    )
  },
}

export const FilmstripRule: Story = {
  name: '何時顯示縮圖列',
  render: () => {
    const [focusOpen, setFocusOpen] = React.useState(false)
    const [browseOpen, setBrowseOpen] = React.useState(false)
    return (
      <TutorialPage>
        <TutorialRule
          title="看單張圖片的細節時，保留完整高度"
          note="只有一個檔案時，檢視器會自動隱藏縮圖列。"
        >
          <Button variant="tertiary" startIcon={FolderOpen} onClick={() => setFocusOpen(true)}>
            檢視秋季封面
          </Button>
          <FileViewer
            files={cover}
            open={focusOpen}
            onOpenChange={setFocusOpen}
            readOnly
          />
        </TutorialRule>

        <TutorialRule
          title="需要看總覽或跳著比對時，顯示縮圖列"
          note={<>傳入多個檔案並開啟 <code>showFilmstrip</code>，就能從第一張直接跳到第三張。關閉縮圖列時仍能用方向鍵逐張瀏覽。</>}
        >
          <Button variant="tertiary" startIcon={FolderOpen} onClick={() => setBrowseOpen(true)}>
            比對三季封面
          </Button>
          <FileViewer
            files={photos}
            readOnly
            open={browseOpen}
            onOpenChange={setBrowseOpen}
            showFilmstrip
          />
        </TutorialRule>
      </TutorialPage>
    )
  },
}

export const ReadOnlyRule: Story = {
  name: '誰可以編輯檔案說明',
  render: () => {
    const [editOpen, setEditOpen] = React.useState(false)
    const [roOpen, setRoOpen] = React.useState(false)
    const [editState, setEditState] = React.useState(cover)
    return (
      <TutorialPage>
        <TutorialRule
          title="編輯者可以更新說明"
          note={<>按 I 後修改說明，再移開焦點。內容有變動時，<code>onDescriptionChange</code> 會回傳檔案識別碼與新文字。這個範例只更新頁面資料。</>}
        >
          <Button variant="tertiary" startIcon={FolderOpen} onClick={() => setEditOpen(true)}>
            以編輯者身分開啟
          </Button>
          <FileViewer
            files={editState}
            open={editOpen}
            onOpenChange={setEditOpen}
            onDescriptionChange={(id, desc) =>
              setEditState((prev) =>
                prev.map((f) => (f.id === id ? { ...f, description: desc } : f)),
              )
            }
          />
        </TutorialRule>

        <TutorialRule
          title="讀者可以選取、複製說明"
          note={<>改用 <code>readOnly</code>，再試著選取同一份文字。欄位仍能聚焦，方便讀者複製引用。</>}
        >
          <Button variant="tertiary" startIcon={FolderOpen} onClick={() => setRoOpen(true)}>
            以讀者身分開啟
          </Button>
          <FileViewer files={editState} open={roOpen} onOpenChange={setRoOpen} readOnly />
        </TutorialRule>
      </TutorialPage>
    )
  },
}

export const NoNestedOverlayRule: Story = {
  name: '資訊面板與換檔不另開浮層',
  render: () => {
    const [open, setOpen] = React.useState(false)
    return (
      <TutorialPage>
        <TutorialRule
          title="換檔時，讓資訊面板跟著切換"
          note="按 I 打開資訊面板，再選另一張縮圖。檔名與說明會一起更新，不必另外開啟一層視窗。按 Esc 即可離開檢視器。"
        >
          <Button variant="tertiary" startIcon={Info} onClick={() => setOpen(true)}>
            核對各期封面說明
          </Button>
          <FileViewer files={photos} open={open} onOpenChange={setOpen} readOnly showFilmstrip />
        </TutorialRule>
      </TutorialPage>
    )
  },
}

export const DarkModeLockedRule: Story = {
  name: '檢視器框架鎖暗色（不隨頁面主題）',
  render: () => {
    const [open, setOpen] = React.useState(false)
    return (
      <TutorialPage>
        <TutorialRule
          title="在淺色頁面上也能看清圖片邊界"
          note="把頁面切成淺色後開啟封面。工具列和圖片周圍仍維持深色，白色邊緣不會和背景融在一起。"
        >
          <Button variant="tertiary" startIcon={FolderOpen} onClick={() => setOpen(true)}>
            查看封面邊緣
          </Button>
          <FileViewer files={cover} open={open} onOpenChange={setOpen} readOnly />
        </TutorialRule>
      </TutorialPage>
    )
  },
}

export const KeyboardShortcutRule: Story = {
  name: '快捷鍵與畫面按鈕',
  render: () => {
    const [open, setOpen] = React.useState(false)
    return (
      <TutorialPage>
        <TutorialRule
          title="保留按鈕，讓觸控使用者也能換檔和縮放"
          note={<>先按左右鍵換檔，再點縮圖回到第一張。按 I 和點資訊按鈕也會得到相同結果。完整對照見<StoryLink kind="Design System/Components/FileViewer/設計規格" name="狀態行為">狀態行為</StoryLink>。</>}
        >
          <Button variant="tertiary" startIcon={Keyboard} onClick={() => setOpen(true)}>
            試用鍵盤與按鈕
          </Button>
          <FileViewer
            files={photos}
            open={open}
            onOpenChange={setOpen}
            readOnly
            showFilmstrip
          />
        </TutorialRule>
      </TutorialPage>
    )
  },
}
