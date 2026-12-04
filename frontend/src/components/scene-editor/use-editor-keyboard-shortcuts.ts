import {
  type Dispatch,
  type MutableRefObject,
  type RefObject,
  type SetStateAction,
  useEffect,
  useRef,
} from 'react'

import { type AvnacDocument, cloneAvnacDocument } from '../../lib/avnac-scene'
import type { LayerReorderKind } from '../../scene-engine/primitives'
import type { PopoverShapeKind } from '../shapes-popover'
import { toolShortcutFromKeyEvent } from './editor-tool-shortcuts'

type AsyncCommand = () => void | Promise<void>

type UseEditorKeyboardShortcutsArgs = {
  addShapeFromShortcut: (kind: PopoverShapeKind) => void
  addText: () => void
  applyingHistoryRef: MutableRefObject<boolean>
  commitTextDraft: () => void
  copyElementToClipboard: AsyncCommand
  deleteSelection: () => void
  duplicateElement: AsyncCommand
  groupSelection: () => void
  historyIndexRef: MutableRefObject<number>
  historyRef: MutableRefObject<AvnacDocument[]>
  nudgeSelection: (dx: number, dy: number) => void
  onZoomFitRequest: () => void
  onZoomInRequest: () => void
  onZoomOutRequest: () => void
  openImagePicker: () => void
  pasteFromClipboard: AsyncCommand
  reorderSelectionLayers: (kind: LayerReorderKind) => void
  setDoc: Dispatch<SetStateAction<AvnacDocument>>
  setShortcutsOpen: (open: boolean) => void
  shortcutScopeRef: RefObject<HTMLElement | null>
  /** Single-key tool shortcuts only run once the editor is ready, like the toolbar buttons. */
  toolShortcutsEnabled: boolean
  ungroupSelection: () => void
}

export function isEditableShortcutTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return Boolean(
    target.closest(
      'input, textarea, select, [contenteditable="true"], [contenteditable=""], [role="textbox"]',
    ),
  )
}

function isDocumentShortcutTarget(target: EventTarget | null): boolean {
  return target === document || target === document.body || target === document.documentElement
}

function targetIsInScope(target: EventTarget | null, scope: HTMLElement | null): boolean {
  return !!scope && target instanceof Node && scope.contains(target)
}

function hasNativeTextSelection(): boolean {
  const selection = window.getSelection()
  return !!selection && !selection.isCollapsed && selection.toString().length > 0
}

/** The vector board and other dialogs have their own keys (e.g. R and O in the vector board). */
function isModalDialogOpen(): boolean {
  return document.querySelector('[aria-modal="true"]') !== null
}

export function useEditorKeyboardShortcuts({
  addShapeFromShortcut,
  addText,
  applyingHistoryRef,
  commitTextDraft,
  copyElementToClipboard,
  deleteSelection,
  duplicateElement,
  groupSelection,
  historyIndexRef,
  historyRef,
  nudgeSelection,
  onZoomFitRequest,
  onZoomInRequest,
  onZoomOutRequest,
  openImagePicker,
  pasteFromClipboard,
  reorderSelectionLayers,
  setDoc,
  setShortcutsOpen,
  shortcutScopeRef,
  toolShortcutsEnabled,
  ungroupSelection,
}: UseEditorKeyboardShortcutsArgs) {
  const shortcutScopeActiveRef = useRef(false)

  useEffect(() => {
    const syncShortcutScope = (event: Event) => {
      shortcutScopeActiveRef.current = targetIsInScope(event.target, shortcutScopeRef.current)
    }

    window.addEventListener('pointerdown', syncShortcutScope, true)
    window.addEventListener('focusin', syncShortcutScope, true)
    return () => {
      window.removeEventListener('pointerdown', syncShortcutScope, true)
      window.removeEventListener('focusin', syncShortcutScope, true)
    }
  }, [shortcutScopeRef])

  useEffect(() => {
    const restoreHistorySnapshot = (nextIndex: number) => {
      const snap = historyRef.current[nextIndex]
      if (!snap) return
      applyingHistoryRef.current = true
      historyIndexRef.current = nextIndex
      setDoc(cloneAvnacDocument(snap))
      window.setTimeout(() => {
        applyingHistoryRef.current = false
      }, 0)
    }

    const onKey = (e: KeyboardEvent) => {
      const target = e.target
      const targetInScope = targetIsInScope(target, shortcutScopeRef.current)
      const targetUsesActiveScope =
        isDocumentShortcutTarget(target) && shortcutScopeActiveRef.current
      const useEditorShortcuts = targetInScope || targetUsesActiveScope
      const editingTextInput = isEditableShortcutTarget(target)
      if (e.key === '?' && !editingTextInput && useEditorShortcuts) {
        e.preventDefault()
        setShortcutsOpen(true)
        return
      }
      if (editingTextInput) {
        if (useEditorShortcuts && e.key === 'Escape') {
          e.preventDefault()
          commitTextDraft()
        }
        return
      }
      if (!useEditorShortcuts) return
      const toolShortcut = toolShortcutFromKeyEvent(e)
      if (toolShortcut) {
        if (!toolShortcutsEnabled || isModalDialogOpen()) return
        e.preventDefault()
        const { action } = toolShortcut
        if (action.kind === 'text') addText()
        else if (action.kind === 'image') openImagePicker()
        else addShapeFromShortcut(action.shape)
        return
      }
      const mod = e.metaKey || e.ctrlKey
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        const nextIndex = e.shiftKey
          ? Math.min(historyRef.current.length - 1, historyIndexRef.current + 1)
          : Math.max(0, historyIndexRef.current - 1)
        restoreHistorySnapshot(nextIndex)
        return
      }
      if (mod && e.key.toLowerCase() === 'g') {
        e.preventDefault()
        if (e.shiftKey) ungroupSelection()
        else groupSelection()
        return
      }
      if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault()
        void duplicateElement()
        return
      }
      if (mod && e.key.toLowerCase() === 'c') {
        if (hasNativeTextSelection()) return
        e.preventDefault()
        void copyElementToClipboard()
        return
      }
      if (mod && e.key.toLowerCase() === 'v') {
        e.preventDefault()
        void pasteFromClipboard()
        return
      }
      if (
        mod &&
        (e.key === '+' ||
          (e.key === '=' && e.shiftKey) ||
          e.code === 'Equal' ||
          e.code === 'NumpadAdd')
      ) {
        e.preventDefault()
        onZoomInRequest()
        return
      }
      if (mod && (e.key === '-' || e.code === 'Minus' || e.code === 'NumpadSubtract')) {
        e.preventDefault()
        onZoomOutRequest()
        return
      }
      if (mod && e.code === 'BracketRight') {
        e.preventDefault()
        reorderSelectionLayers(e.shiftKey ? 'front' : 'forward')
        return
      }
      if (mod && e.code === 'BracketLeft') {
        e.preventDefault()
        reorderSelectionLayers(e.shiftKey ? 'back' : 'backward')
        return
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        deleteSelection()
        return
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        nudgeSelection(e.shiftKey ? -10 : -1, 0)
        return
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        nudgeSelection(e.shiftKey ? 10 : 1, 0)
        return
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        nudgeSelection(0, e.shiftKey ? -10 : -1)
        return
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        nudgeSelection(0, e.shiftKey ? 10 : 1)
        return
      }
      if (mod && e.key === '1') {
        e.preventDefault()
        onZoomFitRequest()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [
    addShapeFromShortcut,
    addText,
    applyingHistoryRef,
    commitTextDraft,
    copyElementToClipboard,
    deleteSelection,
    duplicateElement,
    groupSelection,
    historyIndexRef,
    historyRef,
    nudgeSelection,
    onZoomFitRequest,
    onZoomInRequest,
    onZoomOutRequest,
    openImagePicker,
    pasteFromClipboard,
    reorderSelectionLayers,
    setDoc,
    setShortcutsOpen,
    shortcutScopeRef,
    toolShortcutsEnabled,
    ungroupSelection,
  ])
}
