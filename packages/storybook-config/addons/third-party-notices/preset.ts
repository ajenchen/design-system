// third-party-notices preset —— 把 plugin.ts 的建置外掛加進 Storybook 的 Vite 設定(BL-417)。
//
// 放在共用 preset 的 sharedAddons 裡(addons-preset.ts),所以兩條載入路徑都會載入:
//   · DS 自己:`.storybook/main.ts` 的 `addons`(DS 另用物件寫法帶 `extraNotices` 選項,見下);
//   · 下游:`{ ...preset, stories }`(preset.addons = sharedAddons)。
// 下游 main.ts 自己的 viteFinal 不會蓋掉它:Storybook 依序套用每個 preset 的 viteFinal,main.ts 的排在最後。
// 管理介面(manager)不經 Vite:這裡向 Storybook 要 managerEntries(各外掛的 manager 入口),交給外掛一併列進聲明檔。
// 選項(addons 裡寫成 `{ name: '…/third-party-notices/preset', options: { extraNotices: [{ title, path }] } }`):
//   extraNotices = 專案自己原始碼裡照抄 / 改寫的第三方程式的聲明檔(例:DS 的 packages/design-system/THIRD_PARTY_NOTICES.md),
//   逐字併進 THIRD_PARTY_NOTICES.txt;沒傳就不併。
//   strict: true = 第三方資料不全或核對不了時中止建置(DS 自己出貨用);沒傳 = 印警告、照樣建、聲明檔寫明「需要人工確認」。
//  Storybook 把 addon 的 options 併進 preset 函式的第二個參數。
//
// Storybook 10 起 preset 必須是合法 ESM(見 ../ds-devmode/preset.ts 檔頭):相對路徑 import 要寫 `.js`(tsc 編成同目錄的 plugin.js)。
import { thirdPartyNoticesPlugin, type ExtraNotice } from './plugin.js'

// 一般 Vite 網站可直接共用同一個外掛，無須載入 Storybook 管理介面。
export { thirdPartyNoticesPlugin }

interface PresetOptionsLike {
  presets?: { apply(name: string, config?: unknown, options?: unknown): Promise<unknown> }
  extraNotices?: unknown
  strict?: unknown
}

const extraNoticesOf = (value: unknown): ExtraNotice[] => {
  if (value === undefined) return []
  if (!Array.isArray(value) || !value.every((v) => v && typeof v.title === 'string' && typeof v.path === 'string')) {
    throw new Error('[third-party-notices] extraNotices 要是 { title: string, path: string } 的陣列')
  }
  return value as ExtraNotice[]
}

export const viteFinal = async <T extends { plugins?: unknown[] }>(config: T, options?: PresetOptionsLike): Promise<T> => {
  const entries = options?.presets ? await options.presets.apply('managerEntries', [], options) : []
  const managerEntries = Array.isArray(entries) ? entries.filter((entry): entry is string => typeof entry === 'string') : []
  config.plugins = [...(config.plugins ?? []), thirdPartyNoticesPlugin({ managerEntries, extraNotices: extraNoticesOf(options?.extraNotices), strict: options?.strict === true })]
  return config
}
