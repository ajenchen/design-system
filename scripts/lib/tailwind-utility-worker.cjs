'use strict';

/**
 * tailwind-utility.cjs 的 worker 端(BL-431:與它一起住 scripts/lib、隨 @qijenchen/design-system 的 ds-canonical/fork/consumer/lib 出貨):在獨立執行緒裡載入「消費者建置用的同一個 Tailwind 編譯器」與 DS 主題,
 * 回答「這個 class 寫下去,Tailwind 產不產生得出樣式」。
 *
 * 為什麼要 worker:Tailwind v4 的載入是非同步的(讀 CSS、解析 @import),ESLint 規則是同步的。
 * 主執行緒用 Atomics.wait 等這裡算完(tailwind-utility.cjs 的 getOracle),跟 synckit 同一個做法,但只用 Node 內建模組。
 *
 * 編譯器從哪裡來(跟消費者的建置同一份):
 *   1. 專案根(ESLint 的 cwd)解析得到的 `@tailwindcss/node`(@tailwindcss/vite、@tailwindcss/postcss 建置時用的就是它);
 *   2. 專案根解析不到時,改從 `@tailwindcss/vite` / `@tailwindcss/postcss` 自己的位置解析(它們把 @tailwindcss/node 裝在自己底下時)。
 *   都找不到 = 儀器失效,回報原因,不默默放行。
 * 讀哪份 CSS:
 *   - 有設 cssEntry → 讀那個檔(消費者自己的入口,含它自己加的 @theme);
 *   - 沒設 → `@import "tailwindcss"; @import "@qijenchen/design-system/styles/tokens";`(DS 寫給消費者的入口兩行,
 *     product-template apps/template/src/globals.css 第 1–2 行),從專案根解析。
 */

const { parentPort, workerData } = require('node:worker_threads');
const { createRequire } = require('node:module');
const { readFileSync } = require('node:fs');
const path = require('node:path');

const DEFAULT_ENTRY =
  '@import "tailwindcss";\n@import "@qijenchen/design-system/styles/tokens";\n';

function requireFrom(dir, id) {
  return createRequire(path.join(dir, 'noop.js'))(id);
}

function resolveTailwindNode(cwd) {
  const tried = [];
  try {
    return requireFrom(cwd, '@tailwindcss/node');
  } catch (error) {
    tried.push(`${cwd} → @tailwindcss/node(${error.code || error.message})`);
  }
  for (const host of ['@tailwindcss/vite', '@tailwindcss/postcss']) {
    try {
      const hostPkg = createRequire(path.join(cwd, 'noop.js')).resolve(`${host}/package.json`);
      return requireFrom(path.dirname(hostPkg), '@tailwindcss/node');
    } catch (error) {
      tried.push(`${host} → @tailwindcss/node(${error.code || error.message})`);
    }
  }
  const failure = new Error(
    '找不到 Tailwind 的 Node 編譯器 @tailwindcss/node(試過:' + tried.join(';') + ')'
  );
  failure.code = 'TAILWIND_NOT_FOUND';
  throw failure;
}

async function load({ cwd, cssEntry }) {
  const tw = resolveTailwindNode(cwd);
  if (typeof tw.__unstable__loadDesignSystem !== 'function' || typeof tw.compile !== 'function') {
    throw new Error('這版 @tailwindcss/node 沒有 __unstable__loadDesignSystem / compile(需要 Tailwind v4)');
  }
  let css;
  let base;
  const dependencies = [];
  if (cssEntry) {
    const entryPath = path.resolve(cwd, cssEntry);
    css = readFileSync(entryPath, 'utf8');
    base = path.dirname(entryPath);
    dependencies.push(entryPath);
  } else {
    css = DEFAULT_ENTRY;
    base = cwd;
  }
  const designSystem = await tw.__unstable__loadDesignSystem(css, { base });
  if (typeof designSystem.candidatesToCss !== 'function' || typeof designSystem.parseCandidate !== 'function') {
    throw new Error('這版 Tailwind 的 design system 沒有 candidatesToCss / parseCandidate');
  }
  // 同一份入口建一次完整 CSS:收集入口與它 @import 的每個檔(給編輯器偵測 CSS 改動),
  // 以及樣式表裡本來就寫好的一般 class 選擇器(不是 Tailwind 產生的,但寫在 class 裡一樣有樣式)。
  const compiler = await tw.compile(css, {
    base,
    onDependency: (file) => dependencies.push(file),
  });
  const builtCss = compiler.build([]);
  const plainClasses = new Set();
  for (const match of builtCss.matchAll(/\.(-?[_a-zA-Z\\][\w\\:/.[\]%-]*)/g)) {
    plainClasses.add(match[1].replace(/\\(.)/g, '$1'));
  }
  return { designSystem, plainClasses, dependencies };
}

let loaded = null;
let loadError = null;
const ready = load(workerData)
  .then((value) => {
    loaded = value;
  })
  .catch((error) => {
    loadError = error;
  });

/**
 * 每個 candidate 回 [looksLikeUtility, generates, isMarker, hasValue]:
 * - looksLikeUtility:Tailwind 自己的 parser 認得它的 utility 根(含 variant / important / 修飾)
 *   —— `group`、`peer`、元件自訂名、一般英文字不是 utility,不判;
 * - generates:Tailwind 用這份主題產生得出 CSS,或樣式表本來就有這個 class 的規則;
 * - isMarker:`group` / `peer` / `group/avatar` 這類給 group-* / peer-* 認的標記(Tailwind 登記的 compound variant 名),
 *   本身沒有樣式也不是錯,只用來判斷「這串字是不是一串 class」;
 * - hasValue:根後面帶了值(`text-fg-link` 的 `fg-link`)。只有根沒有值的(`text`、`bg`)在 class 情境外是一般英文字。
 */
function judge(candidates) {
  const { designSystem, plainClasses } = loaded;
  const css = designSystem.candidatesToCss(candidates);
  return candidates.map((candidate, i) => {
    const parsed = designSystem.parseCandidate(candidate);
    const looksLikeUtility = parsed.length > 0;
    const generates = Boolean(css[i]) || plainClasses.has(candidate);
    const markerName = candidate.split('/')[0];
    const isMarker =
      designSystem.variants.has(markerName) && designSystem.variants.kind(markerName) === 'compound';
    const hasValue = parsed.some((c) => c.kind === 'functional' && c.value !== null);
    return [looksLikeUtility, generates, isMarker, hasValue];
  });
}

const port = workerData.port;
port.on('message', async ({ candidates, signal }) => {
  await ready;
  let reply;
  if (loadError) {
    reply = { error: loadError.message, dependencies: [] };
  } else if (candidates === null) {
    reply = { verdicts: [], dependencies: loaded.dependencies };
  } else {
    try {
      reply = { verdicts: judge(candidates), dependencies: loaded.dependencies };
    } catch (error) {
      reply = { error: `判定時出錯:${error.message}`, dependencies: [] };
    }
  }
  port.postMessage(reply);
  const flag = new Int32Array(signal);
  Atomics.store(flag, 0, 1);
  Atomics.notify(flag, 0);
});

if (parentPort) parentPort.unref?.();
