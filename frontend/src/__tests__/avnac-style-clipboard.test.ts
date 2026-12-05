import { describe, expect, it } from 'vitest'
import type {
  SceneArrow,
  SceneGroup,
  SceneIcon,
  SceneImage,
  SceneLine,
  SceneRect,
  SceneText,
} from '../lib/avnac-scene'
import { applySceneStyle, extractSceneStyle } from '../lib/avnac-style-clipboard'

const red = { type: 'solid' as const, color: '#ff0000' }
const blue = { type: 'solid' as const, color: '#0000ff' }
const black = { type: 'solid' as const, color: '#000000' }
const gradient = {
  type: 'gradient' as const,
  css: 'linear-gradient(90deg, #ff0000 0%, #0000ff 100%)',
  angle: 90,
  stops: [
    { color: '#ff0000', offset: 0 },
    { color: '#0000ff', offset: 1 },
  ],
}
const shadow = { blur: 12, offsetX: 4, offsetY: 6, colorHex: '#000000', opacityPct: 40 }

const base = {
  rotation: 0,
  opacity: 1,
  visible: true,
  locked: false,
  blurPct: 0,
  shadow: null,
}

function rect(overrides: Partial<SceneRect> = {}): SceneRect {
  return {
    ...base,
    id: 'rect',
    type: 'rect',
    x: 10,
    y: 20,
    width: 100,
    height: 50,
    fill: red,
    stroke: black,
    strokeWidth: 3,
    cornerRadius: 8,
    ...overrides,
  }
}

function text(overrides: Partial<SceneText> = {}): SceneText {
  return {
    ...base,
    id: 'text',
    type: 'text',
    x: 0,
    y: 0,
    width: 200,
    height: 40,
    text: 'Hello',
    fill: blue,
    stroke: black,
    strokeWidth: 0,
    fontFamily: 'Inter',
    fontSize: 24,
    letterSpacing: 0,
    lineHeight: 1.22,
    fontWeight: 'normal',
    fontStyle: 'normal',
    underline: false,
    textAlign: 'left',
    ...overrides,
  }
}

function line(overrides: Partial<SceneLine> = {}): SceneLine {
  return {
    ...base,
    id: 'line',
    type: 'line',
    x: 0,
    y: 0,
    width: 120,
    height: 0,
    stroke: black,
    strokeWidth: 2,
    lineStyle: 'solid',
    roundedEnds: false,
    ...overrides,
  }
}

function arrow(overrides: Partial<SceneArrow> = {}): SceneArrow {
  return {
    ...base,
    id: 'arrow',
    type: 'arrow',
    x: 0,
    y: 0,
    width: 120,
    height: 0,
    stroke: black,
    strokeWidth: 2,
    lineStyle: 'solid',
    roundedEnds: false,
    pathType: 'straight',
    headSize: 1,
    curveBulge: 0,
    curveT: 0.5,
    ...overrides,
  }
}

function image(overrides: Partial<SceneImage> = {}): SceneImage {
  return {
    ...base,
    id: 'image',
    type: 'image',
    x: 0,
    y: 0,
    width: 300,
    height: 200,
    src: 'https://example.com/a.png',
    naturalWidth: 600,
    naturalHeight: 400,
    crop: { x: 0, y: 0, width: 600, height: 400, rotation: 0 },
    cornerRadius: 0,
    ...overrides,
  }
}

function icon(overrides: Partial<SceneIcon> = {}): SceneIcon {
  return {
    ...base,
    id: 'icon',
    type: 'icon',
    x: 0,
    y: 0,
    width: 48,
    height: 48,
    iconName: 'star',
    svg: { viewBox: '0 0 24 24', nodes: [] } as unknown as SceneIcon['svg'],
    fill: black,
    strokeWidth: 1.5,
    ...overrides,
  }
}

describe('copy and paste style', () => {
  it('pastes fill, outline, radius and effects from one shape onto another', () => {
    const source = rect({ fill: gradient, opacity: 0.5, blurPct: 10, shadow, cornerRadius: 24 })
    const target = rect({ id: 'target', x: 300, y: 400, width: 80, height: 80, fill: blue })
    const next = applySceneStyle(target, extractSceneStyle(source))
    expect(next).toEqual({
      ...target,
      fill: gradient,
      opacity: 0.5,
      blurPct: 10,
      shadow,
      cornerRadius: 24,
    })
  })

  it('keeps geometry, content and identity', () => {
    const next = applySceneStyle(
      text({ id: 't2', text: 'Keep me', x: 5 }),
      extractSceneStyle(rect()),
    )
    expect(next).toMatchObject({ id: 't2', type: 'text', text: 'Keep me', x: 5, width: 200 })
  })

  it('does not share nested objects with the source', () => {
    const source = rect({ fill: gradient, shadow })
    const style = extractSceneStyle(source)
    const next = applySceneStyle(rect({ id: 'target' }), style)
    if (next.fill.type !== 'gradient') throw new Error('expected gradient')
    next.fill.stops[0].color = '#00ff00'
    if (next.shadow) next.shadow.blur = 99
    expect(source.fill).toEqual(gradient)
    expect(source.shadow?.blur).toBe(12)
    expect(style.shadow?.blur).toBe(12)
  })

  it('copies the whole text format between text objects', () => {
    const source = text({
      fill: red,
      fontFamily: 'Playfair Display',
      fontSize: 48,
      letterSpacing: 2,
      lineHeight: 1.5,
      fontWeight: 'bold',
      fontStyle: 'italic',
      underline: true,
      textAlign: 'center',
    })
    const target = text({ id: 'target', text: 'Other words' })
    const next = applySceneStyle(target, extractSceneStyle(source))
    expect(next).toEqual({
      ...target,
      fill: red,
      fontFamily: 'Playfair Display',
      fontSize: 48,
      letterSpacing: 2,
      lineHeight: 1.5,
      fontWeight: 'bold',
      fontStyle: 'italic',
      underline: true,
      textAlign: 'center',
    })
  })

  it('pastes only the colour of text onto a shape, and never font fields', () => {
    const next = applySceneStyle(rect(), extractSceneStyle(text({ fill: blue, strokeWidth: 0 })))
    expect(next.fill).toEqual(blue)
    expect(next.strokeWidth).toBe(0)
    expect(next.cornerRadius).toBe(8)
    expect(next).not.toHaveProperty('fontFamily')
    expect(next).not.toHaveProperty('fontSize')
  })

  it('leaves a shape fill alone when the source is a line', () => {
    const next = applySceneStyle(
      rect(),
      extractSceneStyle(line({ stroke: blue, strokeWidth: 6, lineStyle: 'dashed' })),
    )
    expect(next.fill).toEqual(red)
    expect(next.stroke).toEqual(blue)
    expect(next.strokeWidth).toBe(6)
    expect(next).not.toHaveProperty('lineStyle')
  })

  it('pastes line style between lines and arrows without touching arrow geometry', () => {
    const source = line({ stroke: red, strokeWidth: 5, lineStyle: 'dotted', roundedEnds: true })
    const target = arrow({ pathType: 'curved', headSize: 2, curveBulge: 0.3 })
    const next = applySceneStyle(target, extractSceneStyle(source))
    expect(next).toEqual({
      ...target,
      stroke: red,
      strokeWidth: 5,
      lineStyle: 'dotted',
      roundedEnds: true,
    })
  })

  it('does not make a line vanish when the source has no outline', () => {
    const target = line()
    const next = applySceneStyle(target, extractSceneStyle(text({ strokeWidth: 0, opacity: 0.7 })))
    expect(next.stroke).toEqual(black)
    expect(next.strokeWidth).toBe(2)
    expect(next.opacity).toBe(0.7)
  })

  it('moves corner radius between rectangles and images, but not paint onto images', () => {
    const fromRect = applySceneStyle(image(), extractSceneStyle(rect({ cornerRadius: 30 })))
    expect(fromRect.cornerRadius).toBe(30)
    expect(fromRect).not.toHaveProperty('fill')
    expect(fromRect.crop).toEqual(image().crop)
    const fromImage = applySceneStyle(rect(), extractSceneStyle(image({ cornerRadius: 12 })))
    expect(fromImage.cornerRadius).toBe(12)
    expect(fromImage.fill).toEqual(red)
  })

  it('keeps icon line weight apart from shape outline width', () => {
    const fromRect = applySceneStyle(
      icon(),
      extractSceneStyle(rect({ fill: blue, strokeWidth: 0 })),
    )
    expect(fromRect.fill).toEqual(blue)
    expect(fromRect.strokeWidth).toBe(1.5)
    const fromIcon = applySceneStyle(icon({ id: 'b' }), extractSceneStyle(icon({ strokeWidth: 3 })))
    expect(fromIcon.strokeWidth).toBe(3)
    const shape = applySceneStyle(
      rect({ strokeWidth: 1 }),
      extractSceneStyle(icon({ strokeWidth: 3, fill: blue })),
    )
    expect(shape.fill).toEqual(blue)
    expect(shape.strokeWidth).toBe(1)
  })

  it('applies only opacity, blur and shadow to groups, leaving children alone', () => {
    const group: SceneGroup = {
      ...base,
      id: 'group',
      type: 'group',
      x: 0,
      y: 0,
      width: 100,
      height: 50,
      children: [rect()],
    }
    const next = applySceneStyle(
      group,
      extractSceneStyle(rect({ opacity: 0.3, shadow, fill: blue })),
    )
    expect(next).toEqual({ ...group, opacity: 0.3, shadow })
    expect(next.children[0]).toBe(group.children[0])
  })
})
