// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useEditorKeyboardShortcuts } from '../components/scene-editor/use-editor-keyboard-shortcuts'
import { type AvnacDocument, createEmptyAvnacDocument } from '../lib/avnac-scene'

describe('useEditorKeyboardShortcuts: select all and redo', () => {
  let scope: HTMLDivElement
  let input: HTMLInputElement

  beforeEach(() => {
    scope = document.createElement('div')
    input = document.createElement('input')
    scope.appendChild(input)
    document.body.appendChild(scope)
  })

  afterEach(() => {
    document.body.innerHTML = ''
  })

  // Three history snapshots, told apart by artboard width; the editor is at the middle one.
  function setup() {
    const history: AvnacDocument[] = [100, 200, 300].map(w => createEmptyAvnacDocument(w, 100))
    const historyIndexRef = { current: 1 }
    const setDoc = vi.fn()
    const selectAllObjects = vi.fn()
    const noop = () => {}
    renderHook(() =>
      useEditorKeyboardShortcuts({
        applyingHistoryRef: { current: false },
        commitTextDraft: noop,
        copyElementToClipboard: noop,
        deleteSelection: noop,
        duplicateElement: noop,
        groupSelection: noop,
        historyIndexRef,
        historyRef: { current: history },
        nudgeSelection: noop,
        onZoomFitRequest: noop,
        onZoomInRequest: noop,
        onZoomOutRequest: noop,
        pasteFromClipboard: noop,
        reorderSelectionLayers: noop,
        selectAllObjects,
        setDoc,
        setShortcutsOpen: noop,
        shortcutScopeRef: { current: scope },
        ungroupSelection: noop,
      }),
    )
    const restoredWidths = () =>
      setDoc.mock.calls.map(([doc]) => (doc as AvnacDocument).artboard.width)
    return { historyIndexRef, restoredWidths, selectAllObjects }
  }

  function press(target: EventTarget, key: string, init: KeyboardEventInit = {}) {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
    target.dispatchEvent(event)
    return event
  }

  it('Ctrl+A and Cmd+A select all objects', () => {
    const h = setup()
    expect(press(scope, 'a', { ctrlKey: true }).defaultPrevented).toBe(true)
    press(scope, 'A', { metaKey: true })
    expect(h.selectAllObjects).toHaveBeenCalledTimes(2)
  })

  it('Ctrl+A in a text field selects the text, not the objects', () => {
    const h = setup()
    expect(press(input, 'a', { ctrlKey: true }).defaultPrevented).toBe(false)
    expect(h.selectAllObjects).not.toHaveBeenCalled()
  })

  it('Ctrl+Shift+A is left alone', () => {
    const h = setup()
    press(scope, 'A', { ctrlKey: true, shiftKey: true })
    expect(h.selectAllObjects).not.toHaveBeenCalled()
  })

  it('Ctrl+Y redoes, like Ctrl+Shift+Z', () => {
    const h = setup()
    expect(press(scope, 'y', { ctrlKey: true }).defaultPrevented).toBe(true)
    expect(h.historyIndexRef.current).toBe(2)
    expect(h.restoredWidths()).toEqual([300])
  })

  it('Ctrl+Shift+Z still redoes and Ctrl+Z still undoes', () => {
    const h = setup()
    press(scope, 'Z', { ctrlKey: true, shiftKey: true })
    expect(h.historyIndexRef.current).toBe(2)
    press(scope, 'z', { ctrlKey: true })
    expect(h.historyIndexRef.current).toBe(1)
    expect(h.restoredWidths()).toEqual([300, 200])
  })

  it('Cmd+Y does not redo (it is browser history on macOS)', () => {
    const h = setup()
    expect(press(scope, 'y', { metaKey: true }).defaultPrevented).toBe(false)
    expect(h.historyIndexRef.current).toBe(1)
    expect(h.restoredWidths()).toEqual([])
  })

  it('Ctrl+Y in a text field is left to the field', () => {
    const h = setup()
    press(input, 'y', { ctrlKey: true })
    expect(h.historyIndexRef.current).toBe(1)
  })
})
