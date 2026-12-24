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
          '產品的起點:側欄在左,主內容在右,標頭的標題就是側欄選中的那一項。' +
          '換成自己的產品時改 `App.tsx` 三處:導覽項目 `NAV`、標頭右側的動作(`PageHeader` 的 `rightSlot`)、主內容的頁面;元件一律從 `@qijenchen/design-system` 匯入,不改套件裡的檔案。' +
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
