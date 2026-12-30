/**
 * 發布前核對:發布標籤直接指到哪一個 commit,而且讀的這段時間標籤沒有被移走。
 * npm 發布(scripts/tools/release-npm-publish.mjs,用 fetch 讀)與 GitHub Release(scripts/tools/release-github-release.mjs,用 gh 讀)同一套判法:
 * 這裡只決定讀哪幾個 API 路徑、讀回來怎麼判;`yield` 出路徑,由呼叫端各自讀(一個同步、一個非同步)再送回來。
 */
const OBJECT_ID = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/

export function* releaseTagCommitSteps(repository, tag) {
  const path = `repos/${repository}/git/ref/tags/${tag.split('/').map(encodeURIComponent).join('/')}`
  const reference = yield path
  let commit
  if (reference?.object?.type === 'commit') {
    commit = reference.object.sha
  } else if (reference?.object?.type === 'tag' && OBJECT_ID.test(reference.object.sha || '')) {
    const tagObject = yield `repos/${repository}/git/tags/${reference.object.sha}`
    if (tagObject?.tag !== tag || tagObject?.object?.type !== 'commit') {
      throw new Error(`release tag ${tag} does not directly target a commit`)
    }
    commit = tagObject.object.sha
  } else {
    throw new Error(`release tag ${tag} has an unsupported Git object type`)
  }
  const confirmed = yield path
  if (confirmed?.object?.type !== reference.object.type || confirmed?.object?.sha !== reference.object.sha) {
    throw new Error(`release tag ${tag} moved during remote verification`)
  }
  if (!OBJECT_ID.test(commit || '')) throw new Error(`release tag ${tag} did not resolve to a full commit ID`)
  return commit
}
