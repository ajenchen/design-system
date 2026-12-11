'use strict';

/**
 * tailwind-oracle:同步回答「這個 class,Tailwind 用這份主題產不產生得出樣式」。
 *
 * ESLint 規則必須同步,Tailwind v4 的載入是非同步 → 開一個 worker(lib/tailwind-oracle-worker.js),
 * 主執行緒每次送一批沒問過的 class,用 Atomics.wait 等 worker 回覆、receiveMessageOnPort 同步取回。
 * 同 synckit(eslint-plugin-tailwindcss v4 / eslint-plugin-better-tailwindcss 用的那個)的做法,只用 Node 內建模組,本外掛維持零 dependencies。
 *
 * 快取:每個(專案根, cssEntry)一個 worker、一張「class → 判定」表;一個 class 的判定不受同字串其他 class 影響,所以逐 class 快取。
 * 編輯器長駐時 CSS 會改:每 2 秒最多檢查一次入口與它 @import 的檔的修改時間,變了就換新 worker、清快取。
 */

const path = require('node:path');
const { statSync } = require('node:fs');
const {
  Worker,
  MessageChannel,
  receiveMessageOnPort,
} = require('node:worker_threads');

const WORKER_PATH = path.join(__dirname, 'tailwind-oracle-worker.js');
const LOAD_TIMEOUT_MS = 120000;
const STALE_CHECK_INTERVAL_MS = 2000;

const oracles = new Map();

function mtimeOf(file) {
  try {
    return statSync(file).mtimeMs;
  } catch {
    return -1;
  }
}

function createOracle(cwd, cssEntry) {
  const { port1, port2 } = new MessageChannel();
  const worker = new Worker(WORKER_PATH, {
    workerData: { cwd, cssEntry, port: port2 },
    transferList: [port2],
  });
  worker.unref();
  port1.unref();
  const oracle = {
    worker,
    port: port1,
    cache: new Map(),
    error: null,
    dependencies: null,
    lastStaleCheck: Date.now(),
  };

  oracle.request = (candidates) => {
    if (oracle.error) return null;
    const signal = new SharedArrayBuffer(4);
    const flag = new Int32Array(signal);
    port1.postMessage({ candidates, signal });
    const waited = Atomics.wait(flag, 0, 0, LOAD_TIMEOUT_MS);
    const received = receiveMessageOnPort(port1);
    if (waited === 'timed-out' || !received) {
      oracle.error = `Tailwind 編譯器 ${LOAD_TIMEOUT_MS / 1000} 秒內沒有回應`;
      return null;
    }
    const reply = received.message;
    if (reply.error) {
      oracle.error = reply.error;
      return null;
    }
    if (!oracle.dependencies) {
      oracle.dependencies = reply.dependencies.map((file) => [file, mtimeOf(file)]);
    }
    return reply.verdicts;
  };
  return oracle;
}

function isStale(oracle) {
  const now = Date.now();
  if (!oracle.dependencies || now - oracle.lastStaleCheck < STALE_CHECK_INTERVAL_MS) return false;
  oracle.lastStaleCheck = now;
  return oracle.dependencies.some(([file, mtime]) => mtimeOf(file) !== mtime);
}

/**
 * 取得(專案根, cssEntry)的 oracle。回傳 { judge(candidates) → Map<candidate, {looksLikeUtility, generates, isMarker, hasValue}> | null, error }。
 * judge 回 null = 儀器失效(error 寫原因),呼叫端必須回報,不得當成「沒問題」。
 */
function getOracle(cwd, cssEntry) {
  const key = `${cwd}\0${cssEntry || ''}`;
  let oracle = oracles.get(key);
  if (oracle && isStale(oracle)) {
    oracle.worker.terminate();
    oracle = null;
  }
  if (!oracle) {
    oracle = createOracle(cwd, cssEntry);
    oracles.set(key, oracle);
  }
  return {
    get error() {
      return oracle.error;
    },
    judge(candidates) {
      const missing = [...new Set(candidates)].filter((c) => !oracle.cache.has(c));
      if (missing.length > 0 || !oracle.dependencies) {
        const verdicts = oracle.request(missing.length > 0 ? missing : null);
        if (!verdicts) return null;
        missing.forEach((candidate, i) => {
          const [looksLikeUtility, generates, isMarker, hasValue] = verdicts[i];
          oracle.cache.set(candidate, { looksLikeUtility, generates, isMarker, hasValue });
        });
      }
      const result = new Map();
      for (const candidate of candidates) result.set(candidate, oracle.cache.get(candidate));
      return result;
    },
  };
}

module.exports = { getOracle };
