import { useState, type ReactNode } from 'react';
import type { FoundationId } from '../data/foundationGuides';

const brass = '#ffc476',
  blue = '#85baff',
  green = '#67e6bc';

function block(x: number, y: number, w: number, title: string, detail: string, color = blue) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect y="-30" width={w} height="60" rx="10" fill="#101722" />
      <rect
        y="-30"
        width={w}
        height="60"
        rx="10"
        stroke={color}
        strokeOpacity=".6"
        fill={color}
        fillOpacity=".055"
      />
      <text x={w / 2} y="-3">
        {title}
      </text>
      <text className="signal" x={w / 2} y="17" fill={color}>
        {detail}
      </text>
    </g>
  );
}

function wire(d: string) {
  return (
    <path
      d={d}
      fill="none"
      stroke="#a1adbf"
      strokeWidth="1.6"
      strokeLinejoin="round"
      markerEnd="url(#tip)"
    />
  );
}

function label(x: number, y: number, text: string, color = brass) {
  return (
    <text className="signal" x={x} y={y} fill={color}>
      {text}
    </text>
  );
}

function strip(x: number, y: number, count: number, step: number, lit: number[], color = green) {
  return Array.from({ length: count }, (_, i) => (
    <rect
      key={i}
      x={x + i * step}
      y={y}
      width={step - 4}
      height="16"
      rx="3"
      fill={lit.includes(i) ? color : '#344259'}
    />
  ));
}

const diagrams = {
  'foundations-f01': {
    caption:
      'Follow “cat” from the left to its table row, then see how the row gives it a place near related words.',
    art: (
      <>
        {block(24, 125, 112, 'Text', '“cat”', brass)}
        {wire('M136 125H172')}
        {block(175, 125, 142, 'Tokenizer', 'ID 2841', brass)}
        {wire('M317 125H353')}
        {block(356, 125, 188, 'Embedding lookup', '4,096 numbers')}
        {[49, 71, 178, 200].map((y) => (
          <g key={y}>{strip(364, y, 11, 16, [], blue)}</g>
        ))}
        {wire('M544 125H594')}
        {block(597, 125, 216, 'Meaning space', 'learned position', green)}
        <path d="M632 72L689 51L756 69" stroke={green} fill="none" strokeDasharray="3 4" />
        {['cat', 'kitten', 'dog'].map((word, i) => (
          <g key={word}>
            <circle cx={[632, 689, 756][i]} cy={[72, 51, 69][i]} r="5" fill={green} />
            {label([632, 689, 756][i], [58, 37, 55][i], word, green)}
          </g>
        ))}
        {[650, 705, 760].map((x, i) => (
          <g key={x} transform={`translate(${x} 190) rotate(${i * 60 - 45})`}>
            <circle r="13" fill="#211f1b" stroke={brass} />
            <path d="M0 -5V-13" stroke={brass} strokeWidth="3" />
          </g>
        ))}
        {label(705, 228, 'Weight knobs')}
      </>
    ),
  },
  'foundations-f02': {
    caption:
      'Follow the top two paths to see which tokens match, then trace the lower path to see what those tokens contribute.',
    art: (
      <>
        {block(20, 116, 130, 'Token vector', 'input', brass)}
        {wire('M150 116H187')}
        {wire('M168 116V46H187')}
        {wire('M168 116V186H187')}
        {block(190, 46, 115, 'Query', 'q_proj')}
        {block(190, 116, 115, 'Key', 'k_proj')}
        {block(190, 186, 115, 'Value', 'v_proj', green)}
        {wire('M305 46H325V68H353')}
        {wire('M305 116H325V94H353')}
        {block(356, 81, 126, 'RoPE', 'rotate Q, K', brass)}
        {wire('M482 81H525')}
        {block(528, 81, 126, 'Softmax', 'match shares')}
        {wire('M591 111V163')}
        {wire('M305 186H568')}
        <circle cx="591" cy="186" r="19" stroke={green} fill="#122922" />
        <text x="591" y="191">
          Σ
        </text>
        {wire('M610 186H676V116H703')}
        {block(706, 116, 114, 'Output', 'o_proj', green)}
        {label(418, 173, 'weighted values', green)}
        {label(126, 242, 'Sliding window')}
        {strip(194, 229, 19, 24, [13, 14, 15, 16, 17, 18])}
        {label(741, 242, 'recent tokens', green)}
      </>
    ),
  },
  'foundations-f11': {
    caption:
      'Trace the original row along the top while the lower path builds a change to add back on the right.',
    art: (
      <>
        {block(20, 64, 128, 'Input', 'x', brass)}
        {wire('M148 64H675')}
        {label(413, 49, 'Residual highway · x')}
        {wire('M166 64V168H190')}
        {block(193, 168, 118, 'RMSNorm', 'rescale')}
        {wire('M311 168H329V127H346')}
        {wire('M329 168V207H346')}
        {label(436, 86, 'SwiGLU split')}
        {block(349, 127, 174, 'SiLU valve', 'gate_proj')}
        {block(349, 207, 174, 'Expander', 'up_proj')}
        {wire('M523 127H550V146')}
        {wire('M523 207H550V190')}
        <circle cx="550" cy="168" r="18" fill="#192534" stroke={blue} />
        <text x="550" y="173">
          ×
        </text>
        {wire('M568 168H600')}
        {block(603, 168, 140, 'down_proj', 'delta', green)}
        {wire('M743 168H750V97')}
        {block(678, 64, 144, 'Add back', 'x + delta', green)}
      </>
    ),
  },
  'foundations-f03': {
    caption:
      'Read across the scores and chances, then follow the correct token’s share into the loss calculation.',
    art: (
      <>
        {block(18, 110, 126, 'Final vector', 'one row', brass)}
        {wire('M144 110H173')}
        {block(176, 110, 150, 'Vocab matrix', 'logits')}
        {wire('M326 110H355')}
        {block(358, 110, 136, 'Softmax', 'probabilities')}
        {wire('M494 110H523')}
        {block(526, 110, 136, 'True word', 'check target', brass)}
        {wire('M662 110H691')}
        {block(694, 110, 128, 'Loss', '-log p', green)}
        {label(758, 62, 'Cross-entropy', green)}
        {['slept', 'ran', 'sat'].map((t, i) => (
          <g key={t}>
            {label(311, 173 + i * 27, t, i ? blue : brass)}
            <rect
              x="358"
              y={162 + i * 27}
              width={[130, 78, 52][i]}
              height="13"
              rx="3"
              fill={i ? blue : brass}
            />
            {label(526, 173 + i * 27, ['50%', '30%', '20%'][i], i ? blue : brass)}
          </g>
        ))}
        {wire('M551 169H594V143')}
      </>
    ),
  },
  'foundations-f04': {
    caption:
      'Follow one error to the right, then loop back with the updated weights for the next prediction.',
    art: (
      <>
        {block(18, 98, 154, 'Forward pass', 'save activations', brass)}
        {wire('M172 98H195')}
        {block(198, 98, 102, 'Loss', 'error', brass)}
        {wire('M300 98H323')}
        {block(326, 98, 148, 'Backward pass', 'gradients')}
        {wire('M474 98H497')}
        {block(500, 98, 146, 'AdamW', 'momentum')}
        {label(573, 154, '+ step scale', blue)}
        {wire('M646 98H669')}
        {block(672, 98, 150, 'Weight update', 'smoothed step', green)}
        {wire('M95 68V33H400V65')}
        {label(248, 56, 'saved results')}
        {wire('M747 128V210H95V131')}
        {label(420, 198, 'next batch', green)}
      </>
    ),
  },
  'foundations-f05': {
    caption:
      'Compare the cores on the left, then follow data between memory and the workbench to see what training can afford to keep.',
    art: (
      <>
        {block(20, 64, 170, 'CPU', 'few big cores', brass)}
        {block(20, 190, 170, 'GPU', 'thousands of cores')}
        {strip(29, 104, 4, 39, [0, 1, 2, 3], brass)}
        {strip(
          29,
          132,
          14,
          11,
          Array.from({ length: 14 }, (_, i) => i),
          blue,
        )}
        {wire('M190 190H235')}
        {block(238, 190, 178, 'SRAM workbench', '228 KB/SM')}
        {wire('M308 160V97')}
        {wire('M346 94V157')}
        {block(238, 64, 178, 'HBM warehouse', '141 GB · 4.8 TB/s', brass)}
        {wire('M416 64H459')}
        {block(462, 64, 158, 'Training OOM', '141 GiB needed', brass)}
        {wire('M541 94V157')}
        {block(462, 190, 158, 'TapeSAC', 'save less', green)}
        {wire('M620 190H657')}
        {block(660, 190, 160, 'Recompute', 'cheap results', green)}
        {label(740, 69, 'weights')}
        {label(740, 91, '+ saved results')}
        {label(740, 113, '+ updates')}
      </>
    ),
  },
  'foundations-f06': {
    caption:
      'Compare the memory trips on the left, then follow a block of math into a sequence the GPU can replay.',
    art: (
      <>
        {block(20, 65, 156, 'Unfused', '3 HBM trips', brass)}
        {block(20, 191, 156, 'Fused kernel', '1 HBM trip', green)}
        {[211, 277, 343].map((x) => (
          <g key={x}>{wire(`M${x} 48v34h34V48`)}</g>
        ))}
        {label(294, 32, 'HBM', brass)}
        {label(294, 105, 'read + write × 3')}
        {wire('M211 172V206H377V172')}
        {label(294, 158, 'HBM', green)}
        {label(294, 194, 'in SRAM', green)}
        {strip(242, 216, 3, 36, [0, 1, 2])}
        {wire('M397 191H429')}
        {block(432, 191, 146, 'GEMM tile', 'reuse a block')}
        {[43, 65, 87, 109].map((y, i) => (
          <g key={y}>{strip(459, y, 4, 24, i < 2 ? [0, 1] : [], blue)}</g>
        ))}
        {wire('M578 191H626')}
        {block(629, 191, 190, 'CUDA Graph', 'record launch list', green)}
        {wire('M661 95H782V56H661V79')}
        {label(722, 122, 'replay', green)}
      </>
    ),
  },
  'foundations-f07': {
    caption:
      'Read the top row for what changes during training and the bottom row for which experts run for one token.',
    art: (
      <>
        {block(22, 66, 192, 'Frozen base', 'fixed weights', brass)}
        <text x="245" y="71">
          +
        </text>
        {block(276, 66, 176, 'LoRA adapter', 'tiny A × B', blue)}
        {wire('M452 66H604')}
        {block(607, 66, 209, 'Combined result', 'only A, B train', green)}
        {block(22, 190, 192, 'MoE router', 'score 128 experts', brass)}
        {wire('M214 190H273')}
        {block(276, 190, 176, 'Top-K', 'pick best scores')}
        {wire('M452 190H487')}
        {[158, 182, 206].map((y, i) => (
          <g key={y}>{strip(495, y, 5, 17, [1, 2, 1].slice(i, i + 1))}</g>
        ))}
        {wire('M580 190H604')}
        {block(607, 190, 209, 'Sparse compute', 'run selected experts', green)}
      </>
    ),
  },
  'foundations-f08': {
    caption:
      'Compare the two link speeds, then follow the tokens as they cross to the GPUs holding their chosen experts.',
    art: (
      <>
        {label(118, 44, '8 × H200 GPUs')}
        {Array.from({ length: 8 }, (_, i) => (
          <g key={i}>
            <rect
              x={37 + (i % 4) * 42}
              y={71 + Math.floor(i / 4) * 65}
              width="34"
              height="48"
              rx="6"
              stroke={blue}
              fill="#172336"
            />
            {label(54 + (i % 4) * 42, 100 + Math.floor(i / 4) * 65, String(i + 1), blue)}
          </g>
        ))}
        {label(118, 212, '16 experts each', blue)}
        {wire('M205 128H229V67H255')}
        {wire('M229 128V189H255')}
        {block(258, 67, 174, 'PCIe bottleneck', '128 GB/s', brass)}
        {block(258, 189, 174, 'NVLink mesh', '900 GB/s · ~7×', green)}
        {wire('M432 189H475')}
        {Array.from({ length: 4 }, (_, i) => (
          <g key={i}>
            {Array.from({ length: 4 }, (_, j) => (
              <path
                key={j}
                d={`M487 ${77 + i * 36}L596 ${77 + j * 36}`}
                stroke={i === j ? blue : green}
                opacity=".65"
              />
            ))}
            {[487, 596].map((x) => (
              <circle key={x} cx={x} cy={77 + i * 36} r="6" fill={green} />
            ))}
          </g>
        ))}
        {label(542, 47, 'All-to-all', green)}
        {wire('M606 131H639')}
        {block(642, 131, 178, 'Token dispatch', 'expert parallelism', green)}
      </>
    ),
  },
  'foundations-f09': {
    caption:
      'Compare the gaps from one to two across the top, then follow the lower path to check a result rounded just once.',
    art: (
      <>
        {['FP32', 'BF16', 'FP8 E4M3'].map((name, i) => (
          <g key={name} transform={`translate(${29 + i * 280} 0)`}>
            {block(
              0,
              55,
              222,
              name,
              ['8.3M ticks', '128 ticks', '8 ticks'][i],
              [blue, green, brass][i],
            )}
            {Array.from({ length: [111, 33, 9][i] }, (_, j) => (
              <path
                key={j}
                d={`M${(j * 222) / [110, 32, 8][i]} 100v21`}
                stroke={[blue, green, brass][i]}
                strokeWidth="1.5"
              />
            ))}
            {label(0, 140, '1')}
            {label(222, 140, '2')}
          </g>
        ))}
        {wire('M251 55H306')}
        {wire('M531 55H586')}
        {block(29, 202, 222, 'Multiply and add', 'a × b + c')}
        {wire('M251 202H306')}
        {block(309, 202, 222, 'FMA', 'single rounding', brass)}
        {wire('M531 202H586')}
        {block(589, 202, 222, 'Parity check', '0.0 ULP = match', green)}
      </>
    ),
  },
  'foundations-f10': {
    caption:
      'Follow the proposed change through both checks, then match the receipt to the file before starting the GPU trial.',
    art: (
      <>
        {block(19, 130, 160, 'Proposed PTX', 'kernel rewrite', brass)}
        {wire('M179 130H203V65H228')}
        {wire('M203 130V195H228')}
        {block(231, 65, 186, 'Z3 SMT solver', 'all 2³² inputs')}
        {block(231, 195, 186, 'Lean 4', 'check proof')}
        {wire('M417 65H445V116H474')}
        {wire('M417 195H445V144H474')}
        {block(477, 130, 154, 'Receipt', 'SHA-256', brass)}
        {wire('M631 130H667')}
        {block(670, 130, 150, 'GPU trial', 'matching file', green)}
        {label(324, 134, 'stated rules', blue)}
        {label(554, 187, 'code fingerprint')}
      </>
    ),
  },
} satisfies Record<FoundationId, { caption: string; art: ReactNode }>;

export function FoundationDiagram({ id }: { id: FoundationId }) {
  const [zoomed, setZoomed] = useState(false);
  const { caption, art } = diagrams[id];
  return (
    <figure className={'diagram-wrap' + (zoomed ? ' zoomed' : ' fit')}>
      <div className="diagram-label-row">
        <span className="diagram-title">Signal flow</span>
        <button
          type="button"
          className="map-zoom-btn"
          onClick={() => setZoomed((z) => !z)}
          aria-pressed={zoomed}
        >
          {zoomed ? 'Fit view' : 'Zoom 1:1'}
        </button>
      </div>
      <div className="foundation-map">
        <div className="map-scroll" tabIndex={0} role="region" aria-label="Signal flow">
          <svg viewBox="0 0 840 260" role="img" aria-labelledby="flow-title flow-description">
            <title id="flow-title">How It Fits Together</title>
            <defs>
              <marker id="tip" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                <path d="M0 0L6 3L0 6Z" fill="#a1adbf" />
              </marker>
            </defs>
            {art}
          </svg>
        </div>
      </div>
      <figcaption id="flow-description" className="diagram-caption">
        {caption}
      </figcaption>
    </figure>
  );
}
