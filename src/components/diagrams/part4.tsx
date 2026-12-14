import type { ReactNode } from "react";

const crimson = ["#fda4af", "#311b20"],
  emerald = ["#6ee7b7", "#122b29"],
  brass = ["#f5b95b", "#2b2113"],
  sapphire = ["#93c5fd", "#132238"];

function label(x: number, y: number, text: string, [color]: string[]) {
  return (
    <text
      className="signal"
      x={x}
      y={y}
      fill={color}
      style={{ font: "500 12.5px 'JetBrains Mono Variable', monospace" }}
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
  tone: string[],
) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect
        y="-30"
        width={w}
        height="60"
        rx="10"
        fill={tone[1]}
        stroke={tone[0]}
        strokeOpacity=".6"
      />
      <text x={w / 2} y="-3">
        {title}
      </text>
      {label(w / 2, 17, detail, tone)}
    </g>
  );
}

function diagram(
  id: string,
  title: string,
  caption: string,
  wires: string[],
  blocks: ReactNode,
) {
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
          font: "650 16px 'Space Grotesk Variable', sans-serif",
          background:
            "radial-gradient(#293140 0.8px, transparent 1px) 0 0 / 16px 16px, #0b0e14",
        }}
      >
        <desc>{caption}</desc>
        <defs>
          <marker
            id={id}
            markerWidth="6"
            markerHeight="6"
            refX="5"
            refY="3"
            orient="auto"
          >
            <path d="M0 0L6 3L0 6Z" fill="#a1adbf" />
          </marker>
        </defs>
        <g
          fill="none"
          stroke="#a1adbf"
          strokeWidth="1.6"
          strokeLinejoin="round"
          markerEnd={`url(#${id})`}
        >
          {wires.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
        {blocks}
      </svg>
    ),
  };
}

export const part4Diagrams: Record<
  string,
  { title: string; caption: string; art: ReactNode }[]
> = {
  "opt-gemma": [
    diagram(
      "gemma-overlap-tip",
      "Serial Compute/Transfer vs Phase-Split Overlap",
      "Computing phase A while transferring phase B keeps both H200s busy for a 1.072x speedup.",
      [
        "M234 54H277",
        "M396 54H439",
        "M652 54H697",
        "M442 148H480V170H521",
        "M442 222H480V200H521",
      ],
      <>
        {block(24, 54, 210, "Compute", "serial", crimson)}
        {block(280, 54, 116, "Wait", "idle", crimson)}
        {block(442, 54, 210, "Transfer", "serial", crimson)}
        {block(700, 54, 116, "Wait", "idle", crimson)}
        {label(107, 181, "Phase split", brass)}
        {label(107, 201, "same interval", emerald)}
        {block(190, 148, 252, "Compute", "Phase A", emerald)}
        {block(190, 222, 252, "Transfer", "Phase B", emerald)}
        {block(
          524,
          185,
          292,
          "Continuous 2x H200 Utilisation",
          "1.072x",
          emerald,
        )}
      </>,
    ),
    diagram(
      "gemma-rescue-tip",
      "3/3 Book OOM Rescues + 0.0 ULP Inline PTX",
      "The cached mask and TapeSAC brought all three runs within memory limits. Z3 proved the inline PTX matched exactly.",
      ["M144 125V207H287", "M420 125V174", "M696 125V207H553"],
      <>
        {label(144, 38, "Book OOMs", crimson)}
        {label(420, 38, "Peak memory", sapphire)}
        {label(696, 38, "Numerical parity", brass)}
        {block(24, 95, 240, "Sliding-Window Mask", "cached", sapphire)}
        {block(300, 95, 240, "TapeSAC", "116.5 GiB peak", brass)}
        {block(576, 95, 240, "Z3-Proven Inline PTX", "0.0 ULP", emerald)}
        {block(
          290,
          207,
          260,
          "Step-2 PASS",
          "3/3 rescued · 0 waivers",
          emerald,
        )}
      </>,
    ),
  ],
  "halo-ptx-verifier": [
    diagram(
      "halo-proof-tip",
      "Random GPU Testing vs Exhaustive Formal Proof",
      "Random tests can miss rare rounding differences. Z3 checks all 2^32 float inputs, and Lean checks the proof.",
      ["M214 70H253", "M562 70H601", "M214 200H253", "M562 200H601"],
      <>
        {block(24, 70, 190, "Sampled Inputs", "random GPU tests", crimson)}
        {block(
          256,
          70,
          306,
          "Misses NaN and subnormals",
          "also misses 1-ULP splits",
          crimson,
        )}
        {block(
          604,
          70,
          212,
          "Silent Parity Failure",
          "mismatch undetected",
          crimson,
        )}
        {block(24, 200, 190, "Z3 SMT", "all 2^32 float inputs", emerald)}
        {block(256, 200, 306, "Lean 4.34", "463 declarations", emerald)}
        {block(604, 200, 212, "Proved on CPU", "3.88 s", emerald)}
      </>,
    ),
    diagram(
      "halo-receipt-tip",
      "Proof-Before-Silicon Pipeline",
      "Check the rewrite with Z3 and Lean, then match the PTX to its SHA-256 receipt before running it on H200.",
      [
        "M176 135H198V65H217",
        "M198 135V205H217",
        "M410 65H432V120H451",
        "M410 205H432V150H451",
        "M630 135H667",
      ],
      <>
        {block(24, 135, 152, "Proposed PTX", "rewrite", brass)}
        {block(220, 65, 190, "Z3 Bit-Vector", "equivalence", brass)}
        {block(220, 205, 190, "Lean 4.34", "proof", brass)}
        {block(454, 135, 176, "SHA-256 Receipt", "tamper-evident", sapphire)}
        {block(670, 135, 146, "Safe H200", "execution", emerald)}
      </>,
    ),
  ],
};
