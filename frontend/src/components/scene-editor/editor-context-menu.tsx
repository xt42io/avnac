import {
  Copy01Icon,
  Delete02Icon,
  FilePasteIcon,
  LayerAddIcon,
  Layers02Icon,
  PaintBoardIcon,
  PaintBrush01Icon,
  SquareLock01Icon,
  SquareUnlock01Icon,
} from '@hugeicons/core-free-icons'
import { useLayoutEffect, useRef } from 'react'

import { Divider, MenuItem, MenuList, PopoverSurface } from '../ui'

export type EditorContextMenuState = {
  x: number
  y: number
  sceneX: number
  sceneY: number
  hasSelection: boolean
  singleSelection: boolean
  pageId: string | null
  showPageActions: boolean
  locked: boolean
}

export function EditorContextMenu({
  onAddPage,
  canDeletePage,
  contextMenu,
  onClose,
  onCopy,
  onCopyStyle,
  onDelete,
  onDeletePage,
  onDuplicate,
  onDuplicatePage,
  onPaste,
  onPasteStyle,
  onToggleLock,
}: {
  onAddPage: (afterPageId?: string) => void
  canDeletePage: boolean
  contextMenu: EditorContextMenuState | null
  onClose: () => void
  onCopy: () => void
  onCopyStyle: () => void
  onDelete: () => void
  onDeletePage: (pageId?: string) => void
  onDuplicate: () => void
  onDuplicatePage: (sourcePageId?: string) => void
  onPaste: (point: { x: number; y: number }) => void
  /** Present only once a style has been copied. */
  onPasteStyle?: () => void
  onToggleLock: () => void
}) {
  const menuRef = useRef<HTMLDivElement>(null)
  // The menu's height depends on which items show, so keep it on screen by measuring it.
  useLayoutEffect(() => {
    const menu = menuRef.current
    if (!menu || !contextMenu) return
    const maxTop = window.innerHeight - menu.offsetHeight - 8
    menu.style.top = `${Math.max(8, Math.min(contextMenu.y, maxTop))}px`
  })
  if (!contextMenu) return null
  return (
    <PopoverSurface
      ref={menuRef}
      role="menu"
      width="w-auto"
      className="fixed z-[90] min-w-48 rounded-xl py-1 backdrop-blur"
      style={{
        left: `min(${contextMenu.x}px, calc(100vw - 12.5rem))`,
        top: contextMenu.y,
      }}
      data-avnac-chrome
    >
      <MenuList className="p-0">
        {contextMenu.hasSelection ? (
          <>
            <MenuItem
              role="menuitem"
              icon={Copy01Icon}
              label="Copy"
              onClick={() => {
                onCopy()
                onClose()
              }}
            />
            {contextMenu.singleSelection ? (
              <MenuItem
                role="menuitem"
                icon={PaintBrush01Icon}
                label="Copy style"
                onClick={() => {
                  onCopyStyle()
                  onClose()
                }}
              />
            ) : null}
            {onPasteStyle ? (
              <MenuItem
                role="menuitem"
                icon={PaintBoardIcon}
                label="Paste style"
                onClick={() => {
                  onPasteStyle()
                  onClose()
                }}
              />
            ) : null}
            <MenuItem
              role="menuitem"
              icon={Layers02Icon}
              label="Duplicate"
              onClick={() => {
                onDuplicate()
                onClose()
              }}
            />
            <MenuItem
              role="menuitem"
              icon={contextMenu.locked ? SquareUnlock01Icon : SquareLock01Icon}
              label={contextMenu.locked ? 'Unlock' : 'Lock'}
              onClick={() => {
                onToggleLock()
                onClose()
              }}
            />
            <Divider />
          </>
        ) : null}
        <MenuItem
          role="menuitem"
          icon={FilePasteIcon}
          label="Paste"
          onClick={() => {
            onPaste({ x: contextMenu.sceneX, y: contextMenu.sceneY })
            onClose()
          }}
        />
        {contextMenu.showPageActions ? (
          <>
            <MenuItem
              role="menuitem"
              icon={Copy01Icon}
              label="Duplicate page"
              onClick={() => {
                onDuplicatePage(contextMenu.pageId ?? undefined)
                onClose()
              }}
            />
            <MenuItem
              role="menuitem"
              icon={LayerAddIcon}
              label="Add new page"
              onClick={() => {
                onAddPage(contextMenu.pageId ?? undefined)
                onClose()
              }}
            />
            {canDeletePage ? (
              <MenuItem
                role="menuitem"
                icon={Delete02Icon}
                label="Delete page"
                onClick={() => {
                  onDeletePage(contextMenu.pageId ?? undefined)
                  onClose()
                }}
              />
            ) : null}
          </>
        ) : null}
        {contextMenu.hasSelection ? (
          <>
            <Divider />
            <MenuItem
              role="menuitem"
              icon={Delete02Icon}
              label="Delete"
              onClick={() => {
                onDelete()
                onClose()
              }}
            />
          </>
        ) : null}
      </MenuList>
    </PopoverSurface>
  )
}
