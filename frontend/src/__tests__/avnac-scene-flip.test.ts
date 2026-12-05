import { describe, expect, it } from 'vitest'
import {
  flipSceneObjects,
  parseAvnacDocument,
  type SceneGroup,
  type SceneObject,
  type SceneRect,
  ungroupSceneObject,
} from '../lib/avnac-scene'

function makeRect(overrides: Partial<SceneRect> = {}): SceneRect {
  return {
    id: 'rect-1',
    type: 'rect',
    x: 100,
    y: 50,
    width: 80,
    height: 40,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    blurPct: 0,
    shadow: null,
    fill: { type: 'solid', color: '#262626' },
    stroke: { type: 'solid', color: 'transparent' },
    strokeWidth: 0,
    cornerRadius: 0,
    ...overrides,
  }
}

type Pt = { x: number; y: number }

/**
 * Where a point of the object's own box lands in its parent's space, using the same order as
 * the renderer: translate(centre) · rotate · scale(flip) · translate(-half).
 */
function placePoint(obj: SceneObject, local: Pt): Pt {
  const sx = obj.flipX ? -1 : 1
  const sy = obj.flipY ? -1 : 1
  const u = (local.x - obj.width / 2) * sx
  const v = (local.y - obj.height / 2) * sy
  const rad = (obj.rotation * Math.PI) / 180
  return {
    x: obj.x + obj.width / 2 + u * Math.cos(rad) - v * Math.sin(rad),
    y: obj.y + obj.height / 2 + u * Math.sin(rad) + v * Math.cos(rad),
  }
}

// Not the box corners only: an off-centre point tells mirrored content apart from rotated.
function samplePoints(obj: SceneObject): Pt[] {
  return [
    { x: 0, y: 0 },
    { x: obj.width, y: 0 },
    { x: obj.width, y: obj.height },
    { x: 0, y: obj.height },
    { x: obj.width * 0.2, y: obj.height * 0.7 },
  ]
}

function expectPointsClose(actual: Pt[], expected: Pt[]) {
  expect(actual).toHaveLength(expected.length)
  actual.forEach((pt, i) => {
    expect(pt.x).toBeCloseTo(expected[i].x, 6)
    expect(pt.y).toBeCloseTo(expected[i].y, 6)
  })
}

describe('flip in saved documents', () => {
  it('keeps flips that are set and adds nothing to unflipped objects', () => {
    const doc = parseAvnacDocument({
      v: 2,
      artboard: { width: 500, height: 500 },
      bg: { type: 'solid', color: '#ffffff' },
      objects: [
        makeRect({ id: 'a', flipX: true }),
        makeRect({ id: 'b', flipY: true }),
        makeRect({ id: 'c' }),
        { ...makeRect({ id: 'd' }), flipX: 'yes', flipY: 1 },
      ],
    })
    const [a, b, c, d] = doc?.objects ?? []
    expect(a?.flipX).toBe(true)
    expect(a && 'flipY' in a).toBe(false)
    expect(b?.flipY).toBe(true)
    expect(c && ('flipX' in c || 'flipY' in c)).toBe(false)
    expect(d && ('flipX' in d || 'flipY' in d)).toBe(false)
  })
})

describe('flipSceneObjects', () => {
  it('mirrors a rotated object left-right as seen on screen, in place', () => {
    const rect = makeRect({ rotation: 30 })
    const [flipped] = flipSceneObjects([rect], 'horizontal')
    const centreX = rect.x + rect.width / 2
    expect(flipped.x).toBeCloseTo(rect.x, 6)
    expect(flipped.y).toBeCloseTo(rect.y, 6)
    expect(flipped.flipX).toBe(true)
    expect(flipped.rotation).toBe(-30)
    // Every point of the content lands at the screen mirror of where it was.
    expectPointsClose(
      samplePoints(rect).map(p => placePoint(flipped, p)),
      samplePoints(rect).map(p => {
        const before = placePoint(rect, p)
        return { x: 2 * centreX - before.x, y: before.y }
      }),
    )
  })

  it('mirrors top-bottom for vertical flips', () => {
    const rect = makeRect({ rotation: -50, flipX: true })
    const [flipped] = flipSceneObjects([rect], 'vertical')
    const centreY = rect.y + rect.height / 2
    expect(flipped.flipX).toBe(true)
    expect(flipped.flipY).toBe(true)
    expectPointsClose(
      samplePoints(rect).map(p => placePoint(flipped, p)),
      samplePoints(rect).map(p => {
        const before = placePoint(rect, p)
        return { x: before.x, y: 2 * centreY - before.y }
      }),
    )
  })

  it('flips several objects as one, across the centre of their bounds', () => {
    const left = makeRect({ id: 'left', x: 0, y: 0, width: 100, height: 50 })
    const right = makeRect({ id: 'right', x: 300, y: 0, width: 100, height: 50, rotation: 15 })
    const flipped = flipSceneObjects([left, right], 'horizontal')
    // The mirror line is the middle of everything as drawn (the rotated box overhangs a bit).
    const drawn = [left, right].flatMap(o => samplePoints(o).map(p => placePoint(o, p)))
    const midX = (Math.min(...drawn.map(p => p.x)) + Math.max(...drawn.map(p => p.x))) / 2
    ;[left, right].forEach((obj, i) => {
      expectPointsClose(
        samplePoints(obj).map(p => placePoint(flipped[i], p)),
        samplePoints(obj).map(p => {
          const before = placePoint(obj, p)
          return { x: 2 * midX - before.x, y: before.y }
        }),
      )
    })
    // The left object ends up on the right and vice versa.
    expect(flipped[0].x).toBeGreaterThan(flipped[1].x)
  })

  it('flipping twice restores the object', () => {
    const rect = makeRect({ rotation: 30 })
    const [twice] = flipSceneObjects(flipSceneObjects([rect], 'horizontal'), 'horizontal')
    expect(twice.x).toBeCloseTo(rect.x, 6)
    expect(twice.rotation).toBe(30)
    expect('flipX' in twice).toBe(false)
  })
})

describe('ungroupSceneObject with flips', () => {
  function makeGroup(overrides: Partial<SceneGroup>): SceneGroup {
    return {
      id: 'group-1',
      type: 'group',
      x: 40,
      y: 60,
      width: 300,
      height: 200,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      blurPct: 0,
      shadow: null,
      children: [
        makeRect({ id: 'c1', x: 10, y: 20, width: 90, height: 40, rotation: 25 }),
        makeRect({ id: 'c2', x: 180, y: 120, width: 60, height: 50, rotation: -10, flipX: true }),
      ],
      ...overrides,
    }
  }

  const cases: Array<[string, Partial<SceneGroup>]> = [
    ['flipX', { flipX: true }],
    ['flipY', { flipY: true }],
    ['both flips', { flipX: true, flipY: true }],
    ['flipX and rotation', { flipX: true, rotation: 35 }],
    ['flipY and rotation', { flipY: true, rotation: -70 }],
    ['no flip and rotation', { rotation: 20 }],
  ]

  it.each(cases)('keeps every child where it was drawn (%s)', (_name, overrides) => {
    const group = makeGroup(overrides)
    const ungrouped = ungroupSceneObject(group)
    group.children.forEach((child, i) => {
      // Children are stored relative to the group box, so placing a child point gives a point
      // in the group's box, which the group then places on the page.
      const drawn = samplePoints(child).map(p => placePoint(group, placePoint(child, p)))
      expectPointsClose(
        samplePoints(child).map(p => placePoint(ungrouped[i], p)),
        drawn,
      )
    })
  })
})
