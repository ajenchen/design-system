// AppShell 第二種版面(primary-header)的完整 product layout 範例 —— 與 App.stories.tsx(primary-sidebar)並列,
// fork user 在 Storybook 兩種起點都看得到(DS 自己的 app-shell.stories.tsx 不進產品的 Storybook:scenario-definition.md apps-only glob)。

import type { Meta, StoryObj } from '@storybook/react-vite'
import PrimaryHeaderApp from './PrimaryHeaderApp'

const meta: Meta<typeof PrimaryHeaderApp> = {
  title: 'Apps/template/AppShell Primary header',
  component: PrimaryHeaderApp,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'AppShell 的第二種版面 `primary-header`:全站列橫跨頂部(左邊品牌、右邊帳號選單、最左是側欄開關),側欄與主內容在它下方,' +
          '主內容欄仍有自己的頁首(DS `app-shell.spec.md`「primary-header = primary-sidebar + 一條 global header」)。' +
          '品牌與帳號入口各只出現一次:側欄不放頂排與底排;視窗窄到側欄放不下、叫出側欄浮層時,浮層頂排補上品牌與帳號(同檔「浮層精修」)。\n\n' +
          '導覽、主內容與 `App.tsx`(primary-sidebar)同一份起點,兩檔只差外框;產品只留一種 —— 用這一種就把 `main.tsx` 改 import `./PrimaryHeaderApp`,' +
          '刪掉 `App.tsx` 與 `App.stories.tsx`。\n\n' +
          'SSOT 鐵律:只 import `@qijenchen/design-system` exports,**禁修改 DS source**。',
      },
    },
  },
}

export default meta
type Story = StoryObj<typeof PrimaryHeaderApp>

export const Default: Story = {
  name: 'Dashboard 預設',
}
