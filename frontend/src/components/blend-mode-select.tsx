import { ArrowRight01Icon, Tick02Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import {
  SCENE_BLEND_MODE_GROUPS,
  type SceneBlendMode,
  sceneBlendModeLabel,
} from '../lib/avnac-blend-mode'

/** Gap from the trigger to the menu: the popover's padding (12px) plus 6px, like other flyouts. */
const FLYOUT_GAP = 18
/** Gap between the menu and a category's submenu, like the element toolbar's flyouts. */
const SUBMENU_GAP = 6
const VIEWPORT_MARGIN = 8

const NORMAL = SCENE_BLEND_MODE_GROUPS[0].modes[0]
/** Categories with more than one mode get a submenu; Normal sits on the first menu by itself. */
const CATEGORIES = SCENE_BLEND_MODE_GROUPS.slice(1).map(group => ({
  label: group.label ?? '',
  modes: group.modes,
}))
/** Rows of the first menu: Normal, then one per category. */
const ROW_COUNT = CATEGORIES.length + 1

function categoryIndexOf(mode: SceneBlendMode | 'mixed') {
  return CATEGORIES.findIndex(category => category.modes.some(m => m.value === mode))
}

type Placement = { side: 'right' | 'left'; shiftY: number }

/** Opens beside the anchor (right if it fits, else left) and shifts up to stay on screen. */
function useSidePlacement(
  open: boolean,
  anchorRef: RefObject<HTMLElement | null>,
  panelRef: RefObject<HTMLElement | null>,
  gap: number,
): Placement {
  const [placement, setPlacement] = useState<Placement>({ side: 'right', shiftY: 0 })
  useLayoutEffect(() => {
    if (!open) {
      setPlacement({ side: 'right', shiftY: 0 })
      return
    }
    const anchor = anchorRef.current?.getBoundingClientRect()
    const panel = panelRef.current
    if (!anchor || !panel) return
    const fitsRight = anchor.right + gap + panel.offsetWidth <= window.innerWidth - VIEWPORT_MARGIN
    const overflowBottom = anchor.top + panel.offsetHeight - (window.innerHeight - VIEWPORT_MARGIN)
    setPlacement({
      side: fitsRight ? 'right' : 'left',
      shiftY: overflowBottom > 0 ? -Math.min(overflowBottom, anchor.top - VIEWPORT_MARGIN) : 0,
    })
  }, [open, anchorRef, panelRef, gap])
  return placement
}

function sideStyle(placement: Placement, gap: number) {
  return {
    [placement.side === 'right' ? 'left' : 'right']: `calc(100% + ${gap}px)`,
    transform: placement.shiftY ? `translateY(${placement.shiftY}px)` : undefined,
  }
}

const menuPanelClass =
  'absolute top-0 z-[80] rounded-xl border border-black/[0.08] bg-white p-1 shadow-[0_18px_44px_rgba(0,0,0,0.16)] outline-none'
const menuRowClass =
  'flex h-8 w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 text-left text-[13px]'

type Props = {
  labelId: string
  /** 'mixed' when the selected objects use different modes. */
  value: SceneBlendMode | 'mixed'
  onChange: (mode: SceneBlendMode) => void
}

export default function BlendModeSelect({ labelId, value, onChange }: Props) {
  const [open, setOpen] = useState(false)
  /** Highlighted row of the first menu: 0 = Normal, 1.. = categories. */
  const [activeRow, setActiveRow] = useState(0)
  /** Index into CATEGORIES of the open submenu. */
  const [openCategory, setOpenCategory] = useState<number | null>(null)
  const [activeMode, setActiveMode] = useState(0)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const submenuAnchorRef = useRef<HTMLDivElement>(null)
  const submenuRef = useRef<HTMLDivElement>(null)
  const menuId = useId()
  const menuPlacement = useSidePlacement(open, triggerRef, menuRef, FLYOUT_GAP)
  const submenuPlacement = useSidePlacement(
    openCategory !== null,
    submenuAnchorRef,
    submenuRef,
    SUBMENU_GAP,
  )
  const rowId = (row: number) => `${menuId}-row-${row}`
  const modeId = (mode: SceneBlendMode) => `${menuId}-${mode}`
  const currentCategory = categoryIndexOf(value)

  const showCategory = (index: number) => {
    const modes = CATEGORIES[index].modes
    setActiveRow(index + 1)
    setOpenCategory(index)
    setActiveMode(
      Math.max(
        0,
        modes.findIndex(m => m.value === value),
      ),
    )
  }

  const openMenu = () => {
    setActiveRow(value === 'normal' || currentCategory < 0 ? 0 : currentCategory + 1)
    setOpenCategory(null)
    setOpen(true)
  }

  const close = (refocus: boolean) => {
    setOpen(false)
    setOpenCategory(null)
    if (refocus) triggerRef.current?.focus()
  }

  const choose = (mode: SceneBlendMode) => {
    onChange(mode)
    close(true)
  }

  useEffect(() => {
    if (open) menuRef.current?.focus({ preventScroll: true })
  }, [open])

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (menuRef.current?.contains(target) || triggerRef.current?.contains(target)) return
      close(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  const onTriggerKeyDown = (e: ReactKeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault()
      openMenu()
    }
  }

  const onMenuKeyDown = (e: ReactKeyboardEvent) => {
    const inSubmenu = openCategory !== null
    const count = inSubmenu ? CATEGORIES[openCategory].modes.length : ROW_COUNT
    const current = inSubmenu ? activeMode : activeRow
    const moves: Record<string, number> = {
      ArrowDown: Math.min(count - 1, current + 1),
      ArrowUp: Math.max(0, current - 1),
      Home: 0,
      End: count - 1,
    }
    // Into a submenu is toward it: right when it opens on the right.
    const intoKey = menuPlacement.side === 'right' ? 'ArrowRight' : 'ArrowLeft'
    const backKey = intoKey === 'ArrowRight' ? 'ArrowLeft' : 'ArrowRight'
    if (e.key in moves) {
      e.preventDefault()
      if (inSubmenu) setActiveMode(moves[e.key])
      else setActiveRow(moves[e.key])
    } else if (e.key === 'Enter' || e.key === ' ' || (!inSubmenu && e.key === intoKey)) {
      e.preventDefault()
      if (inSubmenu) choose(CATEGORIES[openCategory].modes[activeMode].value)
      else if (activeRow === 0) {
        if (e.key !== intoKey) choose(NORMAL.value)
      } else showCategory(activeRow - 1)
    } else if (inSubmenu && e.key === backKey) {
      e.preventDefault()
      setOpenCategory(null)
    } else if (e.key === 'Escape') {
      // Keep Escape from also closing the popover or clearing the selection.
      e.preventDefault()
      e.stopPropagation()
      if (inSubmenu) setOpenCategory(null)
      else close(true)
    } else if (e.key === 'Tab') {
      close(false)
    }
  }

  const activeDescendant =
    openCategory !== null
      ? modeId(CATEGORIES[openCategory].modes[activeMode].value)
      : rowId(activeRow)

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-labelledby={`${labelId} ${menuId}-value`}
        className="flex h-8 w-full items-center justify-between gap-2 rounded-lg border border-black/[0.08] bg-black/[0.02] px-2.5 text-left outline-none transition-[border-color,background-color,box-shadow] hover:bg-black/[0.035] focus-visible:border-neutral-900/20 focus-visible:bg-white focus-visible:shadow-[0_0_0_3px_rgba(0,0,0,0.04)]"
        onClick={() => (open ? close(false) : openMenu())}
        onKeyDown={onTriggerKeyDown}
      >
        <span id={`${menuId}-value`} className="text-[13px] font-medium text-neutral-900">
          {value === 'mixed' ? 'Mixed' : sceneBlendModeLabel(value)}
        </span>
        <HugeiconsIcon
          icon={ArrowRight01Icon}
          size={14}
          strokeWidth={1.75}
          className={`shrink-0 text-neutral-500 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open ? (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          tabIndex={-1}
          aria-labelledby={labelId}
          aria-activedescendant={activeDescendant}
          onKeyDown={onMenuKeyDown}
          className={`${menuPanelClass} w-[12.5rem]`}
          style={sideStyle(menuPlacement, FLYOUT_GAP)}
        >
          <div
            id={rowId(0)}
            role="menuitemradio"
            aria-checked={value === 'normal'}
            className={[
              menuRowClass,
              activeRow === 0 && openCategory === null ? 'bg-black/[0.05]' : '',
              value === 'normal' ? 'font-medium text-neutral-900' : 'text-neutral-800',
            ].join(' ')}
            onMouseMove={() => {
              setActiveRow(0)
              setOpenCategory(null)
            }}
            onClick={() => choose(NORMAL.value)}
          >
            {NORMAL.label}
            {value === 'normal' ? (
              <HugeiconsIcon icon={Tick02Icon} size={14} strokeWidth={2.25} />
            ) : null}
          </div>
          <div className="my-1 h-px bg-black/[0.06]" aria-hidden />
          {CATEGORIES.map((category, index) => {
            const row = index + 1
            const expanded = openCategory === index
            const holdsValue = currentCategory === index
            return (
              <div
                key={category.label}
                ref={expanded ? submenuAnchorRef : undefined}
                className="relative"
              >
                <div
                  id={rowId(row)}
                  role="menuitem"
                  aria-haspopup="menu"
                  aria-expanded={expanded}
                  className={[
                    menuRowClass,
                    activeRow === row ? 'bg-black/[0.05]' : '',
                    holdsValue ? 'font-medium text-neutral-900' : 'text-neutral-800',
                  ].join(' ')}
                  onMouseMove={() => showCategory(index)}
                  onClick={() => showCategory(index)}
                >
                  {category.label}
                  <span className="flex min-w-0 items-center gap-1.5 text-neutral-400">
                    {holdsValue && value !== 'mixed' ? (
                      <span className="truncate text-[12px] font-normal">
                        {sceneBlendModeLabel(value)}
                      </span>
                    ) : null}
                    <HugeiconsIcon
                      icon={ArrowRight01Icon}
                      size={14}
                      strokeWidth={1.75}
                      className={`shrink-0 ${
                        expanded && menuPlacement.side === 'left' ? 'rotate-180' : ''
                      }`}
                    />
                  </span>
                </div>
                {expanded ? (
                  <div
                    ref={submenuRef}
                    role="menu"
                    aria-label={`${category.label} blend modes`}
                    className={`${menuPanelClass} -top-1 w-[10rem]`}
                    style={sideStyle(
                      // Keep the submenu on the same side as the menu, so it never covers it.
                      menuPlacement.side === 'left'
                        ? { ...submenuPlacement, side: 'left' }
                        : submenuPlacement,
                      SUBMENU_GAP,
                    )}
                  >
                    {category.modes.map((mode, modeIndex) => {
                      const selected = mode.value === value
                      return (
                        <div
                          key={mode.value}
                          id={modeId(mode.value)}
                          role="menuitemradio"
                          aria-checked={selected}
                          className={[
                            menuRowClass,
                            activeMode === modeIndex ? 'bg-black/[0.05]' : '',
                            selected ? 'font-medium text-neutral-900' : 'text-neutral-800',
                          ].join(' ')}
                          onMouseMove={() => setActiveMode(modeIndex)}
                          onClick={e => {
                            e.stopPropagation()
                            choose(mode.value)
                          }}
                        >
                          {mode.label}
                          {selected ? (
                            <HugeiconsIcon icon={Tick02Icon} size={14} strokeWidth={2.25} />
                          ) : null}
                        </div>
                      )
                    })}
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}
