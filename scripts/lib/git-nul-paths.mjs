// git 列出來的檔名怎麼切成路徑的**唯一**住處(0.1.0-beta.168,BL-832)。
//
// git 列檔名預設一行一個,而且檔名有中文(或其他非 ASCII 字、引號、換行)時會印成帶引號的八進位跳脫(`"\344\270\231.tsx"`);
// `git status --porcelain` 連有空白的檔名也加引號。用換行切開拿到的就不是真的檔名:副檔名多一個引號、檔案打不開,那個檔悄悄不在檢查範圍裡(看起來是「沒有問題」)。
// 要拿檔名去比對或開檔的,git 一律帶 `-z`(檔名原樣、以 NUL 分隔),輸出交給這裡切;只看「有沒有東西」或只印給人看的不必。
//
// 為什麼獨立成一支、只放純函式:淺簽出的 CI job 會 import 到(理由同 git-output-cap.mjs 檔頭)。本檔不得 import 任何東西、不得跑 git。
// 兩面測試:scripts/tests/lib/test-git-path-at-rev.mjs(真 repo、檔名有中文與空白:不帶 -z 讀錯、帶 -z 讀對)。

/** `-z` 的輸出(ls-files / ls-tree --name-only / diff --name-only / grep -l …)→ 路徑清單。 */
export const splitNulPaths = (text) => String(text ?? '').split('\0').filter(Boolean)

/** `git status --porcelain -z` → 路徑清單(每筆 `XY <路徑>`;改名 / 複製的下一欄是舊路徑,不算在內)。 */
export function parseStatusPathsZ(text) {
  const paths = []
  const fields = splitNulPaths(text)
  for (let at = 0; at < fields.length; at += 1) {
    paths.push(fields[at].slice(3))
    if (/[RC]/.test(fields[at].slice(0, 2))) at += 1
  }
  return paths
}

/** `--name-status -z` 的欄位 → [{ status, path }](改名 / 複製取新路徑;status 只留第一個字母)。 */
export function parseNameStatusZ(text) {
  const rows = []
  const fields = splitNulPaths(text)
  for (let at = 0; at < fields.length;) {
    const status = fields[at].trim()
    const path = fields[at + (/^[RC]/.test(status) ? 2 : 1)]
    if (!/^[A-Z]\d*$/.test(status) || path === undefined) throw new Error(`git --name-status -z 的輸出讀不懂:${JSON.stringify(fields[at])}`)
    rows.push({ status: status[0], path })
    at += /^[RC]/.test(status) ? 3 : 2
  }
  return rows
}
