// scripts/lib/package-skills.mjs — 產品裝的別的套件帶來的 AI 技能:在兩家的技能資料夾放「指路檔」(BL-1608)
//
// 產品在 governance/package-skills.json 寫一次套件名;本檔照名單看 node_modules/<套件>/skills/<名字>/SKILL.md,
// 替每個技能產生一個很短的 SKILL.md,內文只叫 AI 去讀套件裡的那一份。指路、不複製的理由:
//   - 套件單獨升級,AI 讀到的就是新內容;版本與內容已由 package-lock.json 的 integrity 鎖住,不鎖第二次。
//   - AI 載入的是我們產生的檔,套件那份只被當成文字讀:它開頭的 hooks、allowed-tools 與內文的「!`指令`」不會生效
//     (2027-01-01 Claude Code 2.1.358 實測;同一份檔直接放進技能資料夾,三種都會執行)。
// 名單外的套件不收:常用套件自己也帶技能(@reduxjs/toolkit、@tanstack/react-table、playwright-core …),全收會讓每次對話都載入無關的技能。
//
// 指路檔不進 git:夾裡放一個只有「*」的 .gitignore,連它自己一起忽略。setup:all 不准改動 git 看得到的檔,每個環境各自重生。
// 誰呼叫:npm run skills:refresh(直接跑本檔:只重生,不裝東西、不連網)、setup-governance(同一支函式)、sync-all(升級前收走、結束後重生)、
// governance-check 與 SessionStart(只讀:沒跟上就印那一行指令;SessionStart 跑本檔 --check)。
// 產品的 npm 一律 ignore-scripts,裝完套件不會自動跑任何東西;所以靠 AI 升完套件自己跑、或開工時看到提醒就跑(產品 AGENTS.md)。
// 出貨:受管的 scripts/lib/package-skills.mjs + fork corpus 的 consumer/lib/package-skills.mjs(已安裝的 checker 用);兩份同一來源。
import { createHash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

export const PACKAGE_SKILLS_PATH = 'governance/package-skills.json'
export const PACKAGE_SKILLS_RULE = 'GOV-SKILL-005'
const FORK_MANIFEST_PATH = 'node_modules/@qijenchen/design-system/ds-canonical/fork/manifest.json'
// npm 套件名(https://docs.npmjs.com/cli/v11/configuring-npm/package-json#name):小寫、可帶 @範圍/,不以點或底線開頭
const PACKAGE_NAME = /^(?:@[a-z0-9~-][a-z0-9._~-]*\/)?[a-z0-9~-][a-z0-9._~-]*$/
const SKILL_FOLDER = /^[A-Za-z0-9][A-Za-z0-9._-]*$/
// Agent Skills 規格(https://agentskills.io/specification):name 最多 64 字、description 最多 1024 字
// @value-source: packages/design-system/ds-canonical/templates/consumer-governance.md 「cut at 64 characters」
const MAX_NAME = 64
// @value-source: packages/design-system/ds-canonical/templates/consumer-governance.md 「descriptions at 1024」
const MAX_DESCRIPTION = 1024
const POINTER_FILES = ['.gitignore', 'SKILL.md']
const IGNORE_TEXT = '*\n'

const safeLstat = (path) => {
  try {
    return lstatSync(path)
  } catch {
    return null
  }
}
const isPlainFile = (path) => {
  const info = safeLstat(path)
  return Boolean(info?.isFile() && info.nlink === 1 && (info.mode & 0o111) === 0)
}

/** 讀名單。沒有這個檔 = 沒有(合法)。形狀封閉:{ "schemaVersion": 1, "packages": ["<套件名>", …] };有任何問題 → packages 回空、problems 說明。 */
export function readPackageSkillList(repo) {
  const path = join(resolve(repo), PACKAGE_SKILLS_PATH)
  if (!safeLstat(path)) return { present: false, packages: [], problems: [] }
  const broken = (...problems) => ({ present: true, packages: [], problems: problems.map((text) => `${PACKAGE_SKILLS_PATH} ${text}`) })
  if (!isPlainFile(path)) return broken('must be one regular non-executable file')
  let value
  try {
    value = JSON.parse(readFileSync(path, 'utf8'))
  } catch (error) {
    // Node 的訊息有的不帶行號(例:檔案提早結束)→ 補最後一行
    const where = /line \d+/.test(error.message) ? '' : ` (line ${readFileSync(path, 'utf8').trimEnd().split('\n').length})`
    return broken(`is not valid JSON:${error.message}${where}`)
  }
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).sort().join() !== 'packages,schemaVersion' || value.schemaVersion !== 1 || !Array.isArray(value.packages)) {
    return broken('must be exactly { "schemaVersion": 1, "packages": ["<npm package name>", …] }')
  }
  const wrong = value.packages.filter((name) => typeof name !== 'string' || name.length > 214 || !PACKAGE_NAME.test(name))
  if (wrong.length) return broken(`packages must be npm package names, without a version:${wrong.map((name) => JSON.stringify(name)).join(', ')}`)
  return { present: true, packages: [...new Set(value.packages)].sort(), problems: [] }
}

/**
 * 套件寫的說明變成載入時不可能執行、也不可能多開欄位的一行字。JSON 引號不夠:Claude Code 2.1.358 把說明裡的「---」當成開頭欄位結束,
 * 後面就是內文,「!`指令`」真的會跑(2027-01-01 實測)。所以:反引號拿掉(組不出 !`…` 與 ```! 區塊)、連續的「-」收成一個、換行與看不見的字換成空白。
 * 順序有意義:看不見的字先換掉,夾在兩個「-」中間才不會躲過。
 */
export const plainDescription = (value) => [...value.replace(/[\p{C}\p{Z}\s]+/gu, ' ').replaceAll('`', '').replace(/-{2,}/g, '-').trim()].slice(0, MAX_DESCRIPTION).join('').trim()

/** SKILL.md 開頭欄位的 description,攤成一行純文字。只讀這一欄;讀不出來回空字串。 */
export function skillDescription(text) {
  const head = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(text)?.[1]
  const lines = head?.split(/\r?\n/) ?? []
  const at = lines.findIndex((line) => /^description[ \t]*:/.test(line))
  if (at < 0) return ''
  let value = lines[at].replace(/^description[ \t]*:[ \t]*/, '')
  for (const line of lines.slice(at + 1)) {
    if (/^\S/.test(line)) break
    value += `\n${line.trim()}`
  }
  value = value.trim()
  if (value.startsWith("'")) value = value.replace(/^'((?:[^']|'')*)'[\s\S]*$/, '$1').replaceAll("''", "'")
  else if (value.startsWith('"')) {
    const quoted = /^"(?:[^"\\]|\\[\s\S])*"/.exec(value)?.[0]
    try {
      value = JSON.parse(quoted.replace(/\n/g, ' '))
    } catch {
      value = value.replace(/^"|"$/g, '')
    }
  } else value = /^[|>]/.test(value) ? value.replace(/^[|>][-+0-9]*[ \t]*(?=\n|$)/, '') : value.replace(/[ \t]#.*$/gm, '')
  return plainDescription(value)
}

/** 指路檔全文。改這段字時,isSkillPointer 要繼續認得改之前的寫法:別人的副本裡還留著舊的那幾個。description 先過 plainDescription,再用 JSON 字串寫(也是合法的 YAML 雙引號字串)。 */
export function skillPointerText({ name, description, source }) {
  return `---
name: ${name}
description: ${JSON.stringify(description)}
---

From the repository root, use the Read tool on \`${source}\` and follow it.
Paths inside it are relative to that file's folder. If the file is missing, run \`npm run skills:refresh\` yourself and use the updated skill list; do not guess.
`
}

const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
/** 技能名只由自己的完整套件名(含範圍)與技能夾名推,加減別的套件都不變:@example/ios-components 的 build-screen → example-ios-components-build-screen。 */
function pointerName(packageName, skill) {
  const base = slug(packageName.split('/').pop())
  const own = slug(skill)
  const rest = own === base ? '' : own.startsWith(`${base}-`) ? own.slice(base.length + 1) : own
  const full = [slug(packageName), rest].filter(Boolean).join('-')
  return full.length > MAX_NAME ? hashedName(full, packageName, skill) : full
}
/** 太長,或化成英數後剛好跟別的一樣(例:@a/b 與 a-b)→ 尾巴加自己的雜湊。撞到的每一個都加:同一個名字永遠不會改指到別的套件。 */
const hashedName = (name, packageName, skill) => `${name.slice(0, MAX_NAME - 9).replace(/-+$/, '')}-${createHash('sha256').update(`${packageName}/${skill}`).digest('hex').slice(0, 8)}`

/** 名單 + 裝著的套件 → 應該有哪些指路檔。reserved = 設計系統自己的技能名。 */
export function expectedSkillPointers(repo, packages, reserved = []) {
  const root = resolve(repo)
  const found = []
  const notices = []
  for (const packageName of packages) {
    const home = join(root, 'node_modules', packageName)
    if (!existsSync(home)) {
      notices.push(`${packageName} is listed in ${PACKAGE_SKILLS_PATH} but is not installed`)
      continue
    }
    const inside = realpathSync(home) + sep
    const folder = join(home, 'skills')
    const before = found.length
    for (const skill of existsSync(folder) && statSync(folder).isDirectory() ? readdirSync(folder).sort() : []) {
      const file = join(folder, skill, 'SKILL.md')
      // 走出這個套件的連結、不是一般檔、名字帶特殊字元 → 不是這個套件的技能
      if (!SKILL_FOLDER.test(skill) || !existsSync(file) || !realpathSync(file).startsWith(inside) || !lstatSync(realpathSync(file)).isFile()) continue
      found.push({ packageName, skill, file, name: pointerName(packageName, skill) })
    }
    if (found.length === before) notices.push(`${packageName} is listed in ${PACKAGE_SKILLS_PATH} but ships no skills/<name>/SKILL.md`)
  }
  const pointers = new Map()
  for (const { packageName, skill, file, name: short } of found) {
    const shared = reserved.includes(short) || found.filter((other) => other.name === short).length > 1
    const name = shared ? hashedName(short, packageName, skill) : short
    pointers.set(name, skillPointerText({
      name,
      description: skillDescription(readFileSync(file, 'utf8')) || plainDescription(`${skill} (from ${packageName})`),
      source: `node_modules/${packageName}/skills/${skill}/SKILL.md`,
    }))
  }
  return { pointers, notices }
}

/** 這個資料夾是不是本檔產生的指路檔:只有那兩個檔,而且內容逐字等於照它自己的三個值重做一次的結果。 */
export function isSkillPointer(directory) {
  const info = safeLstat(directory)
  if (!info?.isDirectory() || readdirSync(directory).sort().join() !== POINTER_FILES.join()) return false
  if (!POINTER_FILES.every((name) => isPlainFile(join(directory, name)))) return false
  if (readFileSync(join(directory, '.gitignore'), 'utf8') !== IGNORE_TEXT) return false
  const text = readFileSync(join(directory, 'SKILL.md'), 'utf8')
  const [, name, description, packageName, skill] = /^---\nname: (.+)\ndescription: (".*")\n---\n\nFrom the repository root, use the Read tool on `node_modules\/((?:@[^/`]+\/)?[^/`]+)\/skills\/([^/`]+)\/SKILL\.md` /.exec(text) ?? []
  if (!name || name !== directory.split(sep).pop() || !PACKAGE_NAME.test(packageName) || !SKILL_FOLDER.test(skill)) return false
  try {
    // 說明要是清過的字:自己編一份說明帶指令的指路檔也不認
    const plain = JSON.parse(description)
    return plain === plainDescription(plain) && text === skillPointerText({ name, description: plain, source: `node_modules/${packageName}/skills/${skill}/SKILL.md` })
  } catch {
    return false
  }
}

/** 裝著的設計系統宣告的技能資料夾(每家一個)與它自己的技能名。讀不到 → 沒有。 */
export function skillSurfaces(repo) {
  let surfaces
  try {
    surfaces = Object.values(JSON.parse(readFileSync(join(resolve(repo), FORK_MANIFEST_PATH), 'utf8')).providerSurfaces ?? {})
  } catch {
    return { destinations: [], reserved: [] }
  }
  const used = surfaces.filter((surface) => surface?.generated && typeof surface.skillDestination === 'string')
  return {
    destinations: [...new Set(used.map((surface) => surface.skillDestination))].sort(),
    reserved: [...new Set(used.flatMap((surface) => surface.skills ?? []))].sort(),
  }
}

/** 技能資料夾要整條路徑都是真的資料夾(不是連結)才碰。 */
function realDirectory(repo, destination) {
  let path = resolve(repo)
  for (const part of destination.split('/')) {
    if (!part || part === '.' || part === '..') return null
    path = join(path, part)
    if (!safeLstat(path)?.isDirectory()) return null
  }
  return path
}
/**
 * 本檔寫的夾,不論有沒有被改過或只寫到一半:只有那兩個檔、.gitignore 是我們那一份,SKILL.md(有的話)還指到 node_modules 的技能。
 * 重生與收走用這一支,才修得回來;檢查放不放行只看逐字相等的 isSkillPointer。 */
function isOurFolder(directory, expected = false) {
  if (!safeLstat(directory)?.isDirectory()) return false
  const files = readdirSync(directory)
  if (!files.length) return expected
  if (!files.every((name) => POINTER_FILES.includes(name) && isPlainFile(join(directory, name))) || !files.includes('.gitignore') || readFileSync(join(directory, '.gitignore'), 'utf8') !== IGNORE_TEXT) return false
  return expected || !files.includes('SKILL.md') || readFileSync(join(directory, 'SKILL.md'), 'utf8').includes('use the Read tool on `node_modules/')
}
const pointerText = (directory) => (existsSync(join(directory, 'SKILL.md')) ? readFileSync(join(directory, 'SKILL.md'), 'utf8') : '')
const pointersIn = (directory, pointers) => readdirSync(directory).filter((name) => isOurFolder(join(directory, name), pointers?.has(name)))

/** 收走本檔產生的全部指路檔,被改過的也收(別的檔一個都不碰)。回收走幾個。 */
export function withdrawSkillPointers(repo, { destinations } = skillSurfaces(repo)) {
  let count = 0
  for (const destination of destinations) {
    const directory = realDirectory(repo, destination)
    for (const name of directory ? pointersIn(directory) : []) {
      rmSync(join(directory, name), { recursive: true })
      count += 1
    }
  }
  return count
}

/**
 * 重生指路檔:照名單與裝著的套件寫齊,不再需要的刪掉。沒有名單又沒有舊的指路檔 → 什麼都不做。
 * 自己產生的夾被改過或只寫到一半 → 重寫回來。同名的夾裡有別人的檔 → 不覆蓋,講出是哪一夾(governance-check 照舊以 GOV-SKILL-004 擋它)。
 */
export function refreshSkillPointers(repo, surfaces = skillSurfaces(repo)) {
  const list = readPackageSkillList(repo)
  const { pointers, notices } = expectedSkillPointers(repo, list.packages, surfaces.reserved)
  const kept = []
  let changed = false
  // 名單寫壞時不動現有的:先讓檢查講出哪裡壞了
  for (const destination of list.problems.length ? [] : surfaces.destinations) {
    const directory = realDirectory(repo, destination)
    if (!directory) continue
    for (const name of pointersIn(directory, pointers).filter((name) => pointerText(join(directory, name)) !== pointers.get(name))) {
      rmSync(join(directory, name), { recursive: true })
      changed = true
    }
    for (const [name, text] of pointers) {
      if (safeLstat(join(directory, name))) {
        if (!isSkillPointer(join(directory, name))) kept.push(`${destination}/${name}`)
        continue
      }
      mkdirSync(join(directory, name))
      writeFileSync(join(directory, name, '.gitignore'), IGNORE_TEXT, { mode: 0o644 })
      writeFileSync(join(directory, name, 'SKILL.md'), text, { mode: 0o644 })
      changed = true
    }
  }
  const blocked = kept.map((path) => `${path} holds files this command did not write, so it was left alone: move them elsewhere, then run npm run skills:refresh again`)
  return { present: list.present, names: [...pointers.keys()], notices: [...list.problems, ...notices, ...blocked], changed }
}

/** governance-check 的提醒(不擋):哪個套件沒裝或沒帶技能、指路檔有沒有跟上。 */
export function skillPointerNotices(repo, surfaces = skillSurfaces(repo)) {
  const list = readPackageSkillList(repo)
  const { pointers, notices } = expectedSkillPointers(repo, list.packages, surfaces.reserved)
  const stale = surfaces.destinations.some((destination) => {
    const directory = realDirectory(repo, destination)
    const present = directory ? pointersIn(directory, pointers) : []
    return present.length !== pointers.size || present.some((name) => pointerText(join(directory, name)) !== pointers.get(name))
  })
  return stale ? [...notices, 'the skills of the listed packages changed, or this checkout has not generated them yet: run npm run skills:refresh (no install, no network; an agent runs it without asking)'] : notices
}

// 直接跑(npm run skills:refresh):重生並印結果;--check 只讀,沒跟上才印。出貨檔不 import 沒出貨的 direct-run.mjs,判法相同(兩邊 realpath 後比)。
const invokedDirectly = (() => {
  try {
    return realpathSync(resolve(process.argv[1])) === realpathSync(fileURLToPath(import.meta.url))
  } catch {
    return false
  }
})()
if (invokedDirectly) {
  const checkOnly = process.argv[2] === '--check'
  const repo = resolve(process.argv[checkOnly ? 3 : 2] ?? '.')
  if (checkOnly) for (const notice of skillPointerNotices(repo)) console.log(`${PACKAGE_SKILLS_RULE}: ${notice}`)
  else {
    const { names, notices, changed } = refreshSkillPointers(repo)
    for (const notice of notices) console.log(`${PACKAGE_SKILLS_RULE}: ${notice}`)
    console.log(`package skills ${changed ? 'updated' : 'already up to date'}:${names.join(', ') || 'none'}`)
  }
}
