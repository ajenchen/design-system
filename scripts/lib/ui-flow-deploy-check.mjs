// @implements packages/design-system/ds-canonical/references/engineering-check-rules.md#畫面基準與預覽 「把預覽連結交給 user 前,標了流程畫布的範例每一則都要拿得到連線檔與第一張縮圖;一則都沒有也算沒驗到。」
// 公開站的流程畫布開得出來嗎(2026-12-24):畫布讀 ui-flow/<story id>/anchors.json 與 *.thumb.webp,這些檔由建置後的取景產生。
// 那一步沒跑時 Storybook 照樣建得成、頁面照樣開,只有畫布是破圖 —— 所以要讀線上的檔本身,不看建置成不成功。
// 判內容不判狀態碼:站台可能對不存在的路徑回 200 的 HTML。

/** @param {(path: string) => Buffer} get 讀站上一個檔的內容;讀不到就丟錯 */
export function checkUiFlow(get) {
  const problems = []
  let entries
  try { entries = JSON.parse(get('index.json')).entries } catch (error) { return { stories: [], problems: [`讀不到 index.json:${error.message}`] } }
  const stories = Object.values(entries ?? {}).filter((e) => e.type === 'story' && e.tags?.includes('ui-flow')).map((e) => e.id)
  if (!stories.length) problems.push('站上沒有任何標記 ui-flow 的範例 —— 一則都沒驗到')
  for (const id of stories) {
    const dir = `ui-flow/${id}/`
    try {
      const images = Object.keys(JSON.parse(get(dir + 'anchors.json')).images ?? {})
      if (!images.length) throw new Error('anchors.json 沒有列任何畫面')
      const thumb = get(dir + images[0] + '.thumb.webp')
      if (thumb.subarray(0, 4).toString('latin1') !== 'RIFF' || thumb.subarray(8, 12).toString('latin1') !== 'WEBP') throw new Error(`${images[0]}.thumb.webp 不是 webp 圖`)
    } catch (error) {
      problems.push(`${id}:${error.message}`)
    }
  }
  return { stories, problems }
}
