/**
 * Works out the physical PDF page size for an artboard.
 *
 * Artboards are measured in pixels, but a PDF page has a physical size. A
 * print artboard such as A4 @300dpi (2480×3508 px) must become a 210×297 mm
 * page, not a 2480×3508 px page at screen resolution (which is ~3× larger and
 * prints mostly off the paper).
 */

const PT_PER_INCH = 72
const MM_PER_INCH = 25.4
/** Screen resolution used for artboards that don't match a paper size. */
const SCREEN_DPI = 96
/** Resolutions a print artboard is commonly authored at. */
const PRINT_DPIS = [72, 150, 200, 300, 600] as const
/** Allowed rounding difference, in artboard pixels, when matching a paper size. */
const MATCH_TOLERANCE_PX = 2

export type PaperSize = {
  name: string
  widthMm: number
  heightMm: number
}

export const PAPER_SIZES: readonly PaperSize[] = [
  { name: 'A3', widthMm: 297, heightMm: 420 },
  { name: 'A4', widthMm: 210, heightMm: 297 },
  { name: 'A5', widthMm: 148, heightMm: 210 },
  { name: 'A6', widthMm: 105, heightMm: 148 },
  { name: 'Letter', widthMm: 215.9, heightMm: 279.4 },
  { name: 'Legal', widthMm: 215.9, heightMm: 355.6 },
  { name: 'Tabloid', widthMm: 279.4, heightMm: 431.8 },
]

export type PdfPageSize = {
  /** Page width in PDF points (1/72 inch). */
  widthPt: number
  /** Page height in PDF points (1/72 inch). */
  heightPt: number
  /** PDF points per artboard pixel, for placing text and other vector content. */
  ptPerPx: number
  /** The matched paper size, or null when the artboard is a screen-sized canvas. */
  paper: { name: string; dpi: number } | null
}

function mmToPt(mm: number) {
  return (mm / MM_PER_INCH) * PT_PER_INCH
}

function mmToPx(mm: number, dpi: number) {
  return (mm / MM_PER_INCH) * dpi
}

function matchesPaper(width: number, height: number, paper: PaperSize, dpi: number) {
  return (
    Math.abs(width - mmToPx(paper.widthMm, dpi)) <= MATCH_TOLERANCE_PX &&
    Math.abs(height - mmToPx(paper.heightMm, dpi)) <= MATCH_TOLERANCE_PX
  )
}

export function findPaperSize(
  width: number,
  height: number,
): { paper: PaperSize; dpi: number; landscape: boolean } | null {
  for (const dpi of PRINT_DPIS) {
    for (const paper of PAPER_SIZES) {
      if (matchesPaper(width, height, paper, dpi)) return { paper, dpi, landscape: false }
      if (matchesPaper(height, width, paper, dpi)) return { paper, dpi, landscape: true }
    }
  }
  return null
}

export function pdfPageSizeForArtboard(width: number, height: number): PdfPageSize {
  const safeWidth = Math.max(1, width)
  const safeHeight = Math.max(1, height)
  const match = findPaperSize(safeWidth, safeHeight)
  if (match) {
    const shortPt = mmToPt(match.paper.widthMm)
    const longPt = mmToPt(match.paper.heightMm)
    const widthPt = match.landscape ? longPt : shortPt
    const heightPt = match.landscape ? shortPt : longPt
    return {
      widthPt,
      heightPt,
      ptPerPx: widthPt / safeWidth,
      paper: { name: match.paper.name, dpi: match.dpi },
    }
  }
  const ptPerPx = PT_PER_INCH / SCREEN_DPI
  return {
    widthPt: safeWidth * ptPerPx,
    heightPt: safeHeight * ptPerPx,
    ptPerPx,
    paper: null,
  }
}
