/**
 * 照大約幾秒平分:重的先放、每次放進目前最輕的那一片(同 escape-and-focus-contract 的 shardOf)→ Map(東西 → 片號);每一個剛好在一片裡。
 * `load` = 各片本來就要花的秒數,放完會加上分到的。一樣重的照傳進來的順序放 —— 各片各自算,傳同一份就得到同一個分法。
 * 用在:瀏覽器閘的原始碼段(ds-source-rows.mjs)、夜間才跑的 harness 測試在 PR 上分格(run-nightly-harness-for-changes.mjs)。
 */
export function spreadBySeconds(items, seconds, load) {
  const picked = new Map()
  for (const item of [...items].sort((a, b) => seconds(b) - seconds(a))) {
    const k = load.indexOf(Math.min(...load))
    load[k] += seconds(item)
    picked.set(item, k)
  }
  return picked
}
