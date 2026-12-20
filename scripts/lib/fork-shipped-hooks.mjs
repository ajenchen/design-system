// 出貨給產品的 hook(canonical hook 樹的第二棵):packages/design-system/ds-canonical/fork/manifest.json 的 hooks 在任一事件登記、
// 檔案也真的在 packages/design-system/ds-canonical/fork/ 底下的那幾支(例:BL-714 (a) 的 check_fork_product_quality.sh,
// 正本 scripts/fork-hook-overrides/,產品端由 product launcher 依事件觸發)。只認 manifest 登記、而且檔案在的:
// 出貨了但沒登記的不會被叫到,登記了但檔案不在的是死名,兩種都不算存在。
// 判定只住這裡(0.1.0-beta.168 起):hook-citation-liveness-invariant.mjs 與 check-dangling-infra-ref.mjs 共用 ——
// 兩支閘原本都只認 ds-canonical/hooks,1720ec267 起同一個出貨 hook 名在兩支都誤紅;ci3 只修了前一支、判法寫在它檔內,後一支照紅。
import { readFileSync } from 'node:fs'
import { basename, join } from 'node:path'

export const FORK_ROOT = 'packages/design-system/ds-canonical/fork'
export const FORK_MANIFEST = `${FORK_ROOT}/manifest.json`

/**
 * 出貨 hook 的檔名(純函式):接 fork manifest 的 hooks 物件與「repo 相對路徑的檔在不在」的判定,回 { names, problem }。
 * hooks 不是物件 → problem(儀器失效由呼叫端決定怎麼紅);登記了但檔案不在 → 不算存在。
 */
export function forkShippedHookNames(hooks, fileExists) {
  const names = new Set()
  if (!hooks || typeof hooks !== 'object' || Array.isArray(hooks)) return { names, problem: `讀不出 ${FORK_MANIFEST} 的 hooks(出貨 hook 的登記)` }
  for (const descriptors of Object.values(hooks)) {
    for (const descriptor of Array.isArray(descriptors) ? descriptors : []) {
      const file = descriptor?.file
      if (typeof file !== 'string' || !file) continue
      if (!fileExists(`${FORK_ROOT}/${file}`)) continue
      names.add(basename(file))
    }
  }
  return { names, problem: null }
}

/** root 底下 fork manifest 的 hooks(讀不到 / 不是 JSON → null)。 */
export function readForkManifestHooks(root) {
  try { return JSON.parse(readFileSync(join(root, FORK_MANIFEST), 'utf8')).hooks } catch { return null }
}
