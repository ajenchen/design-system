const EMPTY_CSS_PLACEHOLDER_LINE = /^\/\* empty css[\t ]*\*\/$/gm

export function normalizeViteEmptyCssPlaceholders(code) {
  if (typeof code !== 'string') throw new TypeError('Vite chunk code must be a string')
  return code.replace(EMPTY_CSS_PLACEHOLDER_LINE, '/* empty css */')
}

export function deterministicViteOutputPlugin() {
  return {
    name: 'qijenchen-deterministic-vite-output',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        for (const output of Object.values(bundle)) {
          if (output.type !== 'chunk') continue
          output.code = normalizeViteEmptyCssPlaceholders(output.code)
        }
      },
    },
  }
}

/**
 * 模組登記的順序固定,跟哪個檔先載完、先轉換完無關。
 *
 * 打包工具照「模組被發現的先後」決定同一行匯入裡名字的順序,以及只轉出別檔名稱的那幾行要不要留。
 * 載入與轉換是並行的,機器一忙先後就變,同一份原始碼會打出不同的內容(sha512 不同)。
 * 做法:開始打包時沿相依圖一層一層登記,每一層照 id 排序;`this.load` 被呼叫的當下就登記,所以同一層仍然並行載入。
 * 一定要傳完整的解析結果:只傳 id 會丟掉「沒有副作用」的標記,產物會多出 `import "react-dom"` 這種空匯入。
 */
export function orderedModuleGraphPlugin() {
  return {
    name: 'qijenchen-ordered-module-graph',
    apply: 'build',
    async buildStart(options) {
      const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
      const entries = await Promise.all(Object.values(options.input).map((source) => this.resolve(source, undefined, { isEntry: true })))
      const seen = new Set()
      let level = entries
      while (level.length) {
        const unique = [...new Map(level.filter((r) => r && !r.external && !seen.has(r.id)).map((r) => [r.id, r])).values()].sort(byId)
        for (const { id } of unique) seen.add(id)
        const infos = await Promise.all(unique.map((resolution) => this.load({ ...resolution, resolveDependencies: true })))
        level = infos.flatMap((info) => [...info.importedIdResolutions, ...info.dynamicallyImportedIdResolutions])
      }
    },
  }
}
