// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  EDITOR_TOOL_SHORTCUTS,
  shortcutKeyForShape,
  shortcutKeyForTool,
  toolShortcutFromKeyEvent,
  withShortcutHint,
} from '../components/scene-editor/editor-tool-shortcuts'
import { useEditorKeyboardShortcuts } from '../components/scene-editor/use-editor-keyboard-shortcuts'
import type { AvnacDocument } from '../lib/avnac-scene'

const bareKey = {
  altKey: false,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  repeat: false,
  isComposing: false,
}

describe('toolShortcutFromKeyEvent', () => {
  it('maps each bare letter, either case, to its tool', () => {
    for (const shortcut of EDITOR_TOOL_SHORTCUTS) {
      expect(toolShortcutFromKeyEvent({ ...bareKey, key: shortcut.key.toLowerCase() })).toBe(
        shortcut,
      )
      // Caps Lock gives an upper-case key without Shift.
      expect(toolShortcutFromKeyEvent({ ...bareKey, key: shortcut.key })).toBe(shortcut)
    }
  })

  it('ignores modifiers, repeats, IME composition and other keys', () => {
    for (const mod of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey'] as const) {
      expect(toolShortcutFromKeyEvent({ ...bareKey, key: 't', [mod]: true })).toBeNull()
    }
    expect(toolShortcutFromKeyEvent({ ...bareKey, key: 't', repeat: true })).toBeNull()
    expect(toolShortcutFromKeyEvent({ ...bareKey, key: 't', isComposing: true })).toBeNull()
    expect(toolShortcutFromKeyEvent({ ...bareKey, key: 'Tab' })).toBeNull()
    expect(toolShortcutFromKeyEvent({ ...bareKey, key: 'x' })).toBeNull()
  })

  it('has one shortcut per key', () => {
    const keys = EDITOR_TOOL_SHORTCUTS.map(s => s.key)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('looks up keys for toolbar hints', () => {
    expect(shortcutKeyForTool('text')).toBe('T')
    expect(shortcutKeyForTool('image')).toBe('I')
    expect(shortcutKeyForShape('rect')).toBe('R')
    expect(shortcutKeyForShape('ellipse')).toBe('O')
    expect(shortcutKeyForShape('star')).toBeUndefined()
    expect(withShortcutHint('Add text', 'T')).toBe('Add text (T)')
    expect(withShortcutHint('Add shape', undefined)).toBe('Add shape')
  })
})

describe('useEditorKeyboardShortcuts tool keys', () => {
  let scope: HTMLDivElement
  let input: HTMLInputElement

  beforeEach(() => {
    scope = document.createElement('div')
    scope.tabIndex = 0
    input = document.createElement('input')
    scope.appendChild(input)
    document.body.appendChild(scope)
  })

  afterEach(() => {
    document.body.innerHTML = ''
  })

  function setup(toolShortcutsEnabled = true) {
    const handlers = {
      addShapeFromShortcut: vi.fn(),
      addText: vi.fn(),
      openImagePicker: vi.fn(),
    }
    const noop = () => {}
    renderHook(() =>
      useEditorKeyboardShortcuts({
        ...handlers,
        applyingHistoryRef: { current: false },
        commitTextDraft: noop,
        copyElementToClipboard: noop,
        deleteSelection: noop,
        duplicateElement: noop,
        groupSelection: noop,
        historyIndexRef: { current: 0 },
        historyRef: { current: [] as AvnacDocument[] },
        nudgeSelection: noop,
        onZoomFitRequest: noop,
        onZoomInRequest: noop,
        onZoomOutRequest: noop,
        pasteFromClipboard: noop,
        reorderSelectionLayers: noop,
        setDoc: noop,
        setShortcutsOpen: noop,
        shortcutScopeRef: { current: scope },
        toolShortcutsEnabled,
        ungroupSelection: noop,
      }),
    )
    return handlers
  }

  function press(target: EventTarget, key: string, init: KeyboardEventInit = {}) {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
    target.dispatchEvent(event)
    return event
  }

  it('runs the tool for a bare letter inside the editor', () => {
    const h = setup()
    expect(press(scope, 't').defaultPrevented).toBe(true)
    press(scope, 'r')
    press(scope, 'o')
    press(scope, 'l')
    press(scope, 'a')
    press(scope, 'i')
    expect(h.addText).toHaveBeenCalledTimes(1)
    expect(h.addShapeFromShortcut.mock.calls).toEqual([['rect'], ['ellipse'], ['line'], ['arrow']])
    expect(h.openImagePicker).toHaveBeenCalledTimes(1)
  })

  it('does nothing while typing in a field', () => {
    const h = setup()
    expect(press(input, 't').defaultPrevented).toBe(false)
    expect(h.addText).not.toHaveBeenCalled()
  })

  it('does nothing outside the editor scope', () => {
    const h = setup()
    const outside = document.createElement('button')
    document.body.appendChild(outside)
    press(outside, 't')
    expect(h.addText).not.toHaveBeenCalled()
  })

  it('does nothing while a modal dialog is open', () => {
    const h = setup()
    const dialog = document.createElement('div')
    dialog.setAttribute('aria-modal', 'true')
    document.body.appendChild(dialog)
    expect(press(scope, 'r').defaultPrevented).toBe(false)
    expect(h.addShapeFromShortcut).not.toHaveBeenCalled()
  })

  it('does nothing before the editor is ready', () => {
    const h = setup(false)
    press(scope, 't')
    expect(h.addText).not.toHaveBeenCalled()
  })

  it('leaves modified keys to the other shortcuts', () => {
    const h = setup()
    press(scope, 'a', { ctrlKey: true })
    press(scope, 't', { repeat: true })
    expect(h.addShapeFromShortcut).not.toHaveBeenCalled()
    expect(h.addText).not.toHaveBeenCalled()
  })
})
