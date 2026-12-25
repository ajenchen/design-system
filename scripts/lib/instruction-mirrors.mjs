// 指示檔鏡像的核對(來源、目的都要是一般檔、一路上沒有符號連結,內容與權限一致)。只讀不寫:
// 寫入是 canonical-sync-transaction.mjs 的一個交易,寫完用這裡核對一次。
import { lstatSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  assertNoSymlinkPath,
  canonicalRepositoryRoot,
  normalizeRepositoryRelative,
  pathEntryExists,
} from '../refresh-fork-launchers.mjs'

function inventory(repositoryRoot, mirrors) {
  const root = canonicalRepositoryRoot(repositoryRoot)
  const rows = []
  for (const [sourceRelative, targetRelative] of mirrors) {
    const sourceRel = normalizeRepositoryRelative(sourceRelative, 'instruction mirror source')
    const targetRel = normalizeRepositoryRelative(targetRelative, 'instruction mirror target')
    const source = join(root, sourceRel)
    const target = join(root, targetRel)
    assertNoSymlinkPath(root, source, `instruction mirror source ${sourceRel}`, { allowMissing: false })
    const sourceInfo = lstatSync(source)
    if (!sourceInfo.isFile() || sourceInfo.isSymbolicLink()) throw new Error(`instruction mirror source must be a regular non-symlink file:${sourceRel}`)
    assertNoSymlinkPath(root, target, `instruction mirror target ${targetRel}`)
    if (pathEntryExists(target)) {
      const targetInfo = lstatSync(target)
      if (!targetInfo.isFile() || targetInfo.isSymbolicLink()) throw new Error(`instruction mirror target must be a regular non-symlink file:${targetRel}`)
    }
    rows.push({
      sourceRel,
      targetRel,
      source,
      target,
      content: readFileSync(source),
      mode: sourceInfo.mode & 0o777,
    })
  }
  return { root, rows }
}

export function checkInstructionMirrors(repositoryRoot, mirrors) {
  const { rows } = inventory(repositoryRoot, mirrors)
  const drift = []
  for (const row of rows) {
    if (!pathEntryExists(row.target)) drift.push({ source: row.sourceRel, target: row.targetRel, kind: 'missing' })
    else if (!readFileSync(row.target).equals(row.content)) drift.push({ source: row.sourceRel, target: row.targetRel, kind: 'content' })
    else if ((lstatSync(row.target).mode & 0o777) !== row.mode) drift.push({ source: row.sourceRel, target: row.targetRel, kind: 'mode' })
  }
  return { rows, drift }
}
