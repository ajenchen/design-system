// @value-source 的驗證歸屬(一處定義,gate-reachability-invariant 與 owner-claims-invariant 共讀):
//   在這個範圍內的檔,`@value-source:` 的「那一句」由 gate-reachability 的門檻掃描逐字驗(行號只供人看、不比),
//   owner-claims C6 因此整條不掃那一行;範圍外的檔 gate-reachability 不讀,C6 照舊驗(行號位移 / 引文對不上)。
//   範圍 = 名字像閘、不是 test- 的 scripts/ 腳本(任何子資料夾)+ scripts/lib 的 .mjs。
export const GATE_LIKE = /invariant|probe|audit|check|^test-|^verify-|gate/
export const GATE_SCRIPT_LIKE = (basename) => GATE_LIKE.test(basename) && !basename.startsWith('test-')
export function valueSourceScannedByReachability(relPath) {
  if (!/^scripts\/.+\.mjs$/.test(relPath)) return false
  const parts = relPath.split('/')
  const base = parts[parts.length - 1]
  return (parts.length === 3 && parts[1] === 'lib') || GATE_SCRIPT_LIKE(base)
}
