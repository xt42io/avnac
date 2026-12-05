import type { BgValue } from '../components/background-popover'
import {
  cloneBgValue,
  cloneShadow,
  type SceneObject,
  type SceneShadow,
  type SceneText,
} from './avnac-scene'
import type { ArrowLineStyle } from './avnac-shape-meta'

type SceneTextStyle = Pick<
  SceneText,
  | 'fontFamily'
  | 'fontSize'
  | 'letterSpacing'
  | 'lineHeight'
  | 'fontWeight'
  | 'fontStyle'
  | 'underline'
  | 'textAlign'
>

/**
 * The look of one object, copied with "Copy style" and applied to other objects
 * with "Paste style". Optional fields are only present when the source object has
 * them; pasting skips any field the target object doesn't support.
 */
export type SceneStyle = {
  opacity: number
  blurPct: number
  shadow: SceneShadow | null
  fill?: BgValue
  /** Outline of shapes and text, or the colour and width of lines and arrows. */
  stroke?: { paint: BgValue; width: number }
  line?: { lineStyle: ArrowLineStyle; roundedEnds: boolean }
  cornerRadius?: number
  text?: SceneTextStyle
  /** Line weight of an icon glyph; not the same thing as a shape outline. */
  iconStrokeWidth?: number
}

export function extractSceneStyle(obj: SceneObject): SceneStyle {
  const style: SceneStyle = {
    opacity: obj.opacity,
    blurPct: obj.blurPct,
    shadow: cloneShadow(obj.shadow),
  }
  switch (obj.type) {
    case 'rect':
    case 'ellipse':
    case 'polygon':
    case 'star':
      style.fill = cloneBgValue(obj.fill)
      style.stroke = { paint: cloneBgValue(obj.stroke), width: obj.strokeWidth }
      if (obj.type === 'rect') style.cornerRadius = obj.cornerRadius
      break
    case 'line':
    case 'arrow':
      style.stroke = { paint: cloneBgValue(obj.stroke), width: obj.strokeWidth }
      style.line = { lineStyle: obj.lineStyle, roundedEnds: obj.roundedEnds }
      break
    case 'text':
      style.fill = cloneBgValue(obj.fill)
      style.stroke = { paint: cloneBgValue(obj.stroke), width: obj.strokeWidth }
      style.text = {
        fontFamily: obj.fontFamily,
        fontSize: obj.fontSize,
        letterSpacing: obj.letterSpacing,
        lineHeight: obj.lineHeight,
        fontWeight: obj.fontWeight,
        fontStyle: obj.fontStyle,
        underline: obj.underline,
        textAlign: obj.textAlign,
      }
      break
    case 'image':
      style.cornerRadius = obj.cornerRadius
      break
    case 'icon':
      style.fill = cloneBgValue(obj.fill)
      style.iconStrokeWidth = obj.strokeWidth
      break
    case 'vector-board':
    case 'group':
      break
  }
  return style
}

/**
 * Returns a copy of `obj` with `style` applied, keeping its geometry, content and
 * any property its type doesn't have. Text height is not re-measured here.
 */
export function applySceneStyle<T extends SceneObject>(obj: T, style: SceneStyle): T {
  const next = {
    ...obj,
    opacity: style.opacity,
    blurPct: style.blurPct,
    shadow: cloneShadow(style.shadow),
  } as SceneObject
  const { fill, stroke, line, cornerRadius, text, iconStrokeWidth } = style
  switch (next.type) {
    case 'rect':
    case 'ellipse':
    case 'polygon':
    case 'star':
      if (fill) next.fill = cloneBgValue(fill)
      if (stroke) {
        next.stroke = cloneBgValue(stroke.paint)
        next.strokeWidth = stroke.width
      }
      if (next.type === 'rect' && cornerRadius !== undefined) next.cornerRadius = cornerRadius
      break
    case 'line':
    case 'arrow':
      // A shape or text with no outline has nothing to give a line: it would vanish.
      if (stroke && stroke.width > 0) {
        next.stroke = cloneBgValue(stroke.paint)
        next.strokeWidth = stroke.width
      }
      if (line) {
        next.lineStyle = line.lineStyle
        next.roundedEnds = line.roundedEnds
      }
      break
    case 'text':
      if (fill) next.fill = cloneBgValue(fill)
      if (stroke) {
        next.stroke = cloneBgValue(stroke.paint)
        next.strokeWidth = stroke.width
      }
      if (text) Object.assign(next, text)
      break
    case 'image':
      if (cornerRadius !== undefined) next.cornerRadius = cornerRadius
      break
    case 'icon':
      if (fill) next.fill = cloneBgValue(fill)
      if (iconStrokeWidth !== undefined) next.strokeWidth = iconStrokeWidth
      break
    case 'vector-board':
    case 'group':
      break
  }
  return next as T
}
