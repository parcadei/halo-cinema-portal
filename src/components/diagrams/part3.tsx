import type { ReactNode } from 'react';

const crimson = '#fda4af',
  emerald = '#6ee7b7',
  brass = '#f5b95b',
  sapphire = '#93c5fd';

const backgrounds = {
  [crimson]: '#311b20',
  [emerald]: '#122b29',
  [brass]: '#2b2113',
  [sapphire]: '#132238',
};

function label(x: number, y: number, text: string, color: string) {
  return (
    <text
      className="signal"
      x={x}
      y={y}
      fill={color}
      fontFamily="'JetBrains Mono Variable', monospace"
      fontSize="12.5"
      fontWeight="500"
    >
      {text}
    </text>
  );
}

function block(
  x: number,
  y: number,
  w: number,
  title: string,
  detail: string,
  color: keyof typeof backgrounds,
) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect
        y="-30"
        width={w}
        height="60"
        rx="10"
        fill={backgrounds[color]}
        stroke={color}
        strokeOpacity=".6"
      />
      <text x={w / 2} y="-3">
        {title}
      </text>
      {label(w / 2, 17, detail, color)}
    </g>
  );
}

function strip(x: number, y: number, count: number, step: number, color: string) {
  return Array.from({ length: count }, (_, i) => (
    <rect key={i} x={x + i * step} y={y} width={step - 4} height="16" rx="3" fill={color} />
  ));
}

function diagram(id: string, title: string, caption: string, content: ReactNode, paths: string[]) {
  return {
    title,
    caption,
    art: (
      <svg
        viewBox="0 0 840 270"
        role="img"
        aria-label={title}
        textAnchor="middle"
        style={{
          display: 'block',
          width: '100%',
          minWidth: 760,
          height: 'auto',
          font: "650 16px 'Space Grotesk Variable', sans-serif",
          background: 'radial-gradient(#293140 0.8px, transparent 1px) 0 0 / 16px 16px, #0b0e14',
        }}
        fill="#f4f2ec"
      >
        <desc>{caption}</desc>
        <defs>
          <marker id={`${id}-tip`} markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
            <path d="M0 0L6 3L0 6Z" fill="#a1adbf" />
          </marker>
        </defs>
        {paths.map((d) => (
          <path
            key={d}
            d={d}
            fill="none"
            stroke="#a1adbf"
            strokeWidth="1.6"
            strokeLinejoin="round"
            markerEnd={`url(#${id}-tip)`}
          />
        ))}
        {content}
      </svg>
    ),
  };
}

export const part3Diagrams: Record<string, { title: string; caption: string; art: ReactNode }[]> = {
  'opt-hf': [
    diagram(
      'hf-ce',
      'Fitting 32k With Zero Gradient Checkpointing',
      'Full logits exhaust memory at 32k. Dropping masked tokens and computing cross-entropy in chunks brings the peak to 127.4 GiB with gradient checkpointing off.',
      <>
        {block(24, 68, 242, 'Full logits', '151k vocabulary', crimson)}
        {label(418, 48, 'All token positions', sapphire)}
        {strip(310, 60, 12, 18, sapphire)}
        {block(566, 68, 250, '32k OOM', 'out of memory', crimson)}

        {block(24, 192, 242, 'Compacted chunked CE', 'drops masked tokens', emerald)}
        {label(418, 172, 'Retained tokens', brass)}
        {strip(337, 184, 4, 18, brass)}
        {strip(431, 184, 4, 18, brass)}
        {block(566, 192, 250, '32k rescued at 127.4 GiB', 'gradient_checkpointing false', emerald)}
      </>,
      ['M266 68H301', 'M532 68H563', 'M266 192H328', 'M508 192H563'],
    ),
    diagram(
      'hf-fp8',
      'Gated Hopper SM90 FP8 Routing',
      'At 4,096 tokens or more, interior MLPs use FP8. Short sequences and sensitive edges stay in BF16. The run reached 1.158x with all 398 parameters accounted for.',
      <>
        {block(20, 135, 164, 'Sequence tokens', 'input length', sapphire)}
        {block(214, 135, 162, 'Precision gate', '>= 4,096 tokens', brass)}
        {block(416, 68, 230, 'Interior MLPs', 'SM90 FP8 Tensor Cores', emerald)}
        {block(416, 202, 230, 'Stay in BF16', 'short seqs, sensitive edges', sapphire)}
        {block(686, 135, 134, '1.158x', '398/398 params', emerald)}
      </>,
      [
        'M184 135H211',
        'M376 135H401V68H413',
        'M401 135V202H413',
        'M646 68H661V122H683',
        'M646 202H661V148H683',
      ],
    ),
  ],
  'opt-gpt-oss': [
    diagram(
      'oss-pack',
      'Unpacked 435 Tensors vs Native Interleaved Packed 387 Tensors',
      'Packing gate and up projections together removes one HBM read and one grouped GEMM. All three runs that ran out of memory now fit, with no frozen parameters.',
      <>
        {label(146, 30, 'Unpacked · 435 tensors', crimson)}
        {block(24, 76, 244, 'Split projections', 'gate_proj + up_proj', crimson)}
        {block(312, 76, 216, '2x HBM reads', '3 grouped GEMMs', crimson)}
        {block(572, 76, 244, '3/9 OOMs', '3 runs out of memory', crimson)}

        {label(146, 156, 'Packed · 387 tensors', emerald)}
        {block(24, 202, 244, 'Native interleaved', 'gate_up_proj', brass)}
        {block(312, 202, 216, '1x HBM read', '2 grouped GEMMs', emerald)}
        {block(572, 202, 244, '3/3 OOM rescues', '1.142x · 0 frozen params', emerald)}
      </>,
      ['M268 76H309', 'M528 76H569', 'M268 202H309', 'M528 202H569'],
    ),
    diagram(
      'oss-sync',
      'Killing the 91.5 ms Host-Sync Bubble',
      'Reading a scalar on the CPU stalls the GPU for 91.5 ms every step. The asynchronous EP2 pipeline keeps both H200s running and peaks at 109.1 GiB.',
      <>
        {block(24, 60, 204, 'GPU stream', 'step in flight', sapphire)}
        {block(272, 60, 262, 'Host CPU scalar read', 'synchronous', crimson)}
        {block(578, 60, 238, '91.5 ms dead-air stall', 'every step', crimson)}
        {strip(26, 104, 10, 18, sapphire)}
        <rect
          x="206"
          y="104"
          width="342"
          height="16"
          rx="3"
          fill="#311b20"
          stroke={crimson}
          strokeDasharray="4 4"
        />
        {strip(550, 104, 15, 18, sapphire)}

        {block(24, 188, 204, 'Async pipeline', '2x H200 · EP2', brass)}
        {block(272, 188, 262, 'Continuous execution', 'no host wait', emerald)}
        {block(578, 188, 238, '109.1 GiB peak', 'GPU memory', emerald)}
        {strip(26, 232, 44, 18, emerald)}
      </>,
      ['M228 60H269', 'M534 60H575', 'M228 188H269', 'M534 188H575'],
    ),
  ],
};
