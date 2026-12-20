import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FolderOpen } from 'lucide-react'
import { FileViewer, type FileInfo } from './file-viewer'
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
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <p>需要看清檔案內容時，用 FileViewer <StoryLink kind="Design System/Components/FileViewer/展示" name="放大單張封面">放大細節</StoryLink>或<StoryLink kind="Design System/Components/FileViewer/展示" name="從清單開啟指定配圖">比對多張圖片</StoryLink>。</p>
      </UsageSection>
      <UsageSection kind="whenNot">
        <p>裁切或標註會改變原圖，請另開編輯器。檢視器只能修改檔案說明。</p>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>只需查看檔名和大小時，用 FileItem。</li>
          <li>需要填寫表單或<StoryLink kind="Design System/Components/Dialog/展示" name="危險操作">確認刪除</StoryLink>時，用 Dialog。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const InfoPanelDefaultRule: Story = {
  name: '檔案資訊面板預設關閉',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="先讓圖片占滿檢視區"
        note={<>第一次開啟時先收起資訊面板，把空間留給圖片。需要<StoryLink kind="Design System/Components/FileViewer/展示" name="核對工單附件與回報人">核對回報人</StoryLink>時，再按 I 或點資訊按鈕。</>}
      />
    </TutorialPage>
  ),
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
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="切換檔案時，沿用同一個資訊面板"
        note={<>在<StoryLink kind="Design System/Components/FileViewer/展示" name="從清單開啟指定配圖">配圖清單</StoryLink>打開第二張，按 I 再換一張縮圖。檔名和說明一起更新，按一次 Esc 就能回到清單。</>}
      />
    </TutorialPage>
  ),
}

export const DarkModeLockedRule: Story = {
  name: '檢視器框架鎖暗色（不隨頁面主題）',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="讓淺色圖片的邊緣清楚可見"
        note={<>把頁面切成淺色，再<StoryLink kind="Design System/Components/FileViewer/展示" name="放大單張封面">開啟封面</StoryLink>。工具列和圖片周圍仍維持深色，白色邊緣不會和背景融在一起。</>}
      />
    </TutorialPage>
  ),
}

export const KeyboardShortcutRule: Story = {
  name: '快捷鍵與畫面按鈕',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="常用操作都要能點按"
        note={<>觸控裝置可能沒有鍵盤。試著在<StoryLink kind="Design System/Components/FileViewer/展示" name="從清單開啟指定配圖">配圖清單</StoryLink>按左右鍵換檔，再點縮圖回到第一張。其他快捷鍵和按鈕見<StoryLink kind="Design System/Components/FileViewer/設計規格" name="狀態行為">狀態行為</StoryLink>。</>}
      />
    </TutorialPage>
  ),
}
