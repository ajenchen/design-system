import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { LinkInput } from './link-input'
import { Input } from '@/design-system/components/Input/input'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/LinkInput/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

// 規格頁 / 原則頁 / 展示頁的樣本也要能操作(F-S2「畫面上看得到的按鈕都要能動」):受控元件自帶一份 state,改值會真的改
function LiveLinkInput({ value: initial, ...rest }: React.ComponentProps<typeof LinkInput>) {
  const [value, setValue] = React.useState(initial)
  return <LinkInput {...rest} value={value} onChange={setValue} />
}

const TutorialRule = createTutorialRule({ examples: true, examplesClassName: 'max-w-md' })

// ── 定位與分界 ─────────────────────────────────────────────────────────────

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => {
    const [website, setWebsite] = React.useState('https://github.com')
    const [slug, setSlug] = React.useState('my-design-system')
    return (
      <TutorialPage>
        <UsageSection kind="when">
          <TutorialList>
            <li>填好後還要直接開啟個人網站或專案文件，用 LinkInput。試著<StoryLink kind="Design System/Components/LinkInput/展示" name="填寫網址">從空白開始填寫</StoryLink>。</li>
            <li>網址很長時，可以<StoryLink kind="Design System/Components/LinkInput/展示" name="自訂顯示文字">用文件名稱顯示連結</StoryLink>。</li>
          </TutorialList>
          <TutorialRule title="個人網站" note="點網址在新分頁開啟網站。要換網址，按右側鉛筆。">
            <LinkInput value={website} onChange={setWebsite} aria-label="Website" />
          </TutorialRule>
        </UsageSection>

        <UsageSection kind="whenNot">
          <TutorialRule title="只填專案代號" note="點進第二欄再離開。代號缺少網域，會被判定為無效網址。">
            <ExampleGroup>
              <ExampleCaption>✅ 用 Input 輸入代號</ExampleCaption>
              <Input value={slug} onChange={(e) => setSlug(e.target.value)} aria-label="專案 slug" />
            </ExampleGroup>
            <ExampleGroup>
              <ExampleCaption warn>❌ 用 LinkInput 檢查代號</ExampleCaption>
              <LiveLinkInput value="my-design-system" aria-label="專案 slug（LinkInput 誤用）" />
            </ExampleGroup>
          </TutorialRule>
        </UsageSection>

        <UsageSection kind="siblings">
          <TutorialList>
            <li>輸入信箱、站內路徑與一般文字用 Input。</li>
            <li>需要檢查網址格式時，用 LinkInput。<StoryLink kind="Design System/Components/LinkInput/展示" name="錯誤說明">格式錯誤</StoryLink>在離開欄位時提醒，<StoryLink kind="Design System/Components/LinkInput/展示" name="儲存時查出的錯">網址是否重複</StoryLink>則可在儲存時檢查。</li>
          </TutorialList>
        </UsageSection>
      </TutorialPage>
    )
  },
}

// ── 兩種顯示狀態 ───────────────────────────────────────────────────────────

export const DisplayStateRule: Story = {
  name: '兩種狀態:連結顯示 / 輸入框編輯',
  render: () => (
    <TutorialPage>
      <TutorialRule title="已填好網址" note="點右側鉛筆以外的區域會開啟連結。按鉛筆才會切換成輸入框。">
        <LiveLinkInput value="https://react.dev/reference" aria-label="參考連結" />
      </TutorialRule>

      <TutorialRule title="還沒填好網址" note="空白或格式錯誤時保留輸入框。輸入 react.dev 再離開欄位，看看它如何變成連結。">
        <LiveLinkInput value="" aria-label="Website" />
      </TutorialRule>
    </TutorialPage>
  ),
}

// ── 驗證 ────────────────────────────────────────────────────────────────

export const ValidationRule: Story = {
  name: '驗證時機:失焦,不即時',
  render: () => {
    const [url, setUrl] = React.useState('')
    return (
      <TutorialPage>
        <TutorialRule title="離開欄位或按 Enter 才檢查" note="輸入 ops@github.com 後按 Tab，欄位下方會出現說明。改輸入 github.com 再按 Enter，連結會自動補上 https://。">
          <LinkInput value={url} onChange={setUrl} placeholder="輸入網址" aria-label="Website" />
          <ExampleCaption>要取消變更，按鉛筆後修改網址，再按 Escape 回復原值。</ExampleCaption>
        </TutorialRule>
      </TutorialPage>
    )
  },
}

// ── 空值 ──────────────────────────────────────────────────────────────

export const EmptyRule: Story = {
  name: '空值呈現',
  render: () => (
    <TutorialPage>
      <TutorialRule title="選填網站" note={<>空白時可直接輸入。允許留空的欄位可以加上<StoryLink kind="Design System/Components/LinkInput/展示" name="可清除">清除按鈕</StoryLink>。</>}>
        <LiveLinkInput value="" placeholder="https://" aria-label="Website" />
      </TutorialRule>

      <TutorialRule title="查看未填的網站" note="唯讀時顯示「-」，沒有可開啟的連結。">
        <LinkInput mode="readonly" value={null} />
      </TutorialRule>
    </TutorialPage>
  ),
}
