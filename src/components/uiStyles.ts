/** Classes e helpers visuais compartilhados (separados de ui.tsx por causa do fast refresh). */

export const inputClass =
  'w-full rounded-control border border-line-strong bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-subtle focus:border-focus focus:ring-2 focus:ring-focus/20'

export const labelClass = 'mb-1 block text-sm font-medium text-ink-muted'

export const cardClass =
  'rounded-panel border border-line bg-surface p-5'

const buttonBase =
  'inline-flex items-center justify-center gap-2 rounded-control px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-60'

export const buttonClass = {
  primary: `${buttonBase} bg-primary text-on-primary hover:bg-primary-hover`,
  secondary: `${buttonBase} border border-line-strong bg-surface text-ink hover:bg-sunken`,
  danger: `${buttonBase} bg-red-600 text-white hover:bg-red-500`,
  ghost: `${buttonBase} text-ink-muted hover:bg-sunken`,
} as const

export function initialsOf(name?: string | null) {
  return (name || 'U')
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}
