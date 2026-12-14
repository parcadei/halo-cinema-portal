import { useId, type ReactNode } from 'react';

const crimson = { ink: '#fda4af', fill: '#311b20' },
  emerald = { ink: '#6ee7b7', fill: '#122b29' },
  brass = { ink: '#f5b95b', fill: '#2b2113' },
  sapphire = { ink: '#93c5fd', fill: '#132238' };

function MapArt({ label, children }: { label: string; children: ReactNode }) {
  const tip = useId();
  return (
    <svg
      viewBox="0 0 840 270"
      role="img"
      aria-label={label}
      textAnchor="middle"
      fill="#f4f2ec"
      style={{
        display: 'block',
        width: '100%',
        minWidth: 760,
        height: 'auto',
        font: "650 16px 'Space Grotesk Variable', sans-serif",
        background: 'radial-gradient(#293140 0.8px, transparent 1px) 0 0 / 16px 16px, #0b0e14',
      }}
    >
      <defs>
        <marker id={tip} markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
          <path d="M0 0L6 3L0 6Z" fill="#a1adbf" />
        </marker>
      </defs>
      <g markerEnd={`url(#${tip})`}>{children}</g>
    </svg>
  );
}

function wire(d: string) {
  return <path d={d} fill="none" stroke="#a1adbf" strokeWidth="1.6" strokeLinejoin="round" />;
}

function signal(x: number, y: number, text: string, color: typeof brass) {
  return (
    <text
      className="signal"
      x={x}
      y={y}
      fill={color.ink}
      style={{ font: "500 12.5px 'JetBrains Mono Variable', monospace" }}
    >
      {text}
    </text>
  );
}

function block(x: number, y: number, w: number, title: string, detail: string, color: typeof brass) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect y="-30" width={w} height="60" rx="10" fill={color.fill} stroke={color.ink} strokeOpacity=".6" />
      <text x={w / 2} y="-3">{title}</text>
      {signal(w / 2, 17, detail, color)}
    </g>
  );
}

function cores(y: number, active: number, color: typeof brass) {
  return Array.from({ length: 16 }, (_, i) => (
    <rect key={i} x={38 + i * 11} y={y} width="8" height="16" rx="3"
      fill={i < active ? color.ink : '#344259'} />
  ));
}

export const part1Diagrams: Record<string, { title: string; caption: string; art: ReactNode }[]> = {
  'opt-mistral': [
    {
      title: 'Before vs After on 16 CPU Cores',
      caption:
        'Each square represents one CPU core. Using all 16 raised throughput by 72.255x, while total runtime fell from 83.7 to 27.1 seconds.',
      art: (
        <MapArt label="CPU use, input processing and throughput before and after parallelisation">
          {signal(125, 30, 'BEFORE', crimson)}
          {block(24, 72, 202, '1 core active', 'GIL · 15 idle', crimson)}
          {cores(111, 1, crimson)}
          {wire('M226 72H259')}
          {block(262, 72, 290, '1-byte regex', '11 Parquet columns · cold PyTorch', crimson)}
          {wire('M552 72H589')}
          {block(592, 72, 224, '83.7 s', '1,767.5 rows/s', crimson)}

          {signal(125, 158, 'AFTER', emerald)}
          {block(24, 200, 202, '16 cores active', '0 idle', emerald)}
          {cores(239, 16, emerald)}
          {wire('M226 200H259')}
          {block(262, 200, 290, '64B SIMD · deferred imports', 'Text-only Arrow IPC', emerald)}
          {wire('M552 200H589')}
          {block(592, 200, 224, '27.1 s', '127,713.9 rows/s', emerald)}
          {signal(704, 253, '72.255x throughput', emerald)}
        </MapArt>
      ),
    },
    {
      title: 'Zero-Copy Native Pipeline',
      caption:
        'Follow the text column across the top and back along the bottom. Longest-first packing preserved every bit in all four checks.',
      art: (
        <MapArt label="Parquet text flows through Arrow, SIMD scanning, per-core caches and packing to four matching outputs">
          {block(24, 65, 222, 'Parquet', 'Text column only', sapphire)}
          {wire('M246 65H306')}
          {block(309, 65, 222, 'Arrow IPC', 'Zero-copy', sapphire)}
          {wire('M531 65H591')}
          {block(594, 65, 222, 'Bitmask scanner', '64B SIMD', brass)}
          {wire('M705 95V172')}
          {block(594, 205, 222, 'Per-core L1/L2 cache', '125.5M tok/s', sapphire)}
          {wire('M594 205H534')}
          {block(309, 205, 222, 'BFD packing', 'Longest-first', brass)}
          {wire('M309 205H249')}
          {block(24, 205, 222, 'Bit-identical', '4/4 checks passed', emerald)}
        </MapArt>
      ),
    },
  ],
  'opt-inkling': [
    {
      title: 'The 32k Memory Cliff vs Fused SRAM',
      caption:
        'The unfused path exceeded 141 GiB. Fused Triton kernels and TapeSAC fit a 32k sequence on one GPU at 106.1 GiB.',
      art: (
        <MapArt label="At 32k x 1 the unfused path runs out of memory and the fused path fits">
          {block(24, 70, 222, 'Unfused attention', 'Softcap + CE', crimson)}
          {wire('M246 61H306')}
          {wire('M309 79H249')}
          {block(309, 70, 222, 'Repeated HBM trips', 'Read + write', crimson)}
          {wire('M531 70H591')}
          {block(594, 70, 222, '32k x 1 OOM', '>141 GiB', crimson)}

          {block(24, 195, 222, 'Fused Triton', 'Work in SRAM', emerald)}
          {wire('M246 195H306')}
          {block(309, 195, 222, 'TapeSAC', 'Selective recompute', emerald)}
          {wire('M531 195H591')}
          {block(594, 195, 222, '32k x 1 rescued', '106.1 GiB', emerald)}
          {signal(705, 249, '4.064x geomean', emerald)}
        </MapArt>
      ),
    },
    {
      title: 'TapeSAC Cost-Aware Planner + Batched SonicMoE',
      caption:
        'TapeSAC keeps expensive attention results and recomputes cheap norms and gates. SonicMoE batches expert work before the BF16 AdamW update.',
      art: (
        <MapArt label="TapeSAC splits layer operations by recompute cost before grouped GEMM and zero-sync AdamW">
          {block(24, 135, 154, 'Layer ops', 'TapeSAC input', sapphire)}
          {wire('M178 135H203')}
          {block(206, 135, 182, 'Profile bytes saved', 'per ms of recompute', brass)}
          {wire('M388 135H410V65H429')}
          {wire('M410 135V205H429')}
          {block(432, 65, 174, 'Keep in HBM', 'Expensive attention', sapphire)}
          {block(432, 205, 174, 'Recompute', 'Cheap norms + gates', brass)}
          {wire('M606 65H639')}
          {wire('M606 205H624V85H639')}
          {block(642, 65, 174, 'Batched SonicMoE', 'Grouped GEMM', brass)}
          {wire('M729 95V172')}
          {block(642, 205, 174, 'BF16 AdamW', 'Zero-sync', emerald)}
        </MapArt>
      ),
    },
  ],
};
