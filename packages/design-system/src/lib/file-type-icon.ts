import { File, FileArchive, FileChartPie, FileCode, FileHeadphone, FileImage, FilePlay, FileSpreadsheet, FileText } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

/**
 * @internal
 * 「哪一種檔案配哪一個圖示」的唯一對照:照檔名的副檔名,選最接近的檔案圖示;認不得的用一般檔案。
 * 用在沒有預覽圖、預覽圖載入失敗、看不到內容的時候
 * (規則 = `ds-canonical/references/props-naming.md`「常用 icon canonical」檔案那一列)。
 * 這裡只管圖示。旁邊寫不寫字、框、大小、顏色、選中與焦點照用的地方自己的規格:FileItem 的縮圖是列前面的識別圖,
 * FileViewer 底部的縮圖是切換檔案的按鈕,兩個不是同一個東西。
 */
const EXTENSIONS_BY_ICON: ReadonlyArray<readonly [icon: LucideIcon, extensions: string]> = [
  [FileImage, 'png jpg jpeg jfif gif webp avif heic heif bmp tif tiff svg ico raw psd ai eps'],
  [FilePlay, 'mp4 m4v mov webm avi mkv wmv flv mpg mpeg 3gp'],
  [FileHeadphone, 'mp3 m4a wav aac flac ogg oga opus wma aif aiff amr mid'],
  [FileSpreadsheet, 'xls xlsx xlsm xlsb xlt xltx csv tsv ods numbers gsheet'],
  [FileChartPie, 'ppt pptx pptm pps ppsx pot potx odp key gslides'],
  [FileArchive, 'zip rar 7z tar gz tgz bz2 xz'],
  [FileCode, 'js jsx mjs cjs ts tsx json html htm css scss less xml yaml yml sql sh py rb php java kt swift go rs c h cpp cs vue'],
  [FileText, 'pdf doc docx docm dot dotx odt rtf txt md pages gdoc epub'],
]

const ICON_BY_EXTENSION = new Map(EXTENSIONS_BY_ICON.flatMap(([icon, extensions]) => extensions.split(' ').map((extension) => [extension, icon] as const)))

/** @internal 檔名 → 副檔名(小寫)= 最後一個點後面那一段;沒有點、點在最後、或只有開頭那一個點(`.gitignore`)= 沒有,回空字串。 */
export function fileExtension(fileName: string): string {
  const name = fileName.trim()
  const dot = name.lastIndexOf('.')
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : ''
}

/** @internal 檔名 → 圖示 */
export function fileTypeIcon(fileName: string): LucideIcon {
  return ICON_BY_EXTENSION.get(fileExtension(fileName)) ?? File
}
