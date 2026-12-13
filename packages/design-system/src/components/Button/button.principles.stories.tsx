// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
import type * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  Plus, Trash2, Settings, RefreshCw,
  MoreVertical, Save, Maximize2, Share2,
  ChevronDown, Download, Bell,
} from 'lucide-react'
import { Button } from './button'
import { ButtonGroup } from './button-group'
import { Badge } from '@/design-system/components/Badge/badge'
import { Tag } from '@/design-system/components/Tag/tag'
import { Toaster } from '@/design-system/components/Toast/toast'
import { ExampleCaption } from '@/design-system/stories-helpers/examples/example-captions'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'
import { done, DemoToggle, DemoMenu, ConfirmAction, ConfirmDelete } from '@/design-system/stories-helpers/examples/demo-actions'

const meta: Meta = {
  title: 'Design System/Components/Button/設計原則',
  parameters: { layout: 'padded' },
  // Toaster 是 app 層 Provider(toast.spec.md:consumer 在 app root 放一次)—— 放在 story 外層
  decorators: [(Story) => (<><Story /><Toaster /></>)],
}
export default meta
type Story = StoryObj


// 並列的獨立範例之間 loose、說明貼著它說的範例 tight(CaptionedExamples);同一組動作的鈕用 ButtonGroup(鈕距由群組擁有); items-center 維持本頁原本的垂直置中(不同尺寸的鈕並排時對齊中線)
const TutorialRule = createTutorialRule({ examples: true, layout: 'wrap', examplesClassName: 'items-center' })

// 2026-10-28 BA-specimen:範例裡的按鈕接上按鈕本來的行為(stories-helpers/examples/demo-actions.tsx):結果本來就不在畫面上的
// 一次性動作(送出 / 儲存 / 匯出…)跳 Toast、開關切 pressed、帶下拉 / 溢出的打開選單、後面還有確認的危險動作先開確認框
// (button.spec.md「danger prop — 語意意圖」表)。結果應該出現在畫面上、這裡卻沒有那個畫面的(取消、開啟、前往、預覽、查看更多)
// 不接,不替它編一句「已…」(登記簿 A13;要不要有反應等 user 決定,見 demo-actions.tsx 檔頭)。
const NOTIFICATIONS = [
  { label: '張雅婷在「Q3 行銷預算」提到你', description: '10 分鐘前' },
  { label: '「官網改版」的截止日改為 11/15', description: '1 小時前' },
  { label: '李建宏把「首頁輪播圖更新」指派給你', description: '昨天' },
]
const SETTINGS_MENU = ['通知設定', '帳號設定']

/** secondary + danger「放棄變更」= 後面還有一層確認(button.spec.md「danger prop — 語意意圖」表);按鈕本身寫在原位(變體閘看得到配對) */
const DISCARD = { title: '是否放棄變更', body: '這份文件還有沒儲存的變更,放棄後無法復原。', confirmLabel: '放棄', doneTitle: '已放棄沒儲存的變更' }

/**
 * 「三種連結怎麼選」的對齊示範:審核意見的內文(最多兩行)+ 下方自己一行的「查看全部」。
 * 「查看全部」點了是展開整段意見 = 動作 → 原生 button;結果該出現在畫面上、這裡沒有那個畫面,不接(檔頭 demo-actions 慣例)。
 */
function CommentExcerpt({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex max-w-sm flex-col items-start gap-[var(--layout-space-tight)]">
      <p className="text-body line-clamp-2">差旅費比上季多了 18%,請補上出差行程與核銷單據;廠商報價只附了一家,依採購辦法需要三家比價,補齊後我再簽核。</p>
      {children}
    </div>
  )
}

// ── Stories ───────────────────────────────────────────────────────────────────

// ── WhenToUse — 何時使用 Button ──────────────────────

// ── UsageGuidance — 整合何時用 / 何時不用 / vs 近親(Polaris/Material/Ant 共識)
// 合併自舊 WhenToUse / WhenNotToUse(2026-04-26 v3 canonical)

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <p>觸發一個會改變狀態的動作:送出表單、儲存、發佈、確認對話框;流程裡的下一步 / 上一步;工具列裡的格式化或工具切換(小尺寸圖示鈕)。</p>
        {/* 稽核 M109:原本連到兩則 test-only 探針(story-rules.md「Technical probe visibility」:探針不當讀者的範例),改連讀者看得到的展示 */}
        <TutorialList>
          <li><StoryLink kind="Design System/Components/Button/展示" name="預設">預設</StoryLink> —— 申請表單底部的送出、儲存草稿、取消,一眼看出主次</li>
          <li><StoryLink kind="Design System/Components/Button/展示" name="純圖示">純圖示</StoryLink> —— 表格工具列的新增、下載、設定,空間不夠放字時用圖示 + 提示</li>
          <li><StoryLink kind="Design System/Components/Button/展示" name="載入中">載入中</StoryLink> —— 按下「匯出報表」後等檔案產生,按鈕留在原位顯示進度</li>
          <li><StoryLink kind="Design System/Components/Button/展示" name="停用">停用</StoryLink> —— 必填欄位還沒填完、或沒有權限時,動作暫時不能做</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialRule
          title="❌ 不用 Button 做標籤或指示器"
          note="Button 語義是「可點擊動作」。如果只是顯示狀態、不需使用者互動，狀態用 Tag、計數用 Badge。Jira 的「已解決」標籤、Stripe 的「active」指示不會設計成按鈕"
        >
          {/* 樣本 ↔ 它右邊的說明 = tight(說明在替樣本命名,layoutSpace.spec.md 規則 3);兩組並列由 Rule 的範例區給 loose */}
          <div className="flex items-center gap-[var(--layout-space-tight)]">
            <Button variant="primary" size="sm">Active</Button>
            <ExampleCaption warn>❌ 當標籤用 → 下方才對</ExampleCaption>
          </div>
          {/* 稽核 M028:✅ 改成 Tag —— 狀態 / 分類標記 = Tag、計數才用 Badge(登記簿 G01;rating.principles.stories.tsx 同一句) */}
          <div className="flex items-center gap-[var(--layout-space-tight)]">
            <Tag color="green">進行中</Tag>
            <ExampleCaption>✅ 狀態用 Tag;計數才用 Badge</ExampleCaption>
          </div>
        </TutorialRule>
        <TutorialList>
          <li>純粹跳到別頁(不改變任何狀態)→ 底層用連結 <code>&lt;a href&gt;</code>:螢幕報讀會念「連結」而不是「按鈕」;要連結的外觀就 <code>variant="link"</code> 加 <code>asChild</code> 包它(<StoryLink kind="Design System/Components/Button/設計原則" name="三種連結怎麼選">三種連結怎麼選</StoryLink>)</li>
          <li>段落裡可點的文字 → 句中連結 <code>variant="link" inline</code>,不把有高度與內距的按鈕塞進段落</li>
          <li>只是展示的頭像 / 圖示(不能點)→ 用 Avatar / 圖示本身,不包成按鈕</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialList>
          <li><strong>Tabs / SegmentedControl</strong> —— 同一層「多選一」切換(總覽 / 成員 / 設定、列表 / 看板):是選值,不是觸發動作,不用一排按鈕假裝</li>
          <li><strong>Tag / Badge</strong> —— 狀態或數量的指示(「已解決」「3 件待處理」):不可點、不觸發動作</li>
          <li><strong>連結</strong> —— 導覽到別處;Button 是在這裡做事</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const VariantRule: Story = {
  name: '變體選擇',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="primary — 最高視覺重量，每個操作區最多一個"
        note="這個畫面或操作區最重要的單一主要動作，其餘動作降為 tertiary"
      >
        <Button variant="primary" startIcon={Plus} onClick={done('已新增「未命名專案」')}>新增</Button>
      </TutorialRule>

      <TutorialRule
        title="secondary — 正面與負面選項並存時的配對"
        note="兩個並列選項時使用：正面選項用 secondary，負面選項加 danger。若只有一個主要動作，改用 primary"
      >
        <ButtonGroup>
          <Button variant="secondary" onClick={done('已儲存草稿')}>儲存草稿</Button>
          <ConfirmAction {...DISCARD}>{(open) => <Button variant="secondary" danger onClick={open}>放棄變更</Button>}</ConfirmAction>
        </ButtonGroup>
      </TutorialRule>

      <TutorialRule
        title="tertiary — 最常用的非主要按鈕（日常預設選擇）"
        note="確認/取消配對的取消方、輔助操作、卡片 CTA 幾乎都用 tertiary"
      >
        <Button variant="tertiary">取消</Button>
        <Button variant="tertiary" startIcon={Save} onClick={done('已另存一份草稿')}>另存草稿</Button>
        <Button variant="tertiary" startIcon={Download} onClick={done('已匯出「Q3 訂單.csv」')}>匯出</Button>
      </TutorialRule>

      <TutorialRule
        title="text — 低視覺重量輔助動作"
        note="不需特別強調的操作；工具列 icon-only 按鈕常用 text"
      >
        <Button variant="text" startIcon={RefreshCw} onClick={done('已重新整理')}>重新整理</Button>
        <Button variant="text">查看更多</Button>
        {/* 範例列靠左 → 選單 align="start"(elevation.spec.md「擺放」第 2 條) */}
        <DemoMenu align="start" items={SETTINGS_MENU}><Button variant="text" size="sm" iconOnly startIcon={Settings} aria-label="設定" /></DemoMenu>
      </TutorialRule>

      <TutorialRule
        title="pressed prop — 單一功能目前啟用中（binary toggle）"
        note="設定 pressed 時 Button 自動寫入 aria-pressed + data-state，由 variant 的 data-[state=on] 分支套用樣式。僅 secondary/tertiary/text 支援 toggle 視覺，primary/link 傳入無效果。描述「這個按鈕自己的功能是否開啟」，不表達多選一"
      >
        {/* @layout-space-magic-ok: 樣本 ↔ 箭頭說明 ↔ 樣本 8px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
        <div className="flex items-center gap-2">
          {/* 兩顆都是同一種開關,初始一關一開;按下切換 pressed */}
          <DemoToggle>{(on, flip) => <Button variant="text" size="sm" iconOnly startIcon={Maximize2} pressed={on} onClick={flip} aria-label={on ? '全螢幕（開啟中）' : '全螢幕（關閉）'} />}</DemoToggle>
          <span className="text-footnote text-fg-muted">→ 啟用後 →</span>
          <DemoToggle defaultOn>{(on, flip) => <Button variant="text" size="sm" iconOnly startIcon={Maximize2} pressed={on} onClick={flip} aria-label={on ? '全螢幕（開啟中）' : '全螢幕（關閉）'} />}</DemoToggle>
        </div>
        <ExampleCaption warn>❌ 多選一（視圖切換）不用 pressed → 用 Segmented Control</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="link — 外觀像連結,樣子看擺的位置"
        note={<>跟其他按鈕排成一組、句子裡、內容裡自己一行,各有一種樣子;點了做動作用按鈕、換頁包 <code>&lt;a href&gt;</code>。見 <StoryLink kind="Design System/Components/Button/設計原則" name="三種連結怎麼選">三種連結怎麼選</StoryLink>。操作列不用 link</>}
      />
    </TutorialPage>
  ),
}

// 連結的三種樣子(button.spec.md「連結的三種樣子」,BL-432):依擺的位置選樣子,依點了做什麼選元素。
export const LinkShapeRule: Story = {
  name: '三種連結怎麼選',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="跟其他按鈕排成一組 → 按鈕型連結"
        note={<>表單底部、卡片底部、空狀態的按鈕組裡用 <code>variant="link"</code>:跟同列按鈕同高、有一樣的左右內距,按鈕之間的距離才一致;沒有底線,滑過換字色</>}
      >
        <ButtonGroup>
          <Button variant="primary" startIcon={Plus} onClick={done('已建立「未命名專案」')}>建立專案</Button>
          <Button variant="link">匯入既有專案</Button>
        </ButtonGroup>
        <ExampleCaption>↑ 空狀態的按鈕組</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="句子裡、前後有字 → 句中連結(inline)"
        note="沒有高度、內距與框,字級、字重、行高跟著句子,跟前後文同一條基線;平常就有底線 —— 只靠顏色,色弱的人分不出哪幾個字能點"
      >
        <p className="text-body">
          已選取本頁全部 50 個。{' '}
          <Button variant="link" inline onClick={done('已選取全部 5,370 個項目')}>點此選取全部 5,370 個項目</Button>
        </p>
        <ExampleCaption>↑ 擴選提示列的句中連結(BulkActionBar「擴選提示列」)</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="內容裡自己一行 → 獨立文字連結(standalone)"
        note="跟句中連結同一個沒有盒子的外形,只差沒有底線:字的左緣就是盒的左緣,跟上面的內文同一條邊;滑過只換字色,底線不出現"
      >
        <CommentExcerpt><Button variant="link" standalone>查看全部</Button></CommentExcerpt>
        <ExampleCaption>✅ 審核意見下方的「查看全部」跟內文對齊</ExampleCaption>
        <CommentExcerpt><Button variant="link">查看全部</Button></CommentExcerpt>
        <ExampleCaption warn>❌ 換成按鈕型連結:左右內距讓字比內文多縮一段(中尺寸 17px),看起來沒對齊</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="點了做什麼,決定底層元素"
        note={<>展開、選取、開對話框 → 原生 button(預設);換頁 / 開網址 → 同一個樣子加 <code>asChild</code> 包 <code>&lt;a href&gt;</code>,例:<code>{'<Button variant="link" standalone asChild><a href="/approvals/history">查看全部</a></Button>'}</code>。外觀不變,讀屏念「連結」、可以在新分頁開</>}
      />
    </TutorialPage>
  ),
}

export const PrimaryRule: Story = {
  name: '主要按鈕限制',
  render: () => (
    <TutorialPage>
      <TutorialRule title="✅ 正確 — 唯一的 primary" note="單一最強視覺入口讓使用者立即辨識主要路徑;其餘動作降為 tertiary,避免同一操作區出現競爭焦點。">
        <ButtonGroup>
          <Button variant="primary" onClick={done('已確認送出')}>確認</Button>
          <Button variant="tertiary">取消</Button>
        </ButtonGroup>
      </TutorialRule>

      <TutorialRule title="❌ 錯誤 — 兩個 primary 同時出現，使用者無法判斷優先順序" note="兩個相同最高視覺重量的動作互相競爭,使用者必須先讀文案才能判斷主路徑,因此同一操作區最多保留一個 primary。">
        <ButtonGroup>
          <Button variant="primary" onClick={done('已儲存')}>儲存</Button>
          <Button variant="primary" onClick={done('已另存新檔')}>另存新檔</Button>
        </ButtonGroup>
        <ExampleCaption warn>視覺重量相同 → 無法分辨主次</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="✅ 卡片清單 CTA 用 tertiary"
        note="重複出現的 CTA 應使用 tertiary，避免頁面充斥填滿按鈕，稀釋 primary 的信號強度"
      >
        {['官網改版', '行動裝置 App', '設計系統'].map(name => (
          // 有框卡片列:左右 loose、上下 tight(同 chrome band 的內距組合,layoutSpace.spec.md 規則 1 / 規則 6)
          // 稽核 L055:有字的按鈕不用 xs(button.spec.md「xs 的專屬用途」:有 label 的 compact button 直接用 sm)
          // @layout-space-magic-ok: 卡片列內 名稱 ↔ 行內按鈕 12px(名稱 flex-1 撐滿、按鈕貼右,只在名稱很長時才當最小間隔)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值)
          <div key={name} className="border border-border rounded-md px-[var(--layout-space-loose)] py-[var(--layout-space-tight)] flex items-center gap-3 min-w-40">
            <span className="text-body flex-1">{name}</span>
            <Button variant="tertiary" size="sm">開啟</Button>
          </div>
        ))}
      </TutorialRule>
    </TutorialPage>
  ),
}

export const DangerRule: Story = {
  name: '危險時機',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="primary + danger — 立即且不可逆，點下去就發生"
        note="必須是最後一道關卡，沒有後續確認"
      >
        <ButtonGroup>
          <Button variant="primary" danger startIcon={Trash2} onClick={done('已永久刪除「舊版官網素材」')}>永久刪除</Button>
          <Button variant="tertiary">取消</Button>
        </ButtonGroup>
      </TutorialRule>

      <TutorialRule
        title="secondary + danger — 有警示意圖但點下去還可反悔"
        note="通常後面還有一層確認提示"
      >
        <ButtonGroup>
          <Button variant="secondary" onClick={done('已儲存草稿')}>儲存草稿</Button>
          <ConfirmAction {...DISCARD}>{(open) => <Button variant="secondary" danger onClick={open}>放棄變更</Button>}</ConfirmAction>
        </ButtonGroup>
      </TutorialRule>

      <TutorialRule
        title="text + danger — 低強調的危險操作"
        note="工具列刪除等有後續確認的場景；視覺干擾最小"
      >
        <ConfirmDelete noun="檔案" target="「舊版官網素材」">{(open) => <Button variant="text" danger startIcon={Trash2} onClick={open}>刪除</Button>}</ConfirmDelete>
        <ConfirmDelete noun="檔案" target="「舊版官網素材」">{(open) => <Button variant="text" danger size="sm" iconOnly startIcon={Trash2} aria-label="刪除" onClick={open} />}</ConfirmDelete>
      </TutorialRule>

      <TutorialRule title="❌ 錯誤 — 在有後續確認的流程中使用 primary danger" note="primary danger 承諾『點下即完成不可逆動作』;若後面還有確認或可復原,提前使用最高危險強度會誤報操作後果。">
        <Button variant="primary" danger onClick={done('已移到垃圾桶')}>移至垃圾桶</Button>
        <ExampleCaption warn>移至垃圾桶還可以復原 → 不應用 primary danger</ExampleCaption>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const IconRule: Story = {
  name: '圖示語意',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="startIcon — 描述這個按鈕做什麼（動詞圖示）"
        note="icon 是 label 的圖示說明，與文字傳達同一個動作"
      >
        <Button variant="primary" startIcon={Plus} onClick={done('已新增「未命名專案」')}>新增</Button>
        <Button variant="tertiary" startIcon={Download} onClick={done('已匯出「Q3 訂單.csv」')}>匯出</Button>
        <Button variant="tertiary" startIcon={RefreshCw} onClick={done('已重新整理')}>重新整理</Button>
      </TutorialRule>

      <TutorialRule
        title="endIcon — 指示按鈕會開啟下一層（展開 / 選單）"
        note="告訴使用者「點這裡還有更多」，不描述動作本身"
      >
        <DemoMenu align="start" items={['只看我負責的', '只看未完成']}><Button variant="tertiary" endIcon={ChevronDown}>篩選條件</Button></DemoMenu>
        <DemoMenu align="start" title="通知 · 3 則" items={NOTIFICATIONS}><Button variant="tertiary" startIcon={Bell} endIcon={ChevronDown}>通知</Button></DemoMenu>
      </TutorialRule>

      <TutorialRule
        title="❌ endIcon 不應使用動詞性圖示"
        note="endIcon 的位置傳達「這裡可以展開」，放動詞圖示會讓使用者以為有第二個獨立操作"
      >
        <Button variant="tertiary" endIcon={Download} onClick={done('已匯出「Q3 訂單.csv」')}>匯出</Button>
        <ExampleCaption warn>↑ 右側 Download 讓人以為可以直接下載，與展開選單的意圖衝突</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="只有圖示、會開選單 — 不畫下拉箭頭"
        note="下拉箭頭只畫在有字的鈕上(2026-11-28 定案);只有圖示的選單鈕用 iconOnly + aria-label,滑過看名稱,讀屏照常報「會開選單」"
      >
        <DemoMenu align="start" items={SETTINGS_MENU}><Button variant="tertiary" iconOnly startIcon={Settings} aria-label="設定選項" /></DemoMenu>
        <ExampleCaption>↑ 只有圖示:不加 endIcon;有字的「篩選條件 ⌄」才畫箭頭</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="icon + overlay 角標 — 通知類按鈕"
        note={<>用 <code>overlayBadge</code> prop 傳入 Badge,Button 內部自動把 badge 中心對齊 icon top-right corner(Material BadgedBox 設計準則)——不手刻 <code>relative + absolute -top-1 -right-1</code> 讓 badge 飄到按鈕 chrome 邊緣</>}
      >
        <DemoMenu align="start" title="通知 · 3 則" items={NOTIFICATIONS}>
          <Button
            variant="tertiary"
            size="sm"
            iconOnly
            startIcon={Bell}
            aria-label="通知 (3)"
            overlayBadge={<Badge count={3} variant="critical" />}
          />
        </DemoMenu>
        <ExampleCaption>↑ overlayBadge prop 自動定位,Button 保持正方形,badge 貼 icon 不飄 chrome 角</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="溢出選單 — 一律 MoreVertical，放在群組末端"
        note={<>溢出按鈕是群組的一部分，不是獨立操作層。末端溢出與群組溢出的判斷規則見 <StoryLink kind="Design System/Patterns/Action Bar" name="溢出機制">Patterns / Action Bar(操作列)→ 溢出機制</StoryLink></>}
      >
        <ButtonGroup>
          <Button variant="text" size="sm" iconOnly startIcon={Download} aria-label="匯出" onClick={done('已匯出「Q3 訂單.csv」')} />
          <Button variant="text" size="sm" iconOnly startIcon={Share2} aria-label="分享" onClick={done('已複製分享連結', 'neutral')} />
          {/* 群組在範例區靠左 → 溢出選單 align="start"(預設 end 時選單往左伸出畫面、被推回 8px,左緣對不齊觸發鈕) */}
          <DemoMenu align="start" items={['移動到資料夾', { label: '複製一份', done: '已複製一份' }]}><Button variant="text" size="sm" iconOnly startIcon={MoreVertical} aria-label="更多操作" /></DemoMenu>
        </ButtonGroup>
        <ExampleCaption>↑ MoreVertical 在群組末端，左側不加分隔線</ExampleCaption>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const OrderRule: Story = {
  name: '排序與對齊',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="視覺重量序列 — 決定按鈕在群組中的相對位置"
        note="按視覺重量由高至低排列，最強吸引力的動作放在「起點」位置。danger 是顏色疊加，不影響排序位置；同 variant 內 danger 排在非 danger 之後（遠離主要焦點）"
      >
        <ButtonGroup>
          <Button variant="primary" onClick={done('已發布文件')}>發布</Button>
          <Button variant="secondary" onClick={done('已儲存草稿')}>儲存草稿</Button>
          <ConfirmAction {...DISCARD}>{(open) => <Button variant="secondary" danger onClick={open}>放棄變更</Button>}</ConfirmAction>
          <Button variant="tertiary">預覽</Button>
          <Button variant="text">查看歷史</Button>
        </ButtonGroup>
      </TutorialRule>

      <TutorialRule
        title="水平排列 — 對齊方向鏡像排序，主按鈕永遠在「起點」"
        note={<>對齊方向看這一列有沒有標題：有標題（標題在左）→ 按鈕靠右、primary 最右；沒有標題 → 按鈕靠左、primary 最左；Dialog / Sheet / Popover 的頁腳一律靠右。排序規則不因對齊方向改變，只是方向鏡像。判準與工具層的位置見 <StoryLink kind="Design System/Patterns/Action Bar" name="排列與結構">Patterns / Action Bar(操作列)→ 排列與結構</StoryLink></>}
      >
        {/* 2026-10-20 R1b-T8:原本的說明是「靠左:表單送出;靠右:對話框底部」,不是 SSOT 的判準 —— 判準是這一列有沒有標題
            (patterns/action-bar/action-bar.spec.md:109),浮層頁腳靠右另由 dialog.spec.md:235 / overlay-surface.spec.md:236 規定 */}
        {/* 兩種對齊並列 = loose;每一列的 群組 ↔ 旁邊的說明 = tight(說明在替那一組命名,layoutSpace.spec.md 規則 3) */}
        <div className="flex flex-col gap-[var(--layout-space-loose)] w-full">
          <div className="flex items-center gap-[var(--layout-space-tight)]">
            <ButtonGroup align="start">
              <Button variant="primary" onClick={done('已確認送出')}>確認</Button>
              <Button variant="tertiary">取消</Button>
            </ButtonGroup>
            <ExampleCaption>沒有標題 → 靠左，primary 最左（表單頁底、頁面步驟列）</ExampleCaption>
          </div>
          <div className="flex items-center justify-between w-full">
            <ExampleCaption>有標題（標題在左）或浮層頁腳 → 靠右，primary 最右</ExampleCaption>
            <ButtonGroup align="end">
              <Button variant="tertiary">取消</Button>
              <Button variant="primary" onClick={done('已確認送出')}>確認</Button>
            </ButtonGroup>
          </div>
        </div>
      </TutorialRule>

      <TutorialRule
        title="垂直排列 — primary 最上，視覺動線由上往下"
        note="使用者眼睛最先掃到最上方，最希望被點擊的動作放第一個。所有按鈕撐滿容器寬度"
      >
        <div className="w-[200px]">
          <ButtonGroup orientation="vertical">
            <Button variant="primary" onClick={done('已確認送出')}>確認送出</Button>
            <Button variant="tertiary">取消</Button>
          </ButtonGroup>
        </div>
      </TutorialRule>

      <TutorialRule
        title="Toolbar 場景"
        note={<>Toolbar 中業務操作與工具操作的全局排序、分隔線規則、溢出機制見 <StoryLink kind="Design System/Patterns/Action Bar" name="排列與結構">Patterns / Action Bar(操作列)→ 排列與結構</StoryLink></>}
      />
    </TutorialPage>
  ),
}
