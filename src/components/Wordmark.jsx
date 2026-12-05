import logo from '../assets/harbingers-logo.svg';

/**
 * The Harbingers script wordmark, as in Punch List. Drawn as a mask so it takes
 * its color from the theme (`color`). Height sets the size.
 */
export function Wordmark({ className = '' }) {
  return (
    <span
      role="img"
      aria-label="Harbingers"
      className={`inline-block shrink-0 aspect-[104/32] bg-current ${className}`}
      style={{ mask: `url(${logo}) center / contain no-repeat`, WebkitMask: `url(${logo}) center / contain no-repeat` }}
    />
  );
}
