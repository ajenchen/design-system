// scripts/lib/registry-egress-gateway.mjs — 已退場(0.1.0-beta.166,BL-541),只剩這段說明。
// 0.1.0-beta.164 起它是共用安裝驗證「只准連官方 registry」兩種形狀(official-direct / official-proxy)在主機端開的出口(tcp-relay / CONNECT 代理)。
// repo 擁有者 2026-12-15(TT 轉述)只要兩種環境 —— 一般沒有限制的網路、只能經終端機 registry http 網址安裝且此外完全斷網 —— 那兩種形狀退場,
// 共用安裝驗證(scripts/lib/registry-install-runner.mjs)不再開出口,這支沒有呼叫端。
// 檔案還在只因為它是受管檔:一般升級不准拿掉受管檔(scripts/refresh-fork-launchers.mjs assertMonotonicNonProviderAuthority:
// 「ordinary upgrade may not remove or rename consumer managed-file authority; it would leave an orphan」)。真的刪掉要另走受審的退場路徑(待辦有記)。
// 不要 import、不要執行;直接執行只印這段並以 2 結束。
import { realpathSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const RETIRED_IN = '0.1.0-beta.166'

const invokedDirectly = (() => {
  try { return Boolean(process.argv[1]) && realpathSync(resolve(process.argv[1])) === realpathSync(fileURLToPath(import.meta.url)) } catch { return false }
})()
if (invokedDirectly) {
  console.error(`registry-egress-gateway.mjs 已在 ${RETIRED_IN} 退場(BL-541):共用安裝驗證只剩 https-open 與 http-closed 兩種環境,不再開出口`)
  process.exit(2)
}
