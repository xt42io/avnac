import type { PopoverShapeKind } from '../shapes-popover'

export type EditorToolShortcutAction =
  | { kind: 'text' }
  | { kind: 'image' }
  | { kind: 'shape'; shape: PopoverShapeKind }

export type EditorToolShortcut = {
  /** Single letter, upper case, as shown to users. */
  key: string
  label: string
  action: EditorToolShortcutAction
}

/**
 * Single-key shortcuts for the bottom toolbar tools. R and O match the vector
 * board's rectangle and ellipse tools.
 */
export const EDITOR_TOOL_SHORTCUTS: readonly EditorToolShortcut[] = [
  { key: 'T', label: 'Add text', action: { kind: 'text' } },
  { key: 'R', label: 'Add square', action: { kind: 'shape', shape: 'rect' } },
  { key: 'O', label: 'Add ellipse', action: { kind: 'shape', shape: 'ellipse' } },
  { key: 'L', label: 'Add line', action: { kind: 'shape', shape: 'line' } },
  { key: 'A', label: 'Add arrow', action: { kind: 'shape', shape: 'arrow' } },
  { key: 'I', label: 'Add image', action: { kind: 'image' } },
]

export function shortcutKeyForShape(shape: PopoverShapeKind): string | undefined {
  return EDITOR_TOOL_SHORTCUTS.find(s => s.action.kind === 'shape' && s.action.shape === shape)?.key
}

export function shortcutKeyForTool(kind: 'text' | 'image'): string | undefined {
  return EDITOR_TOOL_SHORTCUTS.find(s => s.action.kind === kind)?.key
}

/** "Add text" + "T" -> "Add text (T)"; no key -> the label unchanged. */
export function withShortcutHint(label: string, key: string | undefined): string {
  return key ? `${label} (${key})` : label
}

type ToolShortcutKeyEvent = Pick<
  KeyboardEvent,
  'key' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'repeat' | 'isComposing'
>

/**
 * The tool shortcut a key press triggers, if any. Only a bare letter counts:
 * modifiers, held-down repeats and IME composition are ignored so they can't
 * add objects by accident.
 */
export function toolShortcutFromKeyEvent(e: ToolShortcutKeyEvent): EditorToolShortcut | null {
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return null
  if (e.repeat || e.isComposing) return null
  if (e.key.length !== 1) return null
  const key = e.key.toUpperCase()
  return EDITOR_TOOL_SHORTCUTS.find(s => s.key === key) ?? null
}
