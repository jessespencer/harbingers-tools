import { ChevronDown } from 'lucide-react'
import type { SelectHTMLAttributes } from 'react'

/**
 * A native <select> with the browser's arrow swapped for our own chevron, set
 * in from the edge (as in Park Pulse). Native menu and keyboard behaviour stay.
 * `className` styles the field; the wrapper takes `wrapperClassName`.
 */
export function Select({ className = '', wrapperClassName = '', children, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { wrapperClassName?: string }) {
  return (
    <div className={`relative ${wrapperClassName}`}>
      <select {...props} className={`${className} w-full appearance-none !pr-10 cursor-pointer`}>{children}</select>
      <ChevronDown size={16} strokeWidth={1.75} aria-hidden className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
    </div>
  )
}
