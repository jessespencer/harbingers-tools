export function Stat({ label, value, color, tip }: { label: string; value: number | string; color?: string; tip?: string }) {
  return (
    <div className="flex flex-col gap-1.5" data-tip={tip}>
      <span className="label flex items-center gap-1.5">
        {color && <span className="size-1.5 rounded-full" style={{ background: color, boxShadow: `0 0 6px ${color}` }} />}{label}
      </span>
      <span className="font-mono text-xl tabular-nums leading-none">{value}</span>
    </div>
  )
}
