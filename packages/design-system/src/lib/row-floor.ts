/** @internal — 不再量那一排:欄位的最窄寬只留 `fieldWidthStyle` 寫的那一個(純 CSS) */
import type { Ref } from 'react'

export const useRowFloor = (ref?: Ref<HTMLDivElement>): Ref<HTMLDivElement> | undefined => ref
