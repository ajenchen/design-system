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
            <LinkInput value={website} onChange={setWebsite} aria-label="網站網址" />
          </TutorialRule>
        </UsageSection>

        <UsageSection kind="whenNot">
          <TutorialRule title="只填專案代號" note="點進第二欄再離開。代號缺少網域，會被判定為無效網址。">
            <ExampleGroup>
              <ExampleCaption>✅ 用 Input 輸入代號</ExampleCaption>
              <Input value={slug} onChange={(e) => setSlug(e.target.value)} aria-label="專案代號" />
            </ExampleGroup>
            <ExampleGroup>
              <ExampleCaption warn>❌ 用 LinkInput 檢查代號</ExampleCaption>
              <LiveLinkInput value="my-design-system" aria-label="用網址欄填專案代號" />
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
  name: '何時顯示可開啟的連結',
  render: () => (
    <TutorialPage>
      <TutorialRule title="已填好網址" note="點右側鉛筆以外的區域會開啟連結。按鉛筆才會切換成輸入框。">
        <LiveLinkInput value="https://react.dev/reference" aria-label="參考連結" />
      </TutorialRule>

      <TutorialRule title="匯入的內容缺少網域" note="即使有字，只要格式不符就會保留輸入框。把路徑補成 react.dev/reference，再按 Tab。">
        <LiveLinkInput value="/reference" aria-label="匯入的參考連結" />
      </TutorialRule>
    </TutorialPage>
  ),
}

// ── 驗證 ────────────────────────────────────────────────────────────────

export const ValidationRule: Story = {
  name: '開始輸入和離開欄位時的驗證',
  render: () => {
    const [url, setUrl] = React.useState('')
    return (
      <TutorialPage>
        <TutorialRule title="離開欄位或按 Enter 才檢查" note="輸入 ops@github.com 後按 Tab，欄位下方會出現說明。改輸入 github.com 再按 Enter，連結會自動補上 https://。">
          <LinkInput value={url} onChange={setUrl} placeholder="輸入網址" aria-label="網站網址" />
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
      <TutorialRule title="選填網站" note={<>允許留空時，可讓使用者<StoryLink kind="Design System/Components/LinkInput/展示" name="填寫網址">直接填寫</StoryLink>或<StoryLink kind="Design System/Components/LinkInput/展示" name="可清除">清除原值</StoryLink>。</>} />

      <TutorialRule title="查看未填的網站" note="唯讀時顯示「-」，沒有可開啟的連結。">
        <LinkInput mode="readonly" value={null} />
      </TutorialRule>
    </TutorialPage>
  ),
}
