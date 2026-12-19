/**
 * @internal Right panel(`AppShellAside`)標頭那一列的內容:標題 + 右側操作 + 分隔線 + ×(2026-12-11,BL-427;只給 `app-shell.tsx` 用,不進 index)。
 * 外框 ChromeHeader(含 `tabsSlot` 轉交)留在 `app-shell.tsx` 的 AppShellAside 裡;本檔回傳 Fragment,DOM 與拆檔前逐一相同 ——
 * 標題 h2 與右側按鈕仍是 ChromeHeader 那一列的直接子節點。
 * 能力與 SheetHeader / DialogHeader 等價:`./app-shell.spec.md`「Aside 標頭」、`../../patterns/header-canonical/header-canonical.spec.md`
 * 「可裝任意內容的容器:標頭與底部能力等價」能力表。
 * @story-baseline: packages/design-system/src/components/AppShell/app-shell.stories.tsx#AsideHeaderTabs (分頁 + 右側操作 + ×;只有 × 的形狀見同檔 PrimarySidebar)
 *
 * ── 消費的 SSOT ──
 * - 標題截斷:`../../patterns/element-anatomy/truncated-text` TruncatedText(`../Tooltip/tooltip.spec.md`「截斷文字 → 用 tooltip 顯示完整內容」;
 *   同 SheetTitle / DialogTitle,display="block":h2 是 block container)
 * - 標題下限與標題 ↔ 右側操作的間距:`../../patterns/action-bar/action-bar.spec.md`「搜尋框 / 標題」(下限列預設 `min-w-40`;間距列 = loose,
 *   在 ChromeHeader 的 gap-2 裡由標題補 margin-inline-end;2026-12-19 BL-710 第二輪前是 `min-w-0`、間距 8)
 * - 右側按鈕位:〔操作 …〕〔分隔線〕〔×〕,× 永遠最右;只有 × 時 × 直接是標題列的子節點(同 `../../patterns/overlay-surface/overlay-surface.tsx`
 *   surfaceHeaderRow 的排法)。分隔線 = `../Button/button-group` ButtonDivider(`../../patterns/action-bar/action-bar.spec.md`「五、分隔線規則」第 3 條);
 *   gap-2 = 同檔「分隔線幾何」自身兩端各 4px 於 gap-2 容器(兩側 12 對稱)
 * - ×:`../Button/button` 的 `dismiss` icon button,`size="sm"`(`../../patterns/header-canonical/header-canonical.spec.md`「4. Dismiss icon button」)
 * - × 的讀屏名稱:I18nProvider 的 `app-shell.closePanel` → DS 預設「關閉」(同 Dialog / Sheet / Popover 標題列 ×,`../../lib/i18n/README.md`「Fallback chain」)
 */

import * as React from 'react'
import { X as XIcon } from 'lucide-react'
import { Button } from '@/design-system/components/Button/button'
import { ButtonDivider } from '@/design-system/components/Button/button-group'
import { TruncatedText } from '@/design-system/patterns/element-anatomy/truncated-text'
import { useI18n } from '@/design-system/lib/i18n/i18n-context'

interface AppShellAsideHeaderContentProps {
  title: string
  actions?: React.ReactNode
  onClose: () => void
}

export function AppShellAsideHeaderContent({ title, actions, onClose }: AppShellAsideHeaderContentProps) {
  const { t } = useI18n()
  const dismiss = (
    <Button
      iconOnly
      dismiss
      size="sm"
      startIcon={XIcon}
      aria-label={t('app-shell', 'closePanel', '關閉') /* i18n-allow: DS 預設 */}
      onClick={onClose}
    />
  )
  return (
    <>
      {/* 標題是列裡會撐開的可壓縮項目(action-bar.spec.md「搜尋框 / 標題」,header-canonical.spec.md「5. Title typography」B 家族標題列指過去):
          明確下限 min-w-40(「下限」列的預設 160);右側一定有操作(× 恆在,只有 × 時 × 就是唯一操作 —— header-canonical.spec.md「4. Dismiss icon button」右側操作區),
          所以標題一律補行尾外距:ChromeHeader 的 gap-2 + 這段 = loose(「搜尋框 / 標題 ↔ 操作群間距」列),標題在按鈕前一個 loose 才截斷。
          算式同 Calendar 工具列標題(calendar-toolbar.tsx CalendarTitle)與 stories-helpers/scene/title-row.ts TITLE_ROW_TITLE_GAP */}
      <h2 className="text-body-lg font-medium flex-1 min-w-40 truncate me-[calc(var(--layout-space-loose)_-_var(--spacing)_*_2)]"><TruncatedText display="block">{title}</TruncatedText></h2>
      {actions != null ? (
        <div data-slot="app-shell-aside-header-actions" className="flex shrink-0 items-center gap-2">
          {actions}
          <ButtonDivider />
          {dismiss}
        </div>
      ) : dismiss}
    </>
  )
}
