/**
 * Layer blend modes. Each name is valid both as CSS `mix-blend-mode` (canvas view)
 * and as canvas `globalCompositeOperation` (export), so both renderers stay in sync.
 */
export const SCENE_BLEND_MODE_GROUPS = [
  { label: null, modes: [{ value: 'normal', label: 'Normal' }] },
  {
    label: 'Darken',
    modes: [
      { value: 'darken', label: 'Darken' },
      { value: 'multiply', label: 'Multiply' },
      { value: 'color-burn', label: 'Color burn' },
    ],
  },
  {
    label: 'Lighten',
    modes: [
      { value: 'lighten', label: 'Lighten' },
      { value: 'screen', label: 'Screen' },
      { value: 'color-dodge', label: 'Color dodge' },
    ],
  },
  {
    label: 'Contrast',
    modes: [
      { value: 'overlay', label: 'Overlay' },
      { value: 'soft-light', label: 'Soft light' },
      { value: 'hard-light', label: 'Hard light' },
    ],
  },
  {
    label: 'Inversion',
    modes: [
      { value: 'difference', label: 'Difference' },
      { value: 'exclusion', label: 'Exclusion' },
    ],
  },
  {
    label: 'Component',
    modes: [
      { value: 'hue', label: 'Hue' },
      { value: 'saturation', label: 'Saturation' },
      { value: 'color', label: 'Color' },
      { value: 'luminosity', label: 'Luminosity' },
    ],
  },
] as const

export type SceneBlendMode = (typeof SCENE_BLEND_MODE_GROUPS)[number]['modes'][number]['value']

const BLEND_MODE_LABELS = new Map<string, string>(
  SCENE_BLEND_MODE_GROUPS.flatMap(group => group.modes.map(mode => [mode.value, mode.label])),
)

export function isSceneBlendMode(value: unknown): value is SceneBlendMode {
  return typeof value === 'string' && BLEND_MODE_LABELS.has(value)
}

/** Unknown or missing values read as `normal`. */
export function sceneBlendMode(obj: { blendMode?: SceneBlendMode }): SceneBlendMode {
  return isSceneBlendMode(obj.blendMode) ? obj.blendMode : 'normal'
}

export function sceneBlendModeLabel(mode: SceneBlendMode): string {
  return BLEND_MODE_LABELS.get(mode) ?? 'Normal'
}

/** Canvas name for a mode: `normal` is `source-over` there. */
export function sceneBlendModeCompositeOperation(mode: SceneBlendMode): GlobalCompositeOperation {
  return mode === 'normal' ? 'source-over' : mode
}

/** Sets the mode, leaving the field off the object when it is `normal`. */
export function withSceneBlendMode<T extends { blendMode?: SceneBlendMode }>(
  obj: T,
  mode: SceneBlendMode,
): T {
  const { blendMode: _previous, ...rest } = obj
  return (mode === 'normal' ? rest : { ...rest, blendMode: mode }) as T
}
