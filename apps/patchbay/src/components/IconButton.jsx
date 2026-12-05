import { forwardRef } from 'react';

/**
 * Icon-only button with an accessible name and a styled tooltip.
 * `label` is required so an icon button can't ship unlabelled.
 * `chip`: the 32px bordered toolbar button. `ghost`: borderless, for inside panels.
 */
export const IconButton = forwardRef(function IconButton(
  { label, tip, tipKey, active, variant = 'chip', className = '', children, type = 'button', ...rest },
  ref,
) {
  if (!label) throw new Error('IconButton needs a label');
  const look = variant === 'chip'
    ? `size-8 rounded-md border ${active ? 'border-[var(--line-2)] bg-[var(--panel-2)] text-[var(--text)]' : 'border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--text)] hover:border-[var(--line-2)]'}`
    : `size-7 rounded-md ${active ? 'bg-[var(--hover-2)] text-[var(--text)]' : 'text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--hover-2)]'}`;
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      data-tip={tip ?? label}
      data-tip-key={tipKey}
      className={`hit grid place-items-center shrink-0 transition-colors active:scale-[.96] ${look} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
});
