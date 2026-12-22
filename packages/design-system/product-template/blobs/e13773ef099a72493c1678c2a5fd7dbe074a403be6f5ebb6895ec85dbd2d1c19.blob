// @composition-fidelity-mode: pixel
// @story-baseline: @qijenchen/design-system/components/Button/button.stories.tsx#IconOnly
//
// Composition Fidelity 哨兵 replica(2026-06-11 deep-audit R2 #6,per composition-fidelity.md 層 3)
//
// 此 story 是 DS canonical `button.stories.tsx#IconOnly` 的「忠實複製 replica」— 層 3 identity diff
// 的明確 opt-in(檔頭第 1 行 mode 標記 = pixel;此註解刻意不重寫可被 regex 解析的標記字面,對齊 App.tsx 慣例)。
// CI(composition-fidelity.yml)對「DS 端原 story」
// vs「本 replica 在 consumer 環境 render」做 pixel + DOM dual-track diff:
//   - 抓 consumer 環境組裝 drift(CSS aggregator 漏載 / Tailwind utility 沒生成 / token 沒 resolve /
//     published package 與 DS HEAD render 偏移)— 這正是 2026-05-27「byte-identity 不夠,要 visual diff」初衷
//   - 跟產品 demo(App.tsx,內容刻意不同 = conformance-only)不同:replica 內容必須與 DS 原 story 逐字一致
//
// 維護規則:DS `button.stories.tsx#IconOnly` 改動時本檔必同步(CI 紅 = 提醒同步,非誤報)。
// 禁改成「自己的內容」— 內容一旦刻意不同,請移除 @composition-fidelity-mode 退回 conformance-only。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Plus, Trash2, Search, Settings, Download, Maximize2 } from 'lucide-react'
import { Button } from '@qijenchen/design-system'

const meta: Meta<typeof Button> = {
  title: 'Apps/template/Composition Fidelity Replica',
  component: Button,
}
export default meta
type Story = StoryObj<typeof Button>

// render tree 逐字複製 DS button.stories.tsx#IconOnly(只換 import 來源為 published package)。
// 2026-10-14 同步 903ef551(範例層漂移掃除最後一輪)改過的版面:外層與列間距改 layout-space token、每組改用 ExampleGroup。
// ExampleGroup 是 DS 內部的 stories-helper(`stories-helpers/examples/example-captions.tsx`),不在發布套件裡 ——
// 這裡寫成它渲染出的同一個 div(同一串 class;2026-12-22 起是 `document-figure`,住發布套件的 styles/document.css),DOM 與像素才逐一相同。
// 原 story 的 DemoMenu / DemoToggle / ConfirmDelete 只加按下之後的行為、不多包一層元素,所以這裡直接寫按鈕本身。
export const IconOnlyReplica: Story = {
  name: 'Button 純圖示 — DS canonical 忠實複製',
  tags: ['test-only'],
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-loose)]">
      <div className="document-figure">
        <p className="text-caption text-fg-muted">小尺寸 · 各強調等級</p>
        <div className="flex flex-wrap items-center gap-[var(--layout-space-loose)]">
          <Button size="sm" iconOnly variant="primary"   startIcon={Plus}     aria-label="新增" />
          <Button size="sm" iconOnly variant="secondary" startIcon={Download}  aria-label="下載" />
          <Button size="sm" iconOnly variant="tertiary"  startIcon={Search}    aria-label="搜尋" />
          <Button size="sm" iconOnly variant="text"      startIcon={Settings}  aria-label="設定" />
          <Button size="sm" iconOnly variant="text" pressed startIcon={Maximize2} aria-label="全螢幕（開啟中）" />
        </div>
      </div>
      <div className="document-figure">
        <p className="text-caption text-fg-muted">小尺寸 · 危險動作</p>
        <div className="flex flex-wrap items-center gap-[var(--layout-space-loose)]">
          <Button size="sm" iconOnly variant="primary"    danger startIcon={Trash2} aria-label="永久刪除" />
          <Button size="sm" iconOnly variant="secondary" danger startIcon={Trash2} aria-label="刪除（有確認）" />
          <Button size="sm" iconOnly variant="text"      danger startIcon={Trash2} aria-label="刪除" />
        </div>
      </div>
      <div className="document-figure">
        <p className="text-caption text-fg-muted">文字按鈕 · 由小到大四種尺寸</p>
        <div className="flex flex-wrap items-center gap-[var(--layout-space-loose)]">
          <Button size="xs" iconOnly variant="text" startIcon={Settings} aria-label="設定 xs" />
          <Button size="sm" iconOnly variant="text" startIcon={Settings} aria-label="設定 sm" />
          <Button size="md" iconOnly variant="text" startIcon={Settings} aria-label="設定 md" />
          <Button size="lg" iconOnly variant="text" startIcon={Settings} aria-label="設定 lg" />
        </div>
      </div>
    </div>
  ),
}
