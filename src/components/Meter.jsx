/** Segmented LED meter, as on Punch List: lit segments glow green. */
export function Meter({ lit, segments = 24, height = 10, gap = 2, label }) {
  return (
    <div className="flex w-full" style={{ height, gap }} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={segments} aria-valuenow={lit}>
      {Array.from({ length: segments }, (_, i) => (
        <span key={i} className={`seg ${i < lit ? 'seg-done' : ''}`} />
      ))}
    </div>
  );
}
