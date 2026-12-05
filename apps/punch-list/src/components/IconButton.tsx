import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> & {
  /** Accessible name; also the tooltip unless `tip` is given. Required, so an icon button can't ship unlabelled. */
  label: string
  /** Shorter tooltip text, if the accessible name is long. */
  tip?: string
  /** Keyboard shortcut shown in the tooltip. */
  tipKey?: string
  /** Pressed / open look. */
  active?: boolean
  /** `chip`: the 32px bordered toolbar button. `ghost`: borderless, for inside panels and dialogs. */
  variant?: 'chip' | 'ghost'
  children: ReactNode
}

/** Icon-only button with a label, a styled tooltip and a 44px touch target. */
export const IconButton = forwardRef<HTMLButtonElement, Props>(function IconButton(
  { label, tip, tipKey, active, variant = 'chip', className = '', children, type = 'button', ...rest }, ref,
) {
  const look = variant === 'chip'
    ? `size-8 rounded-md border ${active ? 'border-[var(--line-2)] bg-[var(--panel-2)] text-[var(--text)]' : 'border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--text)] hover:border-[var(--line-2)]'}`
    : `size-7 rounded-md ${active ? 'bg-[var(--hover-2)] text-[var(--text)]' : 'text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--hover-2)]'}`
  return (
    <button ref={ref} type={type} aria-label={label} data-tip={tip ?? label} data-tip-key={tipKey}
      className={`hit grid place-items-center shrink-0 transition-colors active:scale-[.96] ${look} ${className}`} {...rest}>
      {children}
    </button>
  )
})
