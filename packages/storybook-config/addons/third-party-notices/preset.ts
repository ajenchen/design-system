// third-party-notices preset —— 把 plugin.ts 的建置外掛加進 Storybook 的 Vite 設定(BL-417)。
//
// 放在共用 preset 的 sharedAddons 裡(addons-preset.ts),所以兩條載入路徑都會載入:
//   · DS 自己:`.storybook/main.ts` 的 `addons: [...sharedAddons]`;
//   · 下游:`{ ...preset, stories }`(preset.addons = sharedAddons)。
// 下游 main.ts 自己的 viteFinal 不會蓋掉它:Storybook 依序套用每個 preset 的 viteFinal,main.ts 的排在最後。
// 管理介面(manager)不經 Vite:這裡向 Storybook 要 managerEntries(各外掛的 manager 入口),交給外掛一併列進聲明檔。
//
// Storybook 10 起 preset 必須是合法 ESM(見 ../ds-devmode/preset.ts 檔頭):相對路徑 import 要寫 `.js`(tsc 編成同目錄的 plugin.js)。
import { thirdPartyNoticesPlugin } from './plugin.js'

interface PresetOptionsLike {
  presets?: { apply(name: string, config?: unknown, options?: unknown): Promise<unknown> }
}

export const viteFinal = async <T extends { plugins?: unknown[] }>(config: T, options?: PresetOptionsLike): Promise<T> => {
  const entries = options?.presets ? await options.presets.apply('managerEntries', [], options) : []
  const managerEntries = Array.isArray(entries) ? entries.filter((entry): entry is string => typeof entry === 'string') : []
  config.plugins = [...(config.plugins ?? []), thirdPartyNoticesPlugin({ managerEntries })]
  return config
}
