// 2026-05-26 完整 AppShell product layout 範例
// Per user「預設應該是 app shells 的範例」directive — fork user 看 Storybook 直接看到
// 真實 product 起點(Sidebar + Header + Page),不是孤立 Button。

import type { Meta, StoryObj } from '@storybook/react-vite'
import App from './App'

const meta: Meta<typeof App> = {
  title: 'Apps/template/AppShell Dashboard',
  component: App,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '產品的起點:頂部那一列只放這一頁的標題與動作時,用這一種。' +
          '換成自己的產品,照 `App.tsx` 開頭列的步驟改導覽項目、品牌、標頭動作、主內容與版面寬度;元件一律從 `@qijenchen/design-system` 匯入,不改套件裡的檔案。' +
          '要再開一個 app,執行 `npm run create-app <kebab-case-name>`。',
      },
    },
  },
}

export default meta
type Story = StoryObj<typeof App>

export const Default: Story = {
  name: '待出貨訂單:側欄在左',
}
