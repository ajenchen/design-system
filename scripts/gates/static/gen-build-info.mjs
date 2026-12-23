#!/usr/bin/env node
/**
 * 把「這份 storybook 是從哪個 commit build 出來的」寫進產物(2026-09-11)。
 *
 * @gate-contract
 *   保證: 產物裡的 build-info.json 寫的是被建置那棵樹自己的 commit、當時沒提交的檔、每個檔的大小與整份清單的 sha256
 *   紅: 建置目錄不在或寫不進去 → 非零結束,建置停在這一步;之後少一個檔或大小不同,由讀它的 storybook-static-snapshot.mjs 判儀器失效
 *   綠: 建完的目錄必綠;test-storybook-static-snapshot.mjs 用本檔產生夾具,完整的放行、弄壞的拒絕
 *
 * 為什麼:2026-09-11 user 回報「預覽還是很卡」,查出來那份 Netlify 預覽**落後兩個 commit**
 * (`tag` chunk 裡量測快取的 `loadingdone` 出現 0 次)—— 他看的根本不是我修過的東西,而我當時
 * 沒有任何機械方法可以確認。chunk 檔名的 hash 不能當身分:同一份原始碼在不同環境 build 出來的
 * hash 不一樣(本機 `data-table-BIu-rWB0.js` vs 預覽 `data-table-ut_k40x6.js`)。
 *
 * 所以在產物裡放一個 `build-info.json`,`scripts/tools/verify-preview-head.mjs` 用它一句話回答
 * 「線上那份是不是我這個 commit」。
 *
 * **檔案清單(2026-09-25)**:另寫 `manifest` —— 建置裡每個檔的相對路徑與位元組數,加整份清單的 sha256。
 * 理由:build-info.json「存在且沒變」只證明「沒人正在重建」,證明不了「檔還是建完時那些檔」;同一天本機的
 * storybook-static 被雲端同步截成 0 位元組的 chunk,標記卻完好。瀏覽器閘的快照
 *(scripts/lib/storybook-static-snapshot.mjs)據此逐檔核對,缺檔 / 大小不符以「儀器失效」拒絕。
 * 清單的格式與核對是同一支 lib 的兩半(buildFileManifest / verifyBuildManifest),不在這裡另寫一份。
 * 本檔是 `npm run build-storybook` 的**最後一步**:清單必須在所有會寫進輸出目錄的步驟之後才算。
 *
 * **建置當時的未提交改動(2026-12-14,BL-499)**:另寫 `dirty` —— 這棵樹當時跟 commit 不同的檔(repo 相對路徑;讀不到 = null)。
 * 新鮮度守衛(scripts/lib/launch-browser.mjs requireFreshStorybookBuild)以「commit = HEAD」判新舊,不再單看 mtime
 *(CI 的瀏覽器 job 改從共用 artifact 取建置,下載後的 mtime 證明不了它是哪個 commit 建的);commit 相同時只有兩邊任一邊
 * 有未提交改動的檔要比時間 —— 建置時改過、之後又改回去的檔也算在內。解析與 git status 指令是 storybook-static-snapshot.mjs
 * uncommittedPaths(寫入端與核對端同一份)。
 *
 *   node scripts/gates/static/gen-build-info.mjs               # 寫 storybook-static/build-info.json
 *   node scripts/gates/static/gen-build-info.mjs --dir=<建置>   # 寫別的建置目錄(測試 / 參考建置用)
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildFileManifest, uncommittedPaths } from '../../lib/storybook-static-snapshot.mjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const dirArg = process.argv.find((a) => a.startsWith('--dir='))?.slice('--dir='.length)
const OUT_DIR = dirArg ? resolve(dirArg) : join(REPO, 'storybook-static')
// commit = **這棵被建置的樹自己的 HEAD**(REPO 是本檔所在的簽出 / worktree),`GITHUB_SHA` 只在 git 問不到時才用。
// 2026-12-05(BL-261,0.1.0-beta.160):原本先取 GITHUB_SHA —— 那是「觸發這次 workflow 的 commit」,只在建置發生在 workflow
// 主簽出時剛好等於被建的樹(M37 代理)。CI 的參考建置在 `git worktree add tmp/ref-src origin/main` 裡建,GITHUB_SHA 仍是 PR 的
// 合併提交 → 參考建置被記成合併提交,DataTable 基準閘(build-info.commit 必須 = 合併基底)六片開跑即 INSTRUMENT-FAIL。
// 主簽出裡兩者相同(pull_request 的 HEAD 就是合併提交),所以主簽出的建置記錄不變。對照組:scripts/tests/lib/test-storybook-static-snapshot.mjs。
const sha = (() => { try { return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: REPO, encoding: 'utf8' }).trim() } catch { return null } })()
  ?? process.env.GITHUB_SHA ?? null
// 版本 SSOT 在 DS 套件,不是 repo root(root 是 0.0.0 的 workspace 容器)
const version = (() => { try { return JSON.parse(readFileSync(join(REPO, 'packages/design-system/package.json'), 'utf8')).version ?? null } catch { return null } })()
const manifest = buildFileManifest(OUT_DIR)
const out = join(OUT_DIR, 'build-info.json')
// 先記建置時間再問 git:git status 之後才改的檔,時間一定晚於 builtAt(不會被當成建置當時就有的內容)
const builtAt = new Date().toISOString()
const dirty = sha ? uncommittedPaths(REPO) : null
writeFileSync(out, JSON.stringify({ commit: sha, version, builtAt, dirty, manifest }, null, 2))
console.log(`✓ build-info.json:commit=${sha?.slice(0, 8) ?? '(無)'} 未提交=${dirty ? `${dirty.length} 個檔` : '(讀不到)'} version=${version ?? '(無)'} 檔案清單=${manifest.fileCount} 檔 / ${manifest.totalBytes} 位元組 / sha256 ${manifest.sha256.slice(0, 12)}`)
