// 已安裝的 @qijenchen/design-system 套件裡,治理 hook 會讀的發布檔(路徑相對於套件根目錄)。
// 假 fork(scripts/tests/test-fork-governance.mjs)與 consumer clean-room(scripts/tests/test-consumer-governance.mjs)兩種夾具,
// 都要把這些檔放在跟 npm 包一樣的相對路徑(package.json files 含 src/**/*.{tsx,ts,css} 與 src/**/*.json;
// `npm pack --dry-run` 列得到 src/tokens/layoutSpace/layoutSpace.css)。少放一份 = 夾具比真的 consumer 弱:
// 2026-11-09 packaging canary 就是 fork 夾具沒放 layoutSpace.css,check_layout_space_magic_numbers.sh 讀幻覺 token 白名單時
// 兩處都找不到 → exit 70,乾淨樣本被當成違規(真的 consumer 裝得到這份檔,hook 沒錯)。
// 清單只住這裡(M17):A76 只補了 fork 夾具那一份,consumer 夾具手抄的那一份沒跟上,夜間 consumer-clean-room 因此一直紅
// (GOV-CONTENT-002「layout-space token SSOT unavailable」;2026-11-20 A121-F7)。兩支測試都從這裡取,不准各自再寫一份。
import { copyFileSync, cpSync, existsSync, lstatSync, mkdirSync, realpathSync, statSync, symlinkSync } from 'node:fs'
import { dirname, join } from 'node:path'

export const SHIPPED_TOKEN_FILES = Object.freeze([
  'src/tokens/utility-registry.json',
  'src/tokens/layoutSpace/layoutSpace.css',
])

/** 從 DS 原始碼(sourceDsRoot = <repo>/packages/design-system)把發布檔放進夾具裡的已安裝套件(installedDsRoot)。 */
export function installShippedTokenFiles({ sourceDsRoot, installedDsRoot }) {
  for (const relative of SHIPPED_TOKEN_FILES) {
    mkdirSync(dirname(join(installedDsRoot, relative)), { recursive: true })
    copyFileSync(join(sourceDsRoot, relative), join(installedDsRoot, relative))
  }
}

// BL-431:產品 governance:check 的 GOV-UNDEFINED-UTILITY-001 用產品 repo 自己裝的 typescript 與 Tailwind v4 編譯器,
// 加上已裝 DS 的主題 CSS(exports ./styles/tokens → src/styles/tokens.css 與它 @import 的每個檔,含 tw-animate-css)判 class。
// 真的產品 repo 都裝得到(範本 devDependencies 有 tailwindcss / @tailwindcss/vite / typescript;typescript、tw-animate-css 是 DS 的
// dependency,package.json files 含 src/**/*.css)。夾具只要有 apps/ 或登記共用層的原始碼、又要 checker 綠,就要放這些 ——
// 少放 = 儀器失效照擋(不默默放行)。清單只住這裡,夾具不各自手抄。
export const PRODUCT_THEME_TOOLCHAIN = Object.freeze(['typescript', 'tailwindcss', '@tailwindcss/node', 'tw-animate-css'])

/**
 * sourceRepoRoot = DS repo 根(從它的 node_modules 連同一份工具);productRoot = 夾具產品 repo;installedDsRoot = 夾具裡的已安裝 DS。
 * 已經有的(連結或真的資料夾)不動。
 */
export function installProductThemeToolchain({ sourceRepoRoot, productRoot, installedDsRoot }) {
  for (const name of PRODUCT_THEME_TOOLCHAIN) {
    const target = join(productRoot, 'node_modules', name)
    let present = false
    try { lstatSync(target); present = true } catch { /* 沒有 → 連 */ }
    if (present) continue
    mkdirSync(dirname(target), { recursive: true })
    symlinkSync(realpathSync(join(sourceRepoRoot, 'node_modules', name)), target)
  }
  if (!existsSync(join(sourceRepoRoot, 'packages/design-system/src/styles/tokens.css'))) {
    throw new Error(`installProductThemeToolchain: ${sourceRepoRoot} has no packages/design-system/src/styles/tokens.css`)
  }
  cpSync(join(sourceRepoRoot, 'packages/design-system/src'), join(installedDsRoot, 'src'), {
    recursive: true,
    filter: (source) => statSync(source).isDirectory() || source.endsWith('.css'),
  })
}
