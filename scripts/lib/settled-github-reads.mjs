/**
 * 已經定案的 GitHub 讀回,讀過就沿用(防線健康、推送前預看與 release:auto 合併前同一條路;呼叫端 = release-orchestrator.mjs withGitHubReadBudget)。
 *
 * 為什麼:防線健康每次重讀最近幾百輪 CI 的 job 清單,每輪一百多個 job。其中幾輪 GitHub 穩定回 502、每次約 10 秒;照原本的重試,
 * 同一個網址讀 4 次、換小一點的頁再 4 次,別的段落再來一遍,推送前那一支卡超過 8 分鐘。跑完的那一次不會再變,沒有理由重讀。
 *
 * 存什麼(只有不會再變的):
 *   - 一輪 CI 某一次嘗試的 job 清單:run 已跑完(run 清單說 completed)、清單讀全、每個 job 都跑完(jobListProblem 為 null)、
 *     而且嘗試次數對得上才存。鍵 = run id + 嘗試次數:重跑過的 run 換一個鍵,不會拿到舊的那一次。
 *   - 某個 40 碼 commit 的檔案內容(contents API;內容照 git blob 存一份)。
 * 不存:run 清單、還在跑的、讀不到或不完整的 —— 讀不到永遠是讀不到,下次重讀;存檔壞了當成沒存過。
 * 判定一行都不在這裡:回傳形狀同 githubBatch,呼叫端照舊用 jobListProblem 判。
 */
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'
import { jobListProblem, readJobPages } from './defense-health.mjs'

/** 最多留幾份(一次讀回最多約 300 輪;超過時丟最久沒用到的) */
export const SETTLED_READS_KEEP = 2000
/** job 清單每頁幾筆,由大到小:一頁太大時 GitHub 會固定回 5xx,同一個網址再讀不會好,換小一點的頁(BL-531) */
export const JOB_LIST_PAGE_SIZES = Object.freeze([100, 50, 25])

const parse = (text) => { try { return JSON.parse(text) } catch { return null } }

/** 存放處(一個資料夾,一份一檔)。讀寫失敗都不丟錯:沒有存放處只是多讀幾次。 */
export function settledReadStore(dir, { keep = SETTLED_READS_KEEP } = {}) {
  const at = (key) => join(dir, `${createHash('sha256').update(key).digest('hex').slice(0, 40)}.json.gz`)
  return {
    get(key) {
      try {
        const entry = JSON.parse(gunzipSync(readFileSync(at(key))).toString('utf8'))
        if (entry.key !== key) return null
        try { utimesSync(at(key), new Date(), new Date()) } catch { /* 只影響淘汰順序 */ }
        return entry.body
      } catch { return null }
    },
    set(key, body) {
      try {
        mkdirSync(dir, { recursive: true, mode: 0o700 })
        const temporary = `${at(key)}.${process.pid}.tmp`
        writeFileSync(temporary, gzipSync(JSON.stringify({ key, body })), { mode: 0o600 })
        renameSync(temporary, at(key))
      } catch { /* 存不了就下次再讀 */ }
    },
    prune() {
      try {
        const files = readdirSync(dir).filter((name) => name.endsWith('.json.gz'))
        if (files.length <= keep) return
        const aged = files.map((name) => ({ name, at: statSync(join(dir, name)).mtimeMs })).sort((left, right) => right.at - left.at)
        for (const { name } of aged.slice(keep)) rmSync(join(dir, name), { force: true })
      } catch { /* 同上 */ }
    },
  }
}

/** 一個網址是不是整份的 job 清單 / 固定在某個 commit 的檔案;都不是 → null(照常直接讀) */
function settledTarget(path) {
  const jobs = /^\/?repos\/([^/]+\/[^/]+)\/actions\/runs\/(\d+)(?:\/attempts\/(\d+))?\/jobs(?:\?(.*))?$/.exec(path)
  if (jobs && !/(?:^|&)page=/.test(jobs[4] ?? '') && !/(?:^|&)filter=(?!latest(?:&|$))/.test(jobs[4] ?? '')) return { kind: 'jobs', repository: jobs[1], runId: jobs[2], attempt: jobs[3] ? Number(jobs[3]) : null }
  if (/^\/?repos\/[^/]+\/[^/]+\/contents\/[^?]+\?ref=[0-9a-f]{40}$/.test(path)) return { kind: 'contents' }
  return null
}

const withPageSize = (path, size) => (/[?&]per_page=\d+/.test(path) ? path.replace(/([?&]per_page=)\d+/, `$1${size}`) : `${path}${path.includes('?') ? '&' : '?'}per_page=${size}`)

/**
 * 包一層 githubBatch。同一個實例裡,讀不到的 job 清單也記住(不同段落再問同一輪,直接照實回「讀不到」,不再等一遍)。
 *   batch(paths, { jobs })  真的去讀;jobs: true = job 清單(傳輸端對 5xx 不再重讀同一個網址,由這裡換小一點的頁)
 *   note(line)              印給人看的進度
 */
export function settledReads(batch, { store, note = () => {} }) {
  const latestAttempt = new Map() // run id → 跑完的那一次是第幾次嘗試(只從 run 清單學)
  const unread = new Map() // 鍵 → { runId, response, problem }
  const learn = (response) => {
    const runs = response?.ok ? parse(response.text)?.workflow_runs : null
    for (const run of Array.isArray(runs) ? runs : []) {
      if (run?.status === 'completed' && Number.isInteger(run.run_attempt)) latestAttempt.set(String(run.id), run.run_attempt)
      else if (run?.id !== undefined) latestAttempt.delete(String(run.id))
    }
  }
  const keyOf = (target, path) => {
    if (target?.kind === 'contents') return `contents ${path.replace(/^\//, '')}`
    if (target?.kind !== 'jobs') return null
    const latest = latestAttempt.get(target.runId)
    // 不知道跑完沒有、或問的那一次比清單上的還新 → 不當成定案
    if (latest === undefined || (target.attempt ?? latest) > latest) return null
    return `jobs ${target.repository} ${target.runId} ${target.attempt ?? latest}`
  }
  const ok = (body) => ({ code: 200, ok: true, text: JSON.stringify(body) })

  const readContents = (key) => {
    const pointer = store.get(key)
    const body = pointer?.blob ? store.get(`blob ${pointer.blob}`) : null
    return body ? ok(body) : null
  }
  const saveContents = (key, response) => {
    const body = response?.ok ? parse(response.text) : null
    if (body?.encoding !== 'base64' || typeof body.content !== 'string' || !/^[0-9a-f]{40}$/.test(body.sha ?? '')) return
    // 照 git 的算法驗 blob:收到一半的內容不存
    const bytes = Buffer.from(body.content, 'base64')
    if (createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex') !== body.sha) return
    if (!store.get(`blob ${body.sha}`)) store.set(`blob ${body.sha}`, { encoding: body.encoding, content: body.content, sha: body.sha })
    store.set(key, { blob: body.sha })
  }
  const readJobs = (key, runId) => {
    const body = store.get(key)
    const response = body ? ok(body) : null
    return response && jobListProblem(response, runId) === null ? response : null
  }
  const saveJobs = (key, runId, response) => {
    if (jobListProblem(response, runId) !== null) return
    const body = parse(response.text)
    // 空清單、或清單裡有更新的一次嘗試(讀的當下又重跑了)→ 不是這一次的定案
    const attempt = Number(key.split(' ').at(-1))
    if (!body.jobs.length || !Number.isInteger(body.total_count) || body.jobs.some((job) => Number.isInteger(job.run_attempt) && job.run_attempt > attempt)) return
    store.set(key, body)
  }

  const read = (paths) => {
    const results = new Array(paths.length)
    const direct = []
    const jobs = []
    let reused = 0
    paths.forEach((path, index) => {
      const target = settledTarget(path)
      const key = keyOf(target, path)
      const hit = key === null ? null : target.kind === 'contents' ? readContents(key) : readJobs(key, target.runId)
      if (hit) { results[index] = hit; reused += target.kind === 'jobs' ? 1 : 0 }
      else if (key !== null && unread.has(key)) results[index] = unread.get(key).response
      else if (key !== null && target.kind === 'jobs') jobs.push({ index, path, key, runId: target.runId })
      else direct.push({ index, path, key })
    })
    if (direct.length) {
      batch(direct.map((item) => item.path)).forEach((response, at) => {
        const { index, key } = direct[at]
        results[index] = response
        learn(response)
        if (key !== null) saveContents(key, response)
      })
    }
    if (jobs.length) {
      note(`最近的檢查紀錄:${reused} 輪沿用讀過的,現在讀 ${jobs.length} 輪`)
      let left = jobs
      for (const size of JOB_LIST_PAGE_SIZES) {
        const responses = readJobPages(left.map((item) => withPageSize(item.path, size)), (wanted) => batch(wanted, { jobs: true }), { retries: 0 })
        responses.forEach((response, at) => { results[left[at].index] = response; saveJobs(left[at].key, left[at].runId, response) })
        // 換小一點的頁只救得了「回應太大」(5xx)與「讀到一半」;權限、找不到、時間到(code 0)都不再讀
        left = left.filter((item) => { const response = results[item.index]; return response?.ok ? jobListProblem(response, item.runId) !== null : response?.code >= 500 })
        if (!left.length) break
      }
      for (const item of jobs) {
        const problem = jobListProblem(results[item.index], item.runId)
        if (problem) unread.set(item.key, { runId: item.runId, response: results[item.index], problem })
      }
      store.prune()
    }
    return results
  }
  return { read, unread: () => [...unread.values()].map(({ runId, problem }) => ({ runId, problem })) }
}
