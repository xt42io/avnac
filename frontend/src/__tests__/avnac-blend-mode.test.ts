// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { sceneBlendMode, withSceneBlendMode } from '../lib/avnac-blend-mode'
import {
  type AvnacDocument,
  parseAvnacDocument,
  type SceneGroup,
  type SceneRect,
} from '../lib/avnac-scene'
import { renderAvnacDocumentToCanvas, sceneObjectNeedsBlendLayer } from '../lib/avnac-scene-render'

function rect(id: string, overrides: Partial<SceneRect> = {}): SceneRect {
  return {
    id,
    type: 'rect',
    x: 10,
    y: 10,
    width: 40,
    height: 40,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    blurPct: 0,
    shadow: null,
    fill: { type: 'solid', color: id },
    stroke: { type: 'solid', color: 'transparent' },
    strokeWidth: 0,
    cornerRadius: 0,
    ...overrides,
  }
}

function group(id: string, children: SceneGroup['children'], overrides: Partial<SceneGroup> = {}) {
  const g: SceneGroup = {
    id,
    type: 'group',
    x: 0,
    y: 0,
    width: 100,
    height: 100,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    blurPct: 0,
    shadow: null,
    children,
    ...overrides,
  }
  return g
}

function doc(objects: AvnacDocument['objects']): AvnacDocument {
  return {
    v: 2,
    artboard: { width: 100, height: 100 },
    bg: { type: 'solid', color: '#ffffff' },
    objects,
    activePageId: 'page-1',
    pages: [],
  }
}

describe('blend mode in the scene model', () => {
  const parseObjects = (objects: unknown[]) =>
    parseAvnacDocument({
      v: 2,
      artboard: { width: 100, height: 100 },
      bg: { type: 'solid', color: '#ffffff' },
      objects,
    })?.objects ?? []

  it('keeps known modes and drops normal, unknown and missing ones', () => {
    const [multiply, normal, bogus, missing] = parseObjects([
      { ...rect('a'), blendMode: 'multiply' },
      { ...rect('b'), blendMode: 'normal' },
      { ...rect('c'), blendMode: 'plus-lighter' },
      rect('d'),
    ])
    expect(multiply.blendMode).toBe('multiply')
    for (const obj of [normal, bogus, missing]) {
      expect('blendMode' in obj).toBe(false)
      expect(sceneBlendMode(obj)).toBe('normal')
    }
  })

  it('parses blend modes on group children', () => {
    const [g] = parseObjects([
      { ...group('g', [rect('a'), rect('b')]), children: [{ ...rect('a'), blendMode: 'screen' }] },
    ])
    expect(g.type === 'group' && g.children[0].blendMode).toBe('screen')
  })

  it('sets a mode, and removes the field again for normal', () => {
    const multiplied = withSceneBlendMode(rect('a'), 'multiply')
    expect(multiplied.blendMode).toBe('multiply')
    expect(multiplied.fill).toEqual(rect('a').fill)
    const reset = withSceneBlendMode(multiplied, 'normal')
    expect('blendMode' in reset).toBe(false)
    expect(JSON.stringify(reset)).toBe(JSON.stringify(rect('a')))
  })
})

describe('sceneObjectNeedsBlendLayer', () => {
  it('is true for blended objects and for groups holding one', () => {
    expect(sceneObjectNeedsBlendLayer(rect('a'))).toBe(false)
    expect(sceneObjectNeedsBlendLayer(rect('a', { blendMode: 'overlay' }))).toBe(true)
    expect(sceneObjectNeedsBlendLayer(group('g', [rect('a'), rect('b')]))).toBe(false)
    expect(
      sceneObjectNeedsBlendLayer(
        group('g', [rect('a'), group('h', [rect('b', { blendMode: 'hue' })])]),
      ),
    ).toBe(true)
  })

  it('ignores hidden objects', () => {
    expect(sceneObjectNeedsBlendLayer(rect('a', { blendMode: 'multiply', visible: false }))).toBe(
      false,
    )
    expect(
      sceneObjectNeedsBlendLayer(
        group('g', [rect('a'), rect('b', { blendMode: 'multiply', visible: false })]),
      ),
    ).toBe(false)
  })
})

type DrawEvent = {
  canvas: string
  op: 'fill' | 'fillRect' | 'drawImage'
  paint?: unknown
  image?: string
  alpha: number
  composite: string
  transform: string
}

/** A 2D context that records what is drawn, with which alpha and compositing, and where. */
function makeRecordingContext(canvas: { name: string }, events: DrawEvent[]) {
  type State = Record<string, unknown> & {
    globalAlpha: number
    globalCompositeOperation: string
    transform: string
  }
  let state: State = {
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    transform: 'export',
    fillStyle: '',
  }
  const stack: State[] = []
  const record = (op: DrawEvent['op'], extra: Partial<DrawEvent> = {}) =>
    events.push({
      canvas: canvas.name,
      op,
      alpha: state.globalAlpha,
      composite: state.globalCompositeOperation,
      transform: state.transform,
      ...extra,
    })
  const methods: Record<string, unknown> = {
    canvas,
    save: () => stack.push({ ...state }),
    restore: () => {
      state = stack.pop() ?? state
    },
    getTransform: () => state.transform,
    setTransform: (...args: unknown[]) => {
      state.transform = args.length === 1 ? String(args[0]) : args.join(',')
    },
    translate: () => {
      state.transform = `${state.transform}+moved`
    },
    rotate: () => {},
    scale: () => {},
    beginPath: () => {},
    roundRect: () => {},
    clearRect: () => {},
    stroke: () => {},
    setLineDash: () => {},
    fill: () => record('fill', { paint: state.fillStyle }),
    fillRect: () => record('fillRect', { paint: state.fillStyle }),
    drawImage: (image: { name: string }) => record('drawImage', { image: image.name }),
  }
  return new Proxy(methods, {
    get: (target, prop: string) => (prop in target ? target[prop] : state[prop]),
    set: (_target, prop: string, value) => {
      state[prop] = value
      return true
    },
  }) as unknown as CanvasRenderingContext2D
}

describe('renderAvnacDocumentToCanvas with blend modes', () => {
  afterEach(() => vi.restoreAllMocks())

  function render(objects: AvnacDocument['objects']) {
    const events: DrawEvent[] = []
    const layers: { name: string; width: number; height: number }[] = []
    const realCreateElement = document.createElement.bind(document)
    vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
      if (tag !== 'canvas') return realCreateElement(tag)
      const layer = {
        name: `layer${layers.length + 1}`,
        width: 0,
        height: 0,
        getContext: () => {
          layers.push({ name: layer.name, width: layer.width, height: layer.height })
          return makeRecordingContext(layer, events)
        },
      }
      return layer
    }) as typeof document.createElement)
    const main = { name: 'main', width: 300, height: 300 }
    const ctx = makeRecordingContext(main, events)
    return renderAvnacDocumentToCanvas(ctx, doc(objects), {}).then(() => ({ events, layers }))
  }

  it('draws objects without a blend mode straight onto the canvas, as before', async () => {
    const { events, layers } = await render([rect('red', { opacity: 0.5 })])
    expect(layers).toEqual([])
    expect(events).toContainEqual(
      expect.objectContaining({ canvas: 'main', op: 'fill', paint: 'red', alpha: 0.5 }),
    )
  })

  it('draws a blended object on a full-size layer, then composites it with opacity', async () => {
    const { events, layers } = await render([
      rect('red'),
      rect('blue', { blendMode: 'multiply', opacity: 0.5 }),
    ])
    expect(layers).toEqual([{ name: 'layer1', width: 300, height: 300 }])
    const drawn = events.filter(e => e.op !== 'fillRect')
    expect(drawn).toEqual([
      expect.objectContaining({ canvas: 'main', paint: 'red', composite: 'source-over' }),
      // Opacity is left for the composite step, so fill and stroke don't blend separately.
      expect.objectContaining({ canvas: 'layer1', paint: 'blue', alpha: 1 }),
      expect.objectContaining({
        canvas: 'main',
        op: 'drawImage',
        image: 'layer1',
        alpha: 0.5,
        composite: 'multiply',
        transform: '1,0,0,1,0,0',
      }),
    ])
  })

  it('keeps the layer in the export transform', async () => {
    const { events } = await render([rect('blue', { blendMode: 'screen' })])
    const fill = events.find(e => e.paint === 'blue')
    expect(fill?.transform.startsWith('export')).toBe(true)
  })

  it('isolates a group: its children blend with each other, not with the page', async () => {
    const { events, layers } = await render([
      group('g', [rect('red'), rect('blue', { blendMode: 'difference' })], { opacity: 0.8 }),
    ])
    expect(layers.map(l => l.name)).toEqual(['layer1', 'layer2'])
    const drawn = events.filter(e => e.op !== 'fillRect')
    expect(drawn).toEqual([
      expect.objectContaining({ canvas: 'layer1', paint: 'red', alpha: 1 }),
      expect.objectContaining({ canvas: 'layer2', paint: 'blue', alpha: 1 }),
      expect.objectContaining({
        canvas: 'layer1',
        image: 'layer2',
        composite: 'difference',
      }),
      expect.objectContaining({
        canvas: 'main',
        image: 'layer1',
        alpha: 0.8,
        composite: 'source-over',
      }),
    ])
  })
})
