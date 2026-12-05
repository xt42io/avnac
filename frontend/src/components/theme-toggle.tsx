import { ComputerIcon, Moon02Icon, Sun03Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { type ThemePreference, useTheme } from '../lib/theme'

const themeIcons = {
  system: ComputerIcon,
  light: Sun03Icon,
  dark: Moon02Icon,
} as const

const themeLabels: Record<ThemePreference, string> = {
  system: 'System',
  light: 'Light',
  dark: 'Dark',
}

export default function ThemeToggle({ className }: { className?: string }) {
  const { preference, cycleTheme } = useTheme()
  const label = `Theme: ${themeLabels[preference]}`

  return (
    <button
      type="button"
      className={className}
      aria-label={label}
      title={label}
      onClick={cycleTheme}
    >
      <HugeiconsIcon
        icon={themeIcons[preference]}
        size={18}
        strokeWidth={1.65}
        className="shrink-0"
      />
    </button>
  )
}
