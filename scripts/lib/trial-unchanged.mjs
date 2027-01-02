// 試跑用,不收進正式版:照排程那條路問一次「有沒有變」,GitHub 照讀,只把「上次全綠」換成這個 commit 與一個真的舊 commit
import { changedSince, decide } from './platform-checks.mjs'
const { GITHUB_REPOSITORY: repository, GITHUB_TOKEN: token, GITHUB_SHA: now } = process.env
const jobs = ['macos-15', 'macos-15', 'windows-2025'].map((label) => ({ name: label, conclusion: 'success', labels: [label] }))
for (const head_sha of [now, '00936b9dddb5e1ef9ea575c9435f324242f09573']) {
  const read = async (path) => {
    const response = await fetch(`https://api.github.com/${path}`, { headers: { authorization: `Bearer ${token}` } })
    console.log(`讀 ${path.split('?')[0]}:HTTP ${response.status}`)
    await response.text()
    return /\/runs\?/.test(path) ? { workflow_runs: [{ id: 53252629449, head_branch: 'main', head_sha, html_url: '(試跑)' }] } : { jobs }
  }
  const from = Date.now()
  const out = await decide({ event: 'schedule', repository, runId: 1, read, changedSince })
  console.log(`${JSON.stringify(out)} ${Date.now() - from}ms`)
}
