// @story-baseline: packages/design-system/src/components/DataTable/data-table.anatomy.stories.tsx#ColumnTypes
import type { Meta, StoryObj } from '@storybook/react-vite'
import { createDataTableColumnHelper } from '@/design-system/components/DataTable/data-table'
import React from 'react'
import { ScrollArea, ScrollBar } from './scroll-area'
import {
  SidebarProvider,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
} from '@/design-system/components/Sidebar/sidebar'
import { DataTable } from '@/design-system/components/DataTable/data-table'
import type { SelectOption } from '@/design-system/components/Select/select'
import '@/design-system/components/DataTable/column-types' // ColumnMeta declaration merging
import { STRIPE_PRODUCTS, PRODUCT_COLUMNS } from '@/design-system/stories-helpers/data/stripe-products'

const meta: Meta = {
  title: 'Design System/Components/ScrollArea/展示',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: { description: { component: '側欄、面板等區塊需獨立捲動時，用 ScrollArea 讓捲軸浮在內容上方，保留原有欄寬。整頁捲動交給瀏覽器。' } },
  },
}
export default meta
type Story = StoryObj

// ── Data ──────────────────────────────────────────────────────────────────────
// 稽核 L094 / M090:議題 / PR 改成一般產品的真實內容(原本全是這套 DS 自己的 bug);狀態欄改用 DataTable 的 select 欄 + Tag
//(column-types.ts `display: 'tag'`),不再手刻圓點 + inline 色;商品表用 stories-helpers 那一份。

// 議題追蹤工具式 issue list
const LINEAR_ISSUES: Array<{ id: string; title: string; status: string }> = [
  { id: 'ENG-1204', title: '結帳頁信用卡欄位在 Safari 自動填入失效', status: 'In Progress' },
  { id: 'ENG-1203', title: '匯出 CSV 時中文欄名變成亂碼', status: 'In Review' },
  { id: 'DES-872', title: '儀表板圖表載入超過 5 秒,沒有載入狀態', status: 'Todo' },
  { id: 'ENG-1199', title: '邀請成員的信件被 Gmail 歸到垃圾郵件', status: 'In Progress' },
  { id: 'ENG-1198', title: '發票 PDF 金額沒有千分位', status: 'Done' },
  { id: 'DES-870', title: '訂閱方案降級後仍看得到進階報表', status: 'Todo' },
  { id: 'ENG-1195', title: '搜尋結果翻到第 2 頁後排序被重設', status: 'Backlog' },
  { id: 'ENG-1192', title: '密碼重設連結 24 小時才過期(應為 1 小時)', status: 'In Progress' },
  { id: 'DES-865', title: '切換工作區後通知鈴鐺的未讀數沒有更新', status: 'In Review' },
  { id: 'ENG-1188', title: 'SSO 登入後回到首頁,不是原本要開的頁面', status: 'Done' },
  { id: 'ENG-1185', title: '附件超過 25 MB 時沒有任何錯誤提示', status: 'Todo' },
  { id: 'ENG-1183', title: '時區設為 UTC+0 時排程日期少一天', status: 'In Progress' },
]

// 狀態顯示中文(2026-11-18 前直接顯示英文 value —— 稽核 A113;同 inline-edit.stories.tsx STATUS_OPTIONS 的叫法)。value 是資料裡的鍵,不上畫面
const ISSUE_STATUS_OPTIONS: SelectOption[] = [
  { value: 'Backlog', label: '待規劃', tagVariant: 'neutral' },
  { value: 'Todo', label: '待處理', tagVariant: 'neutral' },
  { value: 'In Progress', label: '進行中', tagVariant: 'blue' },
  { value: 'In Review', label: '審查中', tagVariant: 'yellow' },
  { value: 'Done', label: '已完成', tagVariant: 'green' },
]

type Issue = (typeof LINEAR_ISSUES)[number]
const issueCol = createDataTableColumnHelper<Issue>()

const ISSUE_COLUMNS = [
  issueCol.accessor('id', { header: '議題', meta: { type: 'string', width: 100 } }),
  issueCol.accessor('title', { header: '標題', meta: { type: 'string', width: 330 } }),
  issueCol.accessor('status', { header: '狀態', meta: { type: 'select', options: ISSUE_STATUS_OPTIONS, display: 'tag', width: 130 } }),
]

// 文件工具式側欄導覽(頁名用中文:2026-11-21 前整份英文 —— PV2 交出的同族尾巴,SIB-PV;設計規格 / 設計原則頁同一組頁名)
const NOTION_NAV = [
  { section: '私人', items: ['新手入門', '每日日誌', '閱讀清單', '食譜', '週末小專案', '2026 日本旅行'] },
  { section: '團隊空間', items: ['工程知識庫', '設計系統規格', '會議記錄', 'Q2 產品路線圖', '事故檢討', '新人到職文件'] },
  { section: '共享', items: ['產品手冊', '品牌規範', '客戶訪談', '競品分析', '媒體資料包'] },
]

// ── Stories ───────────────────────────────────────────────────────────────────

export const SidebarNav: Story = {
  name: '側欄導覽',
  parameters: { docs: { description: { story: '按 Tab 移到「團隊空間」，再用方向鍵往下，側欄會捲到畫面外的頁面。按 Enter 才會切換頁面。' } } },
  render: function SidebarNavStory() {
    const [activeId, setActiveId] = React.useState('工程知識庫')
    return (
      <div className="w-[260px]">
        {/* 列是真的 Sidebar 列元件(SidebarGroup / SidebarMenu):群組間距、分隔線、列高都由元件擁有,不手抄列幾何。
            Sidebar 自己的 SidebarContent 內建的就是同一個 ScrollArea;這裡把同一組列放進獨立的 ScrollArea 示範捲動。
            SidebarProvider 只為了列元件需要的 context(作用中項目 / 列尺寸);它預設撐滿視窗高(min-h-svh,app 外殼用),這裡高度交給 ScrollArea */}
        <SidebarProvider activeId={activeId} onActiveChange={setActiveId} className="min-h-0">
          {/* 內容是一串自帶方向鍵的 SidebarMenu,捲動區本身不當 Tab 停靠點(scroll-area.spec.md「A11y 預設」,同 SidebarContent) */}
          <ScrollArea className="h-[400px] w-full border border-border rounded-md bg-canvas" viewportTabIndex={-1} data-scroll-ground="">
            {NOTION_NAV.map((group) => (
              <SidebarGroup key={group.section}>
                <SidebarGroupLabel>{group.section}</SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {group.items.map((item) => (
                      <SidebarMenuItem key={item}>
                        <SidebarMenuButton id={item}>{item}</SidebarMenuButton>
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            ))}
          </ScrollArea>
        </SidebarProvider>
      </div>
    )
  },
}

// 外層捲動的表格只給檢查量:產品裡的表格讓 DataTable 自己捲(scroll-area.spec.md「何時用」)
export const VerticalIssueList: Story = {
  tags: ['test-only'],
  name: '垂直捲動 — Linear 議題清單',
  render: () => (
    <div className="max-w-xl">
      {/* 議題清單直接用 DataTable(稽核 M090:原本每一列都是手刻 div + 手刻狀態圓點);捲動由外層 ScrollArea 擁有 */}
      <ScrollArea className="h-[320px] border border-border rounded-md" data-scroll-ground="">
        <DataTable columns={ISSUE_COLUMNS} data={LINEAR_ISSUES} getRowId={(issue) => issue.id} maxHeight="none" bordered={false} />
      </ScrollArea>
    </div>
  ),
}

export const HorizontalProductTable: Story = {
  tags: ['test-only'],
  name: '水平捲動 — Stripe 寬欄位商品表',
  render: () => (
    <div className="max-w-[640px]">
      <ScrollArea className="border border-border rounded-md" data-scroll-ground="">
        <div className="min-w-max">
          <DataTable columns={PRODUCT_COLUMNS} data={STRIPE_PRODUCTS} getRowId={(p) => p.sku} maxHeight="none" bordered={false} />
        </div>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
    </div>
  ),
}
