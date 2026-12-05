import { describe, expect, it } from 'vitest'
import { findPaperSize, pdfPageSizeForArtboard } from '../lib/avnac-pdf-page-size'

const A4_PT = { w: 595.28, h: 841.89 }

describe('pdfPageSizeForArtboard', () => {
  it('exports the A4 @300dpi preset as a real A4 page', () => {
    const size = pdfPageSizeForArtboard(2480, 3508)
    expect(size.paper).toEqual({ name: 'A4', dpi: 300 })
    expect(size.widthPt).toBeCloseTo(A4_PT.w, 1)
    expect(size.heightPt).toBeCloseTo(A4_PT.h, 1)
    expect(size.ptPerPx * 2480).toBeCloseTo(A4_PT.w, 1)
    expect(size.ptPerPx * 3508).toBeCloseTo(A4_PT.h, 0)
  })

  it('keeps landscape A4 landscape', () => {
    const size = pdfPageSizeForArtboard(3508, 2480)
    expect(size.paper).toEqual({ name: 'A4', dpi: 300 })
    expect(size.widthPt).toBeCloseTo(A4_PT.h, 1)
    expect(size.heightPt).toBeCloseTo(A4_PT.w, 1)
  })

  it('recognises other paper sizes and resolutions', () => {
    expect(pdfPageSizeForArtboard(2550, 3300).paper).toEqual({ name: 'Letter', dpi: 300 })
    expect(pdfPageSizeForArtboard(1240, 1754).paper).toEqual({ name: 'A4', dpi: 150 })
    expect(pdfPageSizeForArtboard(595, 842).paper).toEqual({ name: 'A4', dpi: 72 })
    expect(pdfPageSizeForArtboard(3508, 4961).paper).toEqual({ name: 'A3', dpi: 300 })
  })

  it('keeps screen-sized artboards at 96 dpi, as before', () => {
    const size = pdfPageSizeForArtboard(1080, 1080)
    expect(size.paper).toBeNull()
    expect(size.ptPerPx).toBeCloseTo(0.75, 6)
    expect(size.widthPt).toBeCloseTo(810, 6)
    expect(size.heightPt).toBeCloseTo(810, 6)
  })

  it('does not match sizes that are close to, but not, a paper size', () => {
    expect(findPaperSize(2480, 3400)).toBeNull()
    expect(findPaperSize(1920, 1080)).toBeNull()
  })

  it('guards against zero-sized artboards', () => {
    const size = pdfPageSizeForArtboard(0, 0)
    expect(size.widthPt).toBeGreaterThan(0)
    expect(size.heightPt).toBeGreaterThan(0)
  })
})
