// git 子程序輸出緩衝上限的**唯一**住處(2026-12-18,0.1.0-beta.168 enobufs 包;enobufs2 包從 git-path-at-rev.mjs 搬出)。
//
// 讀 repo 內容的 git 子程序(show / cat-file / diff / log / ls-tree -r)一律用這一個緩衝上限,不各寫各的數字。
// Node 的 execFileSync / spawnSync 不帶 maxBuffer 時只收 1 MiB,超過就殺掉子程序、丟 ENOBUFS:
// 變更帳本 packages/design-system/ds-changes.json 長到 1,052,810 bytes 那天,test-release-consent 的 `git show HEAD:<帳本>` 就紅在這裡;
// 待辦正本 governance/backlog/items.json 2026-12-02 → 12-17 從 576,809 長到 3,467,391 bytes,固定 16 / 64 MiB 的上限幾個月內也會被撐破。
// 值 = 封閉 git(packages/governance/src/closed-tool-execution.mjs 的 MAX_CLOSED_GIT_OUTPUT_BYTES)容許的最大值,封閉 git 的呼叫端
// 直接傳這個常數也不會越界。餘裕由 scripts/tests/lib/test-git-path-at-rev.mjs 守:真 repo 最大的追蹤檔到上限的 1/4 就紅,
// 在任何呼叫端 ENOBUFS 之前先點名(拆檔或調這一個值)。
//
// 為什麼獨立成一支、只放常數:淺簽出的 CI job(verify 跑 ci-steps-for-changes --fan-in、full-suite 跑 --full-suite)也要用這個值,
// 而 infra/governance/test/ci-workflow-scope.test.mjs「簽出深度」會順著 import 找讀 git 歷史的程式碼。常數住在 git-path-at-rev.mjs
// 時,只為拿常數的程式就把那支的 `git log` 一起帶進淺簽出的 job(1b557ff39 那一輪紅在這裡)。本檔不得 import 任何東西、不得跑 git。

// @value-source: packages/governance/src/closed-tool-execution.mjs 「const MAX_CLOSED_GIT_OUTPUT_BYTES = 256 * 1024 * 1024」
export const GIT_OUTPUT_MAX_BYTES = 256 * 1024 * 1024
