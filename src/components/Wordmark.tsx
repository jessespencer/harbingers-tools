import logo from '../assets/harbingers-logo.svg'

/**
 * The Harbingers script wordmark. Drawn as a mask so it takes its colour from
 * the theme (`color`), like the plugins' bronze sign-off. Height sets the size.
 */
export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span role="img" aria-label="Harbingers"
      className={`inline-block shrink-0 aspect-[104/32] bg-current ${className}`}
      style={{ mask: `url(${logo}) center / contain no-repeat`, WebkitMask: `url(${logo}) center / contain no-repeat` }} />
  )
}
