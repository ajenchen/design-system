// @overlay-open-skip: 2026-12-11 BL-026 —— 本檔為設計原則頁,每則規則並排一顆關著的觸發鈕(按了才開);對話框是模態浮層,讀者看的 story 一律按了才開、
// 開著的畫面集中在 test-only「開啟狀態」(story-rules.md「預設開啟的模態浮層 story」),同一頁多個對話框預設打開會互相遮住(同 popover / sheet 設計原則頁)。
// 這裡的對話框與展示頁同一套 DialogHeader / DialogBody / DialogFooter 組合:開著的 sm 確認框由 dialog.stories.tsx 的 test-only「開啟狀態」拍,長內容 / 清單主體由同檔「長內容:開啟狀態」「主體放清單:開啟狀態」拍。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Trash2 } from 'lucide-react'
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter,
  DialogClose,
} from './dialog'
import { Button } from '@/design-system/components/Button/button'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Dialog/設計原則',
  parameters: { layout: 'padded' },
  // 範例裡的按鈕都要能動(登記簿 A16):取消包 DialogClose、主要動作完成後跳 Toast 再關閉(同展示層寫法)。
  // Toaster 是 app 層 Provider,放在 story 外層、不當教學頁裡的一塊(同 toast.principles.stories.tsx)
  decorators: [(Story) => (<><Story /><Toaster /></>)],
}
export default meta
type Story = StoryObj


// 範例多半是一顆打開對話框的按鈕:範例維持自然寬度(naturalWidth),不再逐顆寫 self-start(T15)
const TutorialRule = createTutorialRule({ examples: true, naturalWidth: true, examplesClassName: 'max-w-md' })

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <p>必須先完成或取消眼前的事，才能回到原頁時，用 Dialog。</p>
        <TutorialList>
          <li><StoryLink kind="Design System/Components/Dialog/展示" name="表單">建立專案</StoryLink>時，把要一起送出的欄位放在同一個對話框。</li>
          <li><StoryLink kind="Design System/Components/Dialog/展示" name="危險操作">刪除專案</StoryLink>前，寫清楚要刪哪個專案、能否復原。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialList>
          <li>儲存成功用 Toast。方案即將到期、需要留在頁面上的提醒用 Alert。</li>
          <li>超過三步或需要接近全螢幕的流程，改用獨立頁面或 Sheet。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="siblings">
        <p>要對照原清單時，用 <StoryLink kind="Design System/Components/Sheet/展示" name="編輯成員詳情（右側滑入）">Sheet 從側邊編輯成員</StoryLink>。只需在按鈕旁調整幾項設定時，用 Popover。</p>
      </UsageSection>
    </TutorialPage>
  ),
}

export const HeightBehaviorRule: Story = {
  name: '高度行為選擇',
  render: () => (
    <TutorialPage>
      <p>先想想打開後內容還會不會變高。</p>
      <TutorialRule
        title="資料會陸續載入或展開，保留預設高度"
        note={<>用預設的 <code>fill</code> 固定外框。捲動<StoryLink kind="Design System/Components/Dialog/展示" name="長內容">成員列表</StoryLink>時，標題和頁尾留在原位。</>}
      />
      <TutorialRule
        title="內容固定，讓外框貼合內容"
        note={<>確認框、短表單或<StoryLink kind="Design System/Components/Dialog/展示" name="主體放清單">項目固定的清單</StoryLink>用 <code>hug</code>。超過視窗可用高度時，仍能捲動中間的內容。</>}
      />
    </TutorialPage>
  ),
}

export const FooterActionRule: Story = {
  name: '頁尾按鈕配對',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="把主要動作放在最右邊"
        note="「儲存」用主要按鈕，左側放較不醒目的「取消」。"
      >
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="tertiary">儲存變更</Button>
          </DialogTrigger>
          <DialogContent height="hug" width="sm">
            <DialogHeader>
              <DialogTitle>儲存變更</DialogTitle>
            </DialogHeader>
            <DialogBody>
              <p className="text-body">變更將儲存到雲端，其他協作者將看到更新。</p>
            </DialogBody>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="tertiary">取消</Button>
              </DialogClose>
              <DialogClose asChild>
                <Button variant="primary" onClick={() => toast({ variant: 'success', title: '變更已儲存' })}>儲存</Button>
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </TutorialRule>

      <TutorialRule
        title="不可復原時，寫明會發生什麼"
        note="列出會一起刪除的內容。用紅色的「永久刪除」清楚標示後果，保留「取消」讓人反悔。"
      >
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="secondary" danger startIcon={Trash2}>刪除任務</Button>
          </DialogTrigger>
          <DialogContent height="hug" width="sm">
            <DialogHeader>
              <DialogTitle>是否刪除任務</DialogTitle>
            </DialogHeader>
            <DialogBody>
              <p className="text-body">「首頁改版驗收」與它的留言都會一併刪除,此動作無法復原。</p>
            </DialogBody>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="tertiary">取消</Button>
              </DialogClose>
              <DialogClose asChild>
                <Button variant="primary" danger startIcon={Trash2} onClick={() => toast({ variant: 'success', title: '任務已刪除' })}>永久刪除</Button>
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </TutorialRule>
    </TutorialPage>
  ),
}
