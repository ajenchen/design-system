import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FolderOpen } from 'lucide-react'
import { FileViewer, type FileInfo } from './file-viewer'
import { Button } from '@/design-system/components/Button/button'
import { createTutorialRule, DocText, StoryLink, TutorialList, TutorialPage, UsageSection } from '@/design-system/stories-helpers/examples/tutorial-page'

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
        <TutorialList>
          <li><StoryLink kind="Design System/Components/FileViewer/展示" name="放大單張封面">放大細節</StoryLink>時，深色背景讓淺色圖片的邊緣清楚可見。</li>
          <li>先收起資訊面板，把空間留給圖片。要<StoryLink kind="Design System/Components/FileViewer/展示" name="核對工單附件與回報人">核對回報人</StoryLink>時，按 I 或點資訊按鈕。</li>
          <li>從<StoryLink kind="Design System/Components/FileViewer/展示" name="從清單開啟指定配圖">配圖清單</StoryLink>開啟第二張，按 I 顯示資訊，再點另一張縮圖。檔名和大小會在原面板更新。按 Esc 回到清單。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <DocText>裁切或標註會改變原圖，請另開編輯器。檢視器只能修改檔案說明。</DocText>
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

export const FilmstripRule: Story = {
  name: '何時顯示縮圖列',
  render: () => {
    const [focusOpen, setFocusOpen] = React.useState(false)
    const [browseOpen, setBrowseOpen] = React.useState(false)
    return (
      <TutorialPage>
        <TutorialRule
          title="看單張圖片的細節時，保留完整高度"
          note="只有一個檔案就會隱藏縮圖列。即使未提供下載，關閉按鈕仍在工具列最右側。"
        >
          <Button variant="tertiary" startIcon={FolderOpen} onClick={() => setFocusOpen(true)}>
            檢視秋季封面
          </Button>
          <FileViewer
            files={cover}
            allowDownload={false}
            open={focusOpen}
            onOpenChange={setFocusOpen}
            readOnly
          />
        </TutorialRule>

        <TutorialRule
          title="需要看總覽或跳著比對時，顯示縮圖列"
          note={<>點縮圖可以從第一張跳到第三張。關閉縮圖列時仍能按方向鍵逐張瀏覽，其他<StoryLink kind="Design System/Components/FileViewer/設計規格" name="狀態行為">快捷鍵與按鈕</StoryLink>可在規格中對照。</>}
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
