import type { ReactNode } from 'react';

const red = ['#fda4af', '#311b20'];
const green = ['#6ee7b7', '#122b29'];
const brass = ['#f5b95b', '#2b2113'];
const blue = ['#93c5fd', '#132238'];

function diagram(id: string, title: string, caption: string, content: ReactNode) {
  return {
    title,
    caption,
    art: (
      <svg
        viewBox="0 0 840 270"
        role="img"
        aria-label={title}
        textAnchor="middle"
        fill="#f4f2ec"
        style={{
          display: 'block', width: '100%', minWidth: 760, height: 'auto',
          background: 'radial-gradient(#293140 .8px, transparent 1px) 0 0 / 16px 16px, #0b0e14',
          font: '650 16px "Space Grotesk Variable", sans-serif',
        }}
      >
        <desc>{caption}</desc>
        <defs>
          <marker id={id} markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
            <path d="M0 0L6 3L0 6Z" fill="#a1adbf" />
          </marker>
        </defs>
        <g markerEnd={`url(#${id})`}>{content}</g>
      </svg>
    ),
  };
}

function label(x: number, y: number, text: string, [color] = brass) {
  return (
    <text className="signal" x={x} y={y} fill={color}
      style={{ font: '500 12.5px "JetBrains Mono Variable", monospace' }}>
      {text}
    </text>
  );
}

function block(x: number, y: number, w: number, title: string, detail: string, tone = blue) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect y="-32" width={w} height="64" rx="10" fill={tone[1]} stroke={tone[0]} strokeOpacity=".6" />
      <text x={w / 2} y="-3">{title}</text>
      {label(w / 2, 17, detail, tone)}
    </g>
  );
}

function wire(d: string) {
  return <path d={d} fill="none" stroke="#a1adbf" strokeWidth="1.6" strokeLinejoin="round" />;
}

export const part2Diagrams: Record<string, { title: string; caption: string; art: ReactNode }[]> = {
  'opt-nemotron': [
    diagram(
      'mamba-tip',
      'Hidden register spills vs register-resident Mamba-2',
      'When the scan runs out of registers, it silently moves state to HBM. Smaller tiles keep the state on chip.',
      <>
        {block(24, 60, 194, 'Baseline Mamba-2', 'untiled scan', red)}
        {wire('M218 60H270')}
        {block(274, 60, 292, 'Register overflow', 'state exceeds capacity', red)}
        {wire('M566 60H618')}
        {block(622, 60, 194, 'Silent HBM spills', 'half speed', red)}
        {block(24, 210, 194, 'Tiled scan', 'Mamba-2', green)}
        {wire('M218 210H270')}
        {block(274, 210, 292, 'State stays on chip', 'registers + SRAM', green)}
        {wire('M566 210H618')}
        {block(622, 210, 194, 'Zero spills', 'register-resident', green)}
        {label(121, 140, 'Scan state', blue)}
        {Array.from({ length: 12 }, (_, i) => (
          <g key={i}>
            <rect x={278 + i * 25} y="109" width="20" height="16" rx="3" fill={i < 8 ? blue[0] : red[0]} />
            <rect x={278 + i * 25} y="145" width="20" height="16" rx="3" fill={i < 8 ? green[0] : '#344259'} />
          </g>
        ))}
        <path d="M475 99V171" markerEnd="none" stroke={brass[0]} strokeDasharray="3 3" />
        {label(719, 121, 'Overflow to HBM', red)}
        {label(719, 157, 'Fits on chip', green)}
      </>,
    ),
    diagram(
      'ep8-tip',
      '8x H200 EP8 NVLink choreography',
      'The router groups tokens by destination. Eight H200s exchange the batches over NVLink, then run their MoE experts in parallel.',
      <>
        {block(20, 135, 104, 'Tokens', 'input')}
        {wire('M124 135H152')}
        {block(156, 135, 128, 'Router', 'by expert', brass)}
        {wire('M284 135H321')}
        {label(435, 28, '8x H200 GPUs · EP8', blue)}
        {block(325, 135, 220, 'NVLink exchange', 'batched all-to-all', brass)}
        {Array.from({ length: 8 }, (_, i) => {
          const x = 351 + (i % 4) * 56;
          const y = i < 4 ? 64 : 206;
          return (
            <g key={i}>
              <path d={`M${x} ${y}V${i < 4 ? 103 : 167}`} markerEnd="none" stroke={blue[0]} />
              <rect x={x - 22} y={y - 16} width="44" height="32" rx="6" fill={blue[1]} stroke={blue[0]} />
              {label(x, y + 4, String(i + 1), blue)}
            </g>
          );
        })}
        {wire('M545 135H566V76H590')}
        {block(594, 76, 222, 'MoE experts', 'parallel execution', brass)}
        {wire('M705 108V158')}
        {block(594, 194, 222, '2.035x live speedup', '44.63 GiB peak', green)}
      </>,
    ),
  ],
  'opt-meta': [
    diagram(
      'budget-tip',
      '55.5 GiB of frozen weights and the 32k memory cliff',
      'Both runs start with the same frozen weights. Chunked cross-entropy and TapeSAC bring the 32k peak down to 101.8 GiB. The 1.783x speedup is the geometric mean across shared runs.',
      <>
        {label(420, 25, 'H200 budget · 141 GiB per GPU · 32k tokens')}
        {[red, green].map((tone, i) => (
          <g key={i} transform={`translate(${24 + i * 416} 0)`}>
            {block(0, 76, 160, 'Frozen weights', '55.5 GiB')}
            <text x="175" y="81">+</text>
            {block(190, 76, 186, i ? 'Chunked CE' : 'Full logits', i ? '+ TapeSAC' : '+ full activations', i ? brass : red)}
            <rect y="129" width="376" height="16" rx="3" fill="#344259" />
            <rect y="129" width="148" height="16" rx="3" fill={blue[0]} />
            <rect x="150" y="129" width={i ? 121.5 : 226} height="16" rx="3" fill={tone[0]} />
            <path d="M376 121V153" stroke={tone[0]} strokeWidth="2" markerEnd="none" />
            {wire('M188 147V171')}
            {block(0, 207, 376, i ? '101.8 GiB peak' : 'OOM', i ? '-23 GiB at 4k x 5' : 'exceeds 141 GiB', tone)}
          </g>
        ))}
        {label(628, 260, '1.783x · pure BF16', green)}
      </>,
    ),
    diagram(
      'loss-tip',
      'Chunked cross-entropy flow',
      'Compute the loss for one slice of tokens at a time. Each slice still uses the full vocabulary, but the complete token-by-vocabulary grid never needs to fit in memory.',
      <>
        {block(20, 86, 164, 'Hidden states', '32,768 tokens')}
        {wire('M184 86H214')}
        {block(218, 86, 164, 'Slice into chunks', 'token rows', brass)}
        {wire('M382 86H412')}
        {block(416, 86, 188, 'Loss per chunk', 'no full vocab grid', brass)}
        {wire('M604 86H634')}
        {block(638, 86, 182, 'Exact gradients', 'BF16 · 7/7 GREEN', green)}
        {[0, 1, 2, 3].map((row) => (
          <g key={row} transform={`translate(0 ${145 + row * 19})`}>
            <rect x="40" width="124" height="16" rx="3" fill={blue[0]} />
            <rect x="238" width="124" height="16" rx="3" fill={row === 1 ? brass[0] : '#344259'} />
            {Array.from({ length: 8 }, (_, col) => (
              <rect key={col} x={432 + col * 20} width="16" height="16" rx="3"
                fill={row === 1 ? brass[0] : 'none'} stroke={row === 1 ? brass[0] : '#344259'} />
            ))}
            <rect x="667" width="124" height="16" rx="3" fill={green[0]} />
          </g>
        ))}
        {wire('M362 172H426')}
        {wire('M588 172H661')}
        {label(102, 246, 'All tokens', blue)}
        {label(300, 246, 'Active slice')}
        {label(510, 246, 'Full vocabulary')}
        {label(729, 246, 'All slices', green)}
      </>,
    ),
  ],
};
