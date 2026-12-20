/**
 * AccountMenu — 全域 chrome「自己的帳號入口」(24px avatar 觸發 + 帳號選單)
 *
 * ── 定位 ──
 * Primary-header 派 globalHeader 右側 / Menu 浮層(蓋住 globalHeader 時)SidebarHeader 右側的
 * 帳號入口成品元件:點 avatar 開「個人資料 / 設定 / 登出」navigation 選單。
 * 是「自己」的入口,不是看「別人」的 ProfileCard(後者預設動作 Chat/通話,語義是聯絡某人)。
 * **Placement-agnostic**:哪個 mode 放哪裡是 consumer 職責,放置 canonical owner =
 * `../AppShell/app-shell.spec.md`「帳號入口(Account entry)放置 SSOT」(本元件不收 mode prop,
 * 不複製該 SSOT;consumer 讀 `useAppShell().layout` + `useSidebarSurface()`(這一份 Menu 是不是畫在浮層裡)決定放置;
 * 2026-10-14 前是 `useSidebar().isMobile`,2026-10-14 版的 `useAppShell().display.menu` 兩份同時成立、會連細列一起補,2026-10-15 改)。
 *
 * ── 實作基礎 ──
 * 消費:Avatar(raw size=24 trigger)+ DropdownMenu(Trigger asChild / Content / Group / Label / Item)
 * 對應 pattern:patterns/header-canonical(4.5 chrome header avatar SSOT)
 *
 * ── 消費的 SSOT ──
 * - components: [Avatar, DropdownMenu(DropdownMenuTrigger/Content/Group/Label/Item)]
 * - patterns: [header-canonical 4.5(chrome header avatar = raw `<Avatar size={24}>`,非 ItemAvatar)]
 * - tokens: [--chrome-header-avatar-size(JS 端讀 CHROME_HEADER_AVATAR_PX,token-twin-invariant 鎖相等), --ring(focus-visible ring canonical)]
 * - spec refs: app-shell.spec.md「帳號入口(Account entry)放置 SSOT」/ header-canonical.spec.md 4.5
 *   / dropdown-menu.spec.md / profile-card.spec.md(近親分界:看別人 vs 自己)
 *
 * 升級歷程:2026-06-17 `AppShell/_demo-helpers.tsx` demo helper 誕生(user directive)→
 * 2026-07-30 F9 升 public:app-shell.spec.md + sidebar.spec.md 兩處 canonical 都 mandate
 * 消費本元件,「文件教得到、import 拿不到」= DT-EXPORT 斷鏈同款缺口(gen-component-indexes.mjs
 * 檔頭 anchor),npm consumer 被迫整包重造。世界級對照:Atlassian `@atlaskit/atlassian-navigation`
 * 出貨專門 `Profile` 元件作 top bar 帳號 trigger(ProfileProps = IconButtonProps,選單內容
 * composition;https://unpkg.com/@atlaskit/atlassian-navigation/dist/types/index.d.ts +
 * dist/types/components/Profile/types.d.ts);shadcn / Primer 走 DropdownMenu / ActionMenu
 * composition recipe(https://ui.shadcn.com/docs/components/dropdown-menu「An account switcher
 * dropdown triggered by an avatar」/ https://primer.style/components/action-menu)。本元件 =
 * Atlassian 專門元件 + shadcn canonical 內容組(Label(user)+ Groups)的收斂。
 */
import * as React from 'react'
import { User, Settings, LogOut } from 'lucide-react'
import { Avatar, type AvatarData, type AvatarProps } from '@/design-system/components/Avatar/avatar'
import { CHROME_HEADER_AVATAR_PX } from '@/design-system/patterns/header-canonical/chrome-header-avatar'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuGroup,
} from '@/design-system/components/DropdownMenu/dropdown-menu'
import { useI18n } from '@/design-system/lib/i18n/i18n-context'
import { dsDevWarn } from '@/design-system/lib/dev-warnings'

// ── Types ───────────────────────────────────────────────────────────────────

export interface AccountMenuUser {
  /** 顯示名(選單 Label 區;alt 未傳時同時作 avatar alt fallback) */
  name: string
  /**
   * Avatar 資料(消費既有 `AvatarData` type)。`hoverCard` 刻意排除:帳號入口是「自己」,
   * 不掛 ProfileCard(per app-shell.spec.md 帳號入口 SSOT「不用 ProfileCard」);
   * `alt` 可省,fallback `name`。
   * `status` = 在線狀態(型別直接取 Avatar 的 `status`;BL-423):原樣傳給觸發鈕裡的頭像,畫成 Avatar 既有的右下狀態點
   * (24px 頭像 → 8px 點,avatar.spec.md「Status dot 尺寸與比例」);觸發鈕的讀屏名在 `triggerAriaLabel` 後面接上狀態文字
   * (狀態點本身 aria-hidden,狀態要併進名稱 —— avatar.spec.md「Status dot a11y」)。
   */
  avatar?: Omit<AvatarData, 'hoverCard' | 'alt'> & { alt?: string; status?: AvatarProps['status'] }
}

export interface AccountMenuProps {
  /** 當前登入使用者 */
  user: AccountMenuUser
  /** 「個人資料」item handler(default 選單消費;命名對齊 `PersonData.onViewProfile` 既有 canonical) */
  onViewProfile?: () => void
  /** 「設定」item handler(default 選單消費) */
  onOpenSettings?: () => void
  /** 「登出」item handler(default 選單消費) */
  onSignOut?: () => void
  /**
   * 取代 default 選單內容(自組 `DropdownMenuGroup` / `DropdownMenuItem`;i18n / 產品自訂項走這)。
   * Identity Label(user.name)恆由本元件渲染於選單頂(對齊 shadcn account 例 Label(user)慣例);(來源:https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/blocks/sidebar-07/components/nav-user.tsx#L70-L81)
   * 傳入 children 時三個 default callback 不再消費。
   */
  children?: React.ReactNode
  /** 選單對齊(轉傳 DropdownMenuContent `align`)。預設 `'end'`:右上入口靠右展開(demo baseline) */
  align?: 'start' | 'center' | 'end'
  /** Trigger aria-label(i18n override,對齊 Avatar `badgeAriaLabel` pattern)。沒傳 → I18nProvider `account-menu.triggerAriaLabel` → 預設「帳號與設定」 */
  triggerAriaLabel?: string
  /** 受控展開狀態(Radix passthrough) */
  open?: boolean
  /** 預設展開(uncontrolled,Radix passthrough)。Storybook OpenSnapshot(M15 visual-audit coverable)用 */
  defaultOpen?: boolean
  /** 展開狀態變更 callback(Radix passthrough) */
  onOpenChange?: (open: boolean) => void
  /**
   * Trigger button 的非視覺 DOM attributes / event handlers。
   * `children`、`type`、`aria-label`、`className`、`disabled` 由 AccountMenu canonical contract
   * 擁有；分析與測試所需的 `data-*`、`aria-*`、事件可由此傳入。
   */
  triggerProps?: Omit<
    React.ComponentPropsWithoutRef<'button'>,
    'children' | 'type' | 'aria-label' | 'className' | 'disabled'
  >
}

// ── AccountMenu ─────────────────────────────────────────────────────────────

export const AccountMenu = React.forwardRef<HTMLButtonElement, AccountMenuProps>(
  ({
    user,
    onViewProfile,
    onOpenSettings,
    onSignOut,
    children,
    align = 'end',
    triggerAriaLabel: triggerAriaLabelProp,
    open,
    defaultOpen,
    onOpenChange,
    triggerProps,
  }, ref) => {
    // Dev-mode warning(對齊 ProfileCardDefaultActions dev-warn 先例):default 選單項沒接任何
    // handler = item 點了永遠沒反應;production 必接 callback 或自組 children。
    if (
      process.env.NODE_ENV !== 'production' &&
      !children &&
      !onViewProfile &&
      !onOpenSettings &&
      !onSignOut
    ) {
      dsDevWarn(
        'account-menu/default-items-without-handlers',
        '[DS AccountMenu] default 選單項未接 onViewProfile/onOpenSettings/onSignOut——item 點擊無反應。請傳入 callback 或自組 children。'
      )
    }
    const { t } = useI18n()
    // 取值順序:triggerAriaLabel prop → I18nProvider `account-menu.triggerAriaLabel` → 預設(account-menu.spec.md)
    const baseTriggerAriaLabel = triggerAriaLabelProp ?? t('account-menu', 'triggerAriaLabel', '帳號與設定')
    const avatar = user.avatar ?? {}
    // 在線狀態併進觸發鈕的讀屏名(BL-423):觸發鈕的 aria-label 會蓋過裡面頭像的 alt,狀態點又是 aria-hidden(avatar.spec.md「Status dot a11y」),
    // 所以狀態文字接在 aria-label 後面。狀態五組字沿用 ProfileCard 的 i18n 鍵與預設字(profile-card.tsx DEFAULT_LABELS.status,同一組 —— 換語言時兩處一起換);
    // 兩段之間的接字 = `account-menu.triggerWithStatus`,中文預設「,」不加空白(同 avatar.nameWithBadge,DS 其他讀屏句的接法)
    const statusLabel = avatar.status
      ? {
          online: t('profile-card', 'statusOnline', '線上'),
          away: t('profile-card', 'statusAway', '離開'),
          busy: t('profile-card', 'statusBusy', '忙碌'),
          'do-not-disturb': t('profile-card', 'statusDoNotDisturb', '請勿打擾'),
          offline: t('profile-card', 'statusOffline', '離線'),
        }[avatar.status]
      : undefined
    const triggerWithStatus = t('account-menu', 'triggerWithStatus', (label: string, status: string) => `${label},${status}`)
    const triggerAriaLabel = statusLabel ? triggerWithStatus(baseTriggerAriaLabel, statusLabel) : baseTriggerAriaLabel
    // trigger className 不重列 DropdownMenuTrigger 自帶的 class —— 2026-09-07 刪:與 DropdownMenuTrigger 自帶的
    // dropdown-menu.tsx#DropdownMenuTrigger 逐字相同,經 Radix Slot(asChild)併到同一顆按鈕上 = 同一份宣告掛兩次
    return (
      <DropdownMenu open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
        <DropdownMenuTrigger asChild>
          {/* 互動感由 focus-visible ring 提供(無 hover bg,chrome 輕量 entry),不放大到 field height
              — per app-shell.spec.md「Avatar 尺寸 + 邊距」+ header-canonical.spec.md 4.5 */}
          {/* 寬高 = 頭像尺寸的幾何鎖:trigger 是 Radix 的 anchor box,沒鎖尺寸時 flex 預設
              align-items: stretch 會把按鈕撐高(實測 min-h-32 容器 → 96px anchor → 選單視覺間距
              44px,遠離 elevation.spec.md 的 8px canonical)。鎖死後 anchor ≡ avatar,任何容器
              都維持 sideOffset=8 的視覺意圖;shrink-0 防壓縮對偶。user 2026-08-04 拍板。
              寬高讀跟裡面 Avatar 同一個常數 CHROME_HEADER_AVATAR_PX(header-canonical.spec.md 4.5「Sync invariant」;
              2026-12-09 前寫死 size-6,不在同步清單,稽核 L-39);triggerProps.style 照舊可蓋過(放在後面)。 */}
          <button
            {...triggerProps}
            ref={ref}
            type="button"
            aria-label={triggerAriaLabel}
            className="flex shrink-0 items-center justify-center self-center rounded-full"
            style={{ width: CHROME_HEADER_AVATAR_PX, height: CHROME_HEADER_AVATAR_PX, ...triggerProps?.style }}
          >
            {/* 24 per header-canonical.spec.md 4.5 chrome header avatar canonical(brand + account 同尺寸);
                常數與 CSS --chrome-header-avatar-size 由 token-twin-invariant 鎖相等(2026-11-15 前是字面值 24 + 註解) */}
            <Avatar size={CHROME_HEADER_AVATAR_PX} {...avatar} alt={avatar.alt ?? user.name} />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align={align}>
          {children ? (
            <>
              <DropdownMenuGroup>
                <DropdownMenuLabel>{user.name}</DropdownMenuLabel>
              </DropdownMenuGroup>
              {children}
            </>
          ) : (
            <>
              {/* Default 選單集合 = app-shell.spec.md「入口開什麼」canonical(個人資料 / 設定 / 登出,
                  登出獨立 group —— 登出會結束整個工作階段,屬破壞性動作,跟個人資料 / 設定這類一般導覽項分區,避免順手誤點 */}
              <DropdownMenuGroup>
                <DropdownMenuLabel>{user.name}</DropdownMenuLabel>
                <DropdownMenuItem startIcon={User} onSelect={onViewProfile}>
                  {t('account-menu', 'profile', '個人資料')}
                </DropdownMenuItem>
                <DropdownMenuItem startIcon={Settings} onSelect={onOpenSettings}>
                  {t('account-menu', 'settings', '設定')}
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuGroup>
                <DropdownMenuItem startIcon={LogOut} onSelect={onSignOut}>
                  {t('account-menu', 'signOut', '登出')}
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    )
  },
)
AccountMenu.displayName = 'AccountMenu'

// Story auto-compile metadata — F9 public 升級(2026-07-30)
// Phase 2 fill needed: purpose descriptions + when rationale
export const accountMenuMeta = {
  component: 'AccountMenu',
  family: null, // composite(trigger = chrome header 24px avatar;浮層 = DropdownMenu Family 1 消費者)
  variants: {},
  sizes: {}, // trigger avatar 24px density-fixed(header-canonical.spec.md 4.5),無 size 軸 → 兩欄留空為 intentional
  states: ['default', 'focus-visible'],
  tokens: {
    bg: [],
    fg: [],
    ring: ['--ring'], // trigger focus-visible ring canonical
  },
} as const
