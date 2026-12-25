/** 倉庫貨位(純資料):5 區 × 20 排 × 10 架 × 3 層 = 3000 個,給長清單範例用。 */
export interface StorageBin {
  value: string
  label: string
}

const ZONES = ['冷藏', '常溫', '冷凍', '易碎', '退貨']
const two = (n: number) => String(n).padStart(2, '0')

export const STORAGE_BINS: StorageBin[] = ZONES.flatMap((zone) =>
  Array.from({ length: 20 }, (_, row) =>
    Array.from({ length: 10 }, (_, rack) =>
      Array.from({ length: 3 }, (_, level) => {
        const code = `${two(row + 1)}-${two(rack + 1)}-${level + 1}`
        return { value: `${zone}-${code}`, label: `${zone}區 ${code}` }
      }),
    ).flat(),
  ).flat(),
)
