import { formatNaira } from '@unigate/shared';

export function RevenueChart({ days }: { days: { label: string; naira: number }[] }) {
  const max = Math.max(1, ...days.map((d) => d.naira));
  const W = 720, H = 180, pad = 24, bw = (W - pad * 2) / days.length;
  const total = days.reduce((s, d) => s + d.naira, 0);
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H + 24}`} role="img" aria-labelledby="rc-t rc-d" className="w-full">
        <title id="rc-t">Revenue, last 30 days</title>
        <desc id="rc-d">Total {formatNaira(total)}. Highest day {formatNaira(max)}.</desc>
        <line x1={pad} x2={W - pad} y1={H} y2={H} stroke="#E2E8F0" />
        {days.map((d, i) => {
          const h = (d.naira / max) * (H - 16);
          return (<g key={i}><rect x={pad + i * bw + 2} y={H - h} width={Math.max(2, bw - 4)} height={h} rx={2} fill="var(--color-accent)"><title>{`${d.label}: ${formatNaira(d.naira)}`}</title></rect>
            {i % 5 === 0 && <text x={pad + i * bw} y={H + 16} fontSize="10" fill="#475569">{d.label}</text>}</g>);
        })}
      </svg>
    </figure>
  );
}
