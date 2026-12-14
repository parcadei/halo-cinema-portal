import type { CinemaTourSpec } from '../engine/cinema';
import { foundation01Cinema } from '../levels/foundation01';
import { foundation02Cinema } from '../levels/foundation02';
import { foundation03Cinema } from '../levels/foundation03';
import { foundation04Cinema } from '../levels/foundation04';
import { foundation05Cinema } from '../levels/foundation05';
import { foundation06Cinema } from '../levels/foundation06';
import { foundation07Cinema } from '../levels/foundation07';
import { foundation08Cinema } from '../levels/foundation08';
import { foundation09Cinema } from '../levels/foundation09';
import { foundation10Cinema } from '../levels/foundation10';
import { foundation11Cinema } from '../levels/foundation11';
import { mistralCinema } from '../levels/mistralCinema';
import { inklingCinema } from '../levels/inklingCinema';
import { nemotronCinema } from '../levels/nemotronCinema';
import { metaCinema } from '../levels/metaCinema';
import { hfCinema } from '../levels/hfCinema';
import { gptOssCinema } from '../levels/gptOssCinema';
import { gemmaCinema } from '../levels/gemmaCinema';
import { verifierCinema } from '../levels/verifierCinema';

export const episodes = [
  {
    tour: mistralCinema,
    title: 'Mistral',
    subtitle: 'Data Preparation',
    badge: '72.255×',
    hardware: '16 pinned x86_64 CPUs · C99 / PyArrow',
    checks: '4/4 bit-identical',
    hook: 'Sixteen CPU cores now prepare 127,713.9 rows per second with identical batch digests.',
    sections: [
      {
        heading: "Track 01: `opt-mistral` (72.255× CPU Data Prep & 64.593× Tokenization)",
        paragraphs: [],
        bullets: [
          "**Model:** `mistralai/Mistral-Small-4-119B-2603`",
          "**Category:** `data-processing`",
          "**Reference Row:** `mistral-small-4-data-processing-cpu16`",
          "**Companion Row:** `mistral-small-4-tokenization-cpu16`",
          "**Hardware:** `\"\"` (16 pinned x86_64 CPUs, CPU-only)",
          "**Branch:** `opt-mistral`",
          "**Team Lead:** `@parcadei`",
          "**Headline Result:** **72.255×** data-prep speedup (`1,767.5 → 127,713.9 rows/s`; launch-to-exit `83.7 s → 27.1 s`) and **64.593×** pure tokenization speedup (`1.94M → 125.51M text-tokens/s`; launch-to-exit `73.9 s → 19.7 s`) with bit-identical `batch_digests`",
        ],
      },
      {
        heading: "1. The Physical Problem: Fifteen Idle Cores and Cold-Launch Drag",
        paragraphs: [
          "Preparing 100,000 full web articles from `HuggingFaceFW/fineweb-edu` (`sample-10BT`) for Mistral Small 4 looks like an embarrassingly parallel CPU job. Splitting 100,000 independent documents across 16 pinned CPU cores should turn every core into an autonomous tokenization assembly line and saturate memory bandwidth within seconds. Yet Halo's baseline (`db5cca3f2f52`) took **83.7 seconds** from cold launch to process exit (`1,767.5 rows/s`), and profiling showed 15 of the 16 cores sitting mostly idle.",
          "Four concrete hardware and runtime bottlenecks forced those 15 cores to wait:",
        ],
        bullets: [
          "**Interpreter serialization:** Python enforces a traffic rule that allows only one thread at a time to execute Python bytecode, known as the **Global Interpreter Lock (GIL)**. Because the baseline pipeline orchestrated string splitting, batch assembly, and dataset iteration inside Python, 15 cores queued behind a single active thread while text processing crawled.",
          "**One-byte-at-a-time text scanning:** Before subword merging can even start, a tokenizer splits raw UTF-8 strings on spaces, punctuation, and numeric runs. The baseline drove a backtracking regular expression across each document character by character, turning linear scanning into tens of billions of tiny branches.",
          "**Full-table copies from compressed disk files:** Columnar dataset files store text, URLs, scores, and identifiers in separate vertical strips on disk, a compressed columnar layout called **Parquet**. Instead of extracting only the raw text strip, the baseline decoded whole row groups and bounced redundant copies between Apache Arrow buffers and Python objects.",
          "**GPU framework startup tax on a CPU-only command:** Halo benchmarks measure full **cold-launch wall time**, counting every millisecond from `python` process startup until output files close on disk. Every text-preparation launch eagerly imported PyTorch and CUDA modules before touching a single document, burning tens of seconds loading GPU libraries for a job that never touches a GPU.",
        ],
      },
      {
        heading: "2. What Broke Along the Way: Scalar Decoders and a Silent Serial Regression",
        paragraphs: [
          "Our early attempts proved that simply moving code from Python to C does not guarantee a win. First, we wrote custom scalar C99 decompressors for Snappy and Zstd so that C worker threads could unpack Parquet pages without calling PyArrow. When we timed that custom decoder against PyArrow's native vectorized C++ codecs (`cc13dd30`), our scalar C99 decoder lost because PyArrow already uses hardware-tuned decompression routines. We threw away the custom C99 page decompressors, kept PyArrow solely for fast columnar page decoding, and focused our custom C99 code strictly on pretokenization, merging, and packing.",
          "Second, midway through refactoring the loader, a single fallback path quietly serialized file reads across the 16 workers. Nothing crashed and output hashes stayed bit-identical, yet end-to-end throughput dropped from **56.172×** down to **32.189×**. End-to-end wall-clock profiling caught that regression immediately, so replacing the serialized fallback with lock-free streaming Parquet-to-Arrow workers pushed the pipeline from **56.172×** straight to **72.255×**.",
        ],
      },
      {
        heading: "3. How the Final Architecture Works, Step by Step",
        paragraphs: [
          "We rebuilt the preprocessing pipeline across `halo/data/preprocessed/native_text_engine.py`, `halo/data/preprocessed/text_batch.py`, `halo/data/preprocessed/prepare_dataset_tool.py`, `halo/data/preprocessed/tokenization.py`, and `halo/data/sources/loading.py` so every stage streams data across all 16 cores without touching Python's interpreter lock or leaking copies.",
        ],
      },
      {
        heading: "Step 1: Column-Projected Streaming Parquet into Zero-Copy Arrow Buffers",
        paragraphs: [
          "When a launch opens a local `fineweb-edu` Parquet shard, the loader reads the file footer and requests only the `text` column rather than materializing unused metadata columns (`cc13dd30`, `00fffa52`). From there, PyArrow's native C++ codecs decompress data pages dynamically across worker threads and expose raw string offsets straight into flat in-memory tables that both C and Python read at the same memory address without copying bytes, called **Arrow IPC** buffers. Keeping one shared address space eliminates the Python object churn that previously consumed gigabytes of memory bandwidth.",
        ],
      },
      {
        heading: "Step 2: 64-Byte Wide Bitmask Pretokenization Bypassing the GIL",
        paragraphs: [
          "With raw UTF-8 text sitting in contiguous memory, Halo compiles the embedded C99 engine inside `halo/data/preprocessed/native_text_engine.py` and invokes it through `ctypes`, releasing the GIL across 16 lock-free worker threads. Instead of advancing a regular expression one character at a time, each worker loads **64 bytes in a single CPU clock cycle** using wide vector instructions on x86_64 (`AVX2` or `AVX-512`, with `SSE2`, `NEON`, and scalar C fallbacks) and constructs a 64-bit mask marking whitespace, ASCII letters, digits, and UTF-8 continuation boundaries. Evaluating 64 bytes per tick via **SIMD bitmask pretokenization** slices a multi-kilobyte web document into pre-tokens in microseconds before any merge table lookup begins (`00fffa52`).",
        ],
      },
      {
        heading: "Step 3: Per-Core L1/L2 Token Piece Caches and Byte-Pair Encoding",
        paragraphs: [
          "Once pretokenization isolates word fragments, a tokenizer normally runs a greedy rulebook that repeatedly glues frequent adjacent characters together (for example turning `t` + `h` into `th` and then `th` + `e` into `the`), known as **Byte-Pair Encoding (BPE)**. Across 100,000 English documents, common pieces like `\" the\"`, `\" and\"`, and `\" of\"` appear tens of millions of times, so re-running merge priority queues on every occurrence wastes the bulk of CPU cycles. To eliminate redundant merges, each worker thread maintains a thread-local, lock-free **L1/L2 token piece cache** (`00fffa52`) keyed by fast `wyhash` fingerprints of short byte spans. Cache hits resolve a piece to its exact Mistral Small 4 token ID array in nanoseconds directly from CPU L1/L2 cache; when a rare technical term or URL misses both levels, the worker executes the exact BPE merge loop and inserts the result for future hits, lifting pure tokenization throughput from **1.94M to 125.51M text-tokens/s (64.593×)** with **0** token-ID divergence.",
        ],
      },
      {
        heading: "Step 4: Longest-First Best-Fit-Decreasing (BFD) Block Packing",
        paragraphs: [
          "Language-model training consumes fixed-length token blocks rather than ragged documents, because leaving half-empty blocks pads batches with wasted compute. Picture loading irregular planks into fixed-length shipping crates: packing the longest planks first and slotting short offcuts into the leftover gaps minimizes wasted air. As worker threads finish tokenizing chunks of rows, our dynamic work-stealing packer applies that same logic to token sequences, sorting document lengths longest-first and fitting shorter sequences into remaining block capacity via **Best-Fit-Decreasing (BFD)** packing (`cc13dd30`, `00fffa52`). Unlike physical cargo crates, BFD never splits or reorders tokens inside a document and obeys strict deterministic rules so packed Arrow IPC outputs stay 100% reproducible.",
        ],
      },
      {
        heading: "Step 5: Pruned Cold-Start Imports and Deterministic Page Overlap",
        paragraphs: [
          "Because the benchmark clock starts the instant Python spawns, avoiding unused imports matters as much as raw kernel speed. On HEAD (`24535920`, `a23ca0d6`), text-only preprocessing defers heavy PyTorch and CUDA module imports via `halo/data/deferred_imports.py` while keeping `HALO_PARQUET_PAGE_OVERLAP=0` by default for deterministic memory bounds (with `HALO_PARQUET_PAGE_OVERLAP=1` available for bounded decode-tokenize overlap). Together with the native engine measured at `00fffa52`, median launch-to-exit wall time drops from **83.7 s to 27.1 s**, saving **56.6 seconds** on every cold launch.",
        ],
      },
      {
        heading: "4. Cross-Track Reuse and Formal Verification",
        paragraphs: [
          "The lock-free streaming Parquet-to-Arrow loader and deferred cold-start import boundaries operate as standalone data-layer primitives reusable by any CPU preprocessing job across Halo. To prove that splitting input streams into parallel chunks never alters token sequences or packing digests across arbitrary document lengths, our standalone Apache-2.0 Zero-Mathlib **Lean 4.34** (`463` live-verified theorems across `lean_certs/` and `deepep_lean/`, `0` `sorry`, `0` `native_decide`, `0` custom axioms, `7/7` **NativeTrust PASS**) plus **Z3 SMT** (`21/21` Gate B checks) verifier machine-checks chunk-equivalence and pipeline invariants.",
        ],
      },
      {
        heading: "5. Verified Benchmarks, Parity, and Numerical Disclosures",
        paragraphs: [
          "Official receipts compare unmodified Halo `1.3.0` (`db5cca3f2f52`) against `00fffa52` on 16 pinned x86_64 vCPUs (`CPUs 0-15`), processing all 100,000 rows of `HuggingFaceFW/fineweb-edu` (`sample-10BT`) per cold launch after 1 discarded warm-up and 3 interleaved repeats per side.",
        ],
        bullets: [
          "**Parity & provenance disclosure:** Every repeat passed all 4 Halo checks (`inputs`, `batch_digests`, `cold_launches`, `whole_launch`) with **0** divergence on token IDs and `batch_digests`. Deferred cold imports (`24535920`) and `HALO_PARQUET_PAGE_OVERLAP=0` (`a23ca0d6`) landed after `00fffa52` on branch `opt-mistral` while preserving bit-exact output parity.",
        ],
        table: {
          headers: ["Benchmark Row", "Metric", "Baseline", "Optimized (`00fffa52`)", "Speedup", "Launch-to-Exit (Base → Opt)", "Parity Status"],
          rows: [
            ["`mistral-small-4-data-processing-cpu16`", "rows/s", "1,767.5", "**127,713.9**", "**72.255×** (+7,125.54%)", "83.7 s → **27.1 s**", "4/4 GREEN"],
            ["`mistral-small-4-tokenization-cpu16`", "text-tokens/s", "1,943,134.3", "**125,513,738.4**", "**64.593×** (+6,359.34%)", "73.9 s → **19.7 s**", "4/4 GREEN"],
          ],
        },
      },
      {
        heading: "6. How to Reproduce, Limits, and Credits",
        paragraphs: [
          "`python scripts/benchmarks/reference/compare.py measure mistral-small-4-data-processing-cpu16`",
        ],
        bullets: [
          "**Hardware & wall time:** CPU-only (16 pinned x86_64 CPUs); ~2 minutes per single launch from a populated Hugging Face cache. Companion tokenization row: `python scripts/benchmarks/reference/compare.py measure mistral-small-4-tokenization-cpu16`.",
          "**Limits:** CPU-only preprocessing and tokenization (`run.hardware` empty); no GPU performance was measured. SIMD fast paths target AVX2/AVX-512 on x86_64 with SSE2, NEON, and scalar C fallbacks.",
          "**What it builds on:** PyArrow (`https://github.com/apache/arrow`), HuggingFace Datasets & Tokenizers (`https://github.com/huggingface/tokenizers`), Modal for isolated 16-CPU container runs, and Lovable for the interactive Proof Explorer.",
        ],
      },
    ],
    receipts: [
      { label: 'Data prep', value: '72.255×' },
      { label: 'Tokenization', value: '64.593×' },
      { label: 'Throughput', value: '1,767.5 → 127,713.9 rows/s' },
      { label: 'Cold launch to exit', value: '83.7 s → 27.1 s' },
    ],
  },
  {
    tour: inklingCinema,
    title: 'Inkling',
    subtitle: 'Inkling-2-Mini LoRA',
    badge: '4.064×',
    hardware: '1× NVIDIA H200 SXM',
    peak: '106.1 GiB',
    rescue: '32k × 1',
    checks: '7/7 passed',
    hook: 'Fused attention and TapeSAC fit 32,768 tokens on one H200 in pure BF16.',
    sections: [
      {
        heading: "Track 02: `opt-inkling` (4.064× Single-GPU LoRA SFT + 32k Rescue)",
        paragraphs: [],
        bullets: [
          "**Model:** `thinkingmachines/Inkling-2-Mini`",
          "**Category:** `sft-step-time`",
          "**Reference Row:** `inkling2-mini-sft-lora-1gpu`",
          "**Hardware:** `1× NVIDIA H200 SXM` (141 GB HBM)",
          "**Branch:** `opt-inkling`",
          "**Team Lead:** `@parcadei`",
          "**Headline Result:** **4.064×** geometric mean speedup across 9 shared sequence shapes (`2,413.9 → 9,810.4 tok/s/GPU`, `+306.4%`), peak **6.338×** at `1k × 1`, `-29.8 GiB` VRAM reduction at `4k × 5` (`136.6 → 106.8 GiB`), and **`32k × 1` OOM rescue** at **8,234.8 tok/s/GPU** and **106.1 GiB**",
        ],
      },
      {
        heading: "1. The Physical Problem: HBM Traffic Jams, Tiny MoE Launches, and the 32K Memory Cliff",
        paragraphs: [
          "Training a massive language model from scratch updates every weight matrix, yet freezing the giant base weights and training only tiny detachable update matrices (`240` trainable parameter tensors per step) lets a single 141 GB NVIDIA H200 fine-tune `Inkling-2-Mini` via **Low-Rank Adaptation (LoRA)**. Because almost all weights stay frozen, you might expect the H200's Tensor Cores to fly through training batches. Instead, Halo's baseline (`db5cca3f2f52`) crawled at a geometric mean of **2,413.9 tok/s/GPU**, surged to **136.6 GiB** of peak VRAM on `4k × 5` (five 4,096-token documents processed together, totaling 20,480 tokens per step), and crashed out of memory (**OOM**) on `32k × 1` (a single 32,768-token chapter whose pairwise attention grid expands `64×` in area compared to a 4,096-token document).",
          "Picture an NVIDIA H200 as a tiny, ultra-fast workbench sitting inside a vast warehouse. Each Streaming Multiprocessor (**SM**) holds **228 KB** of on-chip **SRAM** scratchpad right beside its Tensor Cores, whereas the GPU's **141 GB** main memory pool (**HBM**, `4.8 TB/s`) sits across an off-chip bus roughly 20× further away in access latency. That analogy stops at total capacity: a workbench holds only 228 KB at a time, so kernels cannot stage an entire sequence on-chip and must instead process small rectangular tiles through SRAM registers before writing final summaries out. Three concrete hardware stalls starved those SMs in the baseline:",
        ],
        bullets: [
          "**Off-chip attention materialization:** Inkling-2-Mini scores token pairs using a distance-based relative bias table (shaped like a diagonal-constant **Toeplitz** matrix) and bounds attention logits with a smooth **softcap** before softmax. The baseline materialized that full `N × N` Toeplitz bias tensor, attention backward `dK/dV` reorders, and softcap intermediates out in off-chip HBM and read them right back for the next step, drowning the `4.8 TB/s` memory bus in redundant round-trips.",
          "**Fragmented Mixture-of-Experts (MoE) launches and CPU stalls:** Each Inkling-2-Mini layer routes tokens to specialist sub-networks rather than a single giant MLP, an architecture known as **Mixture-of-Experts (MoE)**. Launching one tiny matrix multiply per expert left Hopper SMs under-occupied between kernel launches, while `.item()` gradient-norm checks forced the GPU to stop and wait on the host CPU every step.",
          "**Saving every layer's activations until 141 GB runs out:** Keeping all forward activations in HBM for backpropagation pushed `4k × 5` to **136.6 GiB**, leaving less than 5 GiB of headroom and guaranteeing an instant crash at `32k × 1`.",
        ],
      },
      {
        heading: "2. What Broke Along the Way: Full Recompute Slowdowns and Uncapped FP8 Collisions",
        paragraphs: [
          "Fixing the `32k × 1` crash with naive full-layer activation checkpointing worked on memory, because dropping every intermediate tensor between layers cut peak VRAM comfortably below 141 GB. Yet that blunt fix erased our attention and MoE speedups, because recomputing expensive quadratic attention layers from scratch during every backward pass burned almost as much SM time as the original memory stall.",
          "Separately, when we tested caching frozen MoE expert weights in 8-bit floating point (**FP8**) to halve weight bandwidth, leaving that cache uncapped collided with long-context activation spikes and risked nudging pure 16-bit Brain Floating Point (**BF16**) loss parity (`6fd9b63e`). Both failures pointed to the same rule: memory savings must come from a selective cost model that drops only cheap pointwise ops, and any FP8 expert cache must remain strictly opt-in (off by default) and hard-capped at **18 GiB** per device so it can never starve long-context activations.",
        ],
      },
      {
        heading: "3. How the Final Architecture Works, Step by Step",
        paragraphs: [
          "We rebuilt the single-GPU SFT step across `halo/models/`, `halo/kernels/`, `halo/optimizers/adamw_bf16.py`, and `halo/trainers/sft.py` around three tightly coupled layers while keeping **pure BF16** as the default path for the measured 10-point sweep.",
        ],
      },
      {
        heading: "Step 1: Fused Relative Attention, Softcap Cross-Entropy, and Vectorized Triton Math",
        paragraphs: [
          "Instead of materializing relative-position bias tensors and softcap logits out in slow HBM, our fused Triton kernels compute attention tiles, relative-position scoring, and softcap cross-entropy losses inside fast on-chip SRAM registers (`021cac80`, `8afa2ea4`, `5e0213c4`). On commit `021cac80`, we vectorized remaining Triton memory loads and stores (`128-bit` BF16 IO), hoisted `softcap * log2e`, and replaced expensive FP32 division and base-`e` exponentials with single-cycle hardware reciprocals and base-2 exponentials (`exp2`). Keeping those intermediates on-chip removes gigabytes of HBM round-trips per step without altering BF16 numerical behavior, driving our steepest gain on launch-bound `1k × 1` (**1,084.6 → 6,873.9 tok/s/GPU**, **6.338×**).",
        ],
      },
      {
        heading: "Step 2: Batched SonicMoE Grouped GEMM and Zero-Sync Optimizer Updates",
        paragraphs: [
          "Rather than firing dozens of tiny, serialized matrix multiplies across individual frozen experts, we group active token-to-expert dispatches into a single wave using **SonicMoE grouped GEMM** (`5e0213c4`, `10b776e8`), keeping Hopper Tensor Cores saturated across all experts in one launch. On the backward and optimizer boundary, we replaced per-step host-stalling gradient checks with deferred native PyTorch norm scaling (`a85a49fc`) and stable launch-plan reuse inside **fused BF16 AdamW** (`8bf06f51`, `eebc7cbb`), ensuring the CPU feeds kernel launches asynchronously without waiting on GPU completion. Later commits (`bd070873`, `6fd9b63e`) also added an opt-in single-copy FP8 frozen-expert cache capped at **18 GiB** plus opt-in on-chip Toeplitz contraction and `dK/dV` grid reordering, all left **off by default** so pure BF16 parity remains untouched.",
        ],
      },
      {
        heading: "Step 3: Cost-Aware Selective Activation Checkpointing (`TapeSAC`)",
        paragraphs: [
          "To fit `32k × 1` inside 141 GB without paying full-layer recomputation overhead, we built a cost-aware checkpoint planner called **TapeSAC** (`halo/models/tape_sac.py`). TapeSAC profiles each operation's ratio of bytes saved in HBM to milliseconds required to recompute it on the backward pass: it retains expensive attention outputs in HBM and drops cheap pointwise operations (norms, gates, and elementwise activations) to recompute on the fly. Pairing TapeSAC with fused BF16 AdamW cut `4k × 5` peak VRAM from **136.6 → 106.8 GiB** (`-29.8 GiB`) and brought `32k × 1` cleanly under budget at **106.1 GiB**, sustaining **8,234.8 tok/s/GPU**.",
        ],
      },
      {
        heading: "4. Cross-Track Reuse and Formal Verification",
        paragraphs: [
          "**TapeSAC**, **SonicMoE** grouped GEMM, zero-sync gradient scaling, and **fused BF16 AdamW** serve as shared core infrastructure across `opt-meta`, `opt-nemotron`, `opt-hf`, `opt-gpt-oss`, and `opt-gemma` with model-specific cost tables. Our standalone Apache-2.0 Zero-Mathlib **Lean 4.34** (`463` theorems, `7/7` **NativeTrust PASS**) + **Z3 SMT** (`21/21` Gate B checks) verifier checks TMA swizzle bijections, autograd LIFO recompute algebra (`TapedAutograd`), and memory-budget feasibility before kernels run on hardware.",
        ],
      },
      {
        heading: "5. Verified Benchmarks, Parity, and Numerical Disclosures",
        paragraphs: [
          "Measured on `1× NVIDIA H200 SXM` (`inkling2-mini-sft-lora-1gpu`, comparing base `db5cca3f2f52` against pure BF16 commit `021cac80`, 25 steps per launch, 1 discarded warm-up launch per side, 3 interleaved repeats across 10 points totaling 87 launches in 183 minutes, seed 42): **9,810.4** vs **2,413.9 tok/s/GPU** geometric mean across 9 shared points (**4.064×**, `+306.4%`).",
        ],
        bullets: [
          "**Parity & provenance disclosure:** Default pure BF16 passes all 7 Halo checks on every repeat (`finite_loss`, `batch_digests`, `order`, `data`, `step1_loss`, `loss_band`, `loss_mean`), with **240/240** trainable parameter tensors holding non-zero gradients per step on both base and optimized sides (optimizer update coverage). Opt-in SM90 FP8 frozen-expert caching (capped at `18 GiB`, `6fd9b63e`), on-chip Toeplitz contraction, and `dK/dV` grid reordering remain disabled by default.",
        ],
        table: {
          headers: ["Point (`seq × batch`)", "Baseline (tok/s/GPU)", "Optimized (tok/s/GPU)", "Speedup", "Peak VRAM (Base → Opt)", "Status"],
          rows: [
            ["`1k × 1`", "1,084.6", "**6,873.9**", "**6.338×**", "53.6 → 56.8 GiB", "7/7 GREEN"],
            ["`1k × 16`", "2,708.8", "**11,398.3**", "**4.208×**", "119.2 → 108.9 GiB", "7/7 GREEN"],
            ["`2k × 1`", "2,088.0", "**8,461.2**", "**4.052×**", "58.0 → 64.5 GiB", "7/7 GREEN"],
            ["`2k × 8`", "2,875.0", "**10,731.4**", "**3.733×**", "119.2 → 108.9 GiB", "7/7 GREEN"],
            ["`4k × 1`", "2,678.5", "**10,276.7**", "**3.837×**", "66.7 → 79.6 GiB", "7/7 GREEN"],
            ["`4k × 5`", "2,903.9", "**10,085.8**", "**3.473×**", "136.6 → **106.8 GiB**", "7/7 GREEN"],
            ["`8k × 1`", "2,748.2", "**11,325.6**", "**4.121×**", "84.2 → 109.8 GiB", "7/7 GREEN"],
            ["`8k × 2`", "2,821.9", "**10,176.3**", "**3.606×**", "119.2 → 108.9 GiB", "7/7 GREEN"],
            ["`16k × 1`", "2,616.1", "**9,904.0**", "**3.786×**", "119.2 → 108.9 GiB", "7/7 GREEN"],
            ["`32k × 1`", "OOM", "**8,234.8**", "**Rescued**", "OOM → **106.1 GiB**", "Rescued"],
          ],
        },
      },
      {
        heading: "6. How to Reproduce, Limits, and Credits",
        paragraphs: [
          "`python scripts/benchmarks/reference/compare.py measure inkling2-mini-sft-lora-1gpu --point 4096x1`",
        ],
        bullets: [
          "**Hardware & wall time:** `1× NVIDIA H200 SXM`; ~4 minutes for a single point from a populated Hugging Face cache; **183 minutes** across **87 launches** for the full 10-point 3-repeat `compare.py run` sweep.",
          "**Limits:** Benchmarked on Hopper H200 (SM90) in pure BF16; SM100/Blackwell throughput and opt-in FP8 caches were not measured in the official 10-point receipt.",
          "**What it builds on:** PyTorch (`https://github.com/pytorch/pytorch`), Triton (`https://github.com/triton-lang/triton`), FlashAttention (`https://github.com/Dao-AILab/flash-attention`), SonicMoE grouped GEMM patterns, PEFT (`https://github.com/huggingface/peft`), Modal, and Lovable.",
        ],
      },
    ],
    receipts: [
      { label: 'Geometric mean', value: '4.064×' },
      { label: '32k peak', value: '106.1 GiB' },
      { label: 'Attention', value: 'Fused Triton' },
      { label: 'Memory planner', value: 'TapeSAC' },
    ],
  },
  {
    tour: nemotronCinema,
    title: 'Nemotron 3.5',
    subtitle: 'Mamba-2 and EP8',
    badge: '2.035×',
    hardware: '8× NVIDIA H200 SXM',
    peak: '44.63 GiB',
    checks: '0.06% mean loss difference',
    hook: 'We kept Mamba-2 state in registers and batched token exchanges across eight GPUs.',
    sections: [
      {
        heading: "Track 03: `opt-nemotron` (2.035× Live 8× H200 Hybrid Mamba-2 + MoE EP8)",
        paragraphs: [],
        bullets: [
          "**Model:** `nvidia/NVIDIA-Nemotron-3.5-Lightning-30B-A3B-BF16`",
          "**Category:** `sft-step-time`",
          "**Reference Row:** `nemotron-3.5-lightning-sft-ep8`",
          "**Companion Row:** `nemotron-3.5-lightning-sft-lora-ep8`",
          "**Hardware:** `8× NVIDIA H200 SXM` (8-way Expert Parallelism, **EP8**)",
          "**Branch:** `opt-nemotron`",
          "**Team Lead:** `@parcadei`",
          "**Headline Result:** **2.035×** on live HEAD `4334b8a2` at `4k × 1` (**12,971.2** vs **6,374.6 tok/s/GPU**, `103.8k cluster tok/s`, `0.06%` mean loss diff); pre-FP8 BF16 `compare.py measure` reached **13,394.4 tok/s/GPU** (**2.093×** at `4k × 1`, **45.5 GiB**) and **13,671.5 tok/s/GPU** at `16k × 1` (**49.1 GiB**); companion LoRA reached **15,399.2 tok/s/GPU** (**2.265×**, **40.4 GiB**)",
        ],
      },
      {
        heading: "1. The Physical Problem: Register Spills Inside Mamba-2 and Multi-GPU NVLink Stalls",
        paragraphs: [
          "`NVIDIA-Nemotron-3.5-Lightning-30B-A3B` is a **hybrid** 30-billion-parameter model that mixes three completely different layer species inside every training step across 8 GPUs. First, **Grouped-Query Attention (GQA)** layers share Key and Value heads across Query heads to compare tokens across full contexts. Second, **Mixture-of-Experts (MoE)** layers shard specialist sub-networks across all 8 GPUs using **8-way Expert Parallelism (EP8)**, routing tokens across the server's **NVLink** interconnect (`~900 GB/s` direct GPU-to-GPU fabric, roughly `14×` faster than host PCIe). Third, linear-time **Mamba-2** state-space scan layers replace quadratic attention by compressing sequence history into a fixed-size running scratchpad carried sequentially chunk by chunk along 4,096-token or 16,384-token inputs.",
          "Keeping that running state inside ultra-fast GPU registers is what makes Mamba-2 fast, yet each thread on NVIDIA Hopper (SM90) has a hard physical ceiling of **255** 32-bit registers. When Halo's baseline Mamba-2 scan kernels (`6,374.6` to `6,398.5 tok/s/GPU` at `4k × 1`) packed both heavy matrix contractions and sequential state updates into a single Triton kernel, register demand exceeded 255 per thread. The compiler silently **spilled** intermediate state arrays out of on-chip registers into off-chip HBM, turning register math into slow memory reads and writes. Simultaneously, Python loops passed state chunk by chunk with CPU launch gaps between iterations, while scattered small EP8 AllReduce collectives and gradient-norm host checks paused all 8 H200s across the NVLink fabric.",
        ],
      },
      {
        heading: "2. What Broke Along the Way: Invisible Spills and the BF16 vs FP8 Precision Trade-Off",
        paragraphs: [
          "Mamba-2's register spills were invisible from Python-level timers, because the kernels still finished cleanly without throwing errors. Only SASS/PTX inspection and register-usage profiling exposed why scan latency scaled with HBM bandwidth rather than Tensor Core FLOPs: splitting the heavy chunk matrix multiplies off to `cuBLAS-WGMMA` while keeping the recurrence inside a lean Triton kernel dropped live variables below 255 registers and eliminated spills completely.",
          "Later, integrating **guarded SM90 FP8 MoE** plus 3-species mixed **TapeSAC** on HEAD `4334b8a2` revealed an explicit speed-versus-guard trade-off. Comparing pre-FP8 BF16 (`13,394.4 tok/s/GPU`, `2.093×`) against `4334b8a2` (`12,971.2 tok/s/GPU`, `2.035×`, `0.06%` mean loss diff, `44.63 GiB` peak allocation) showed a ~3% throughput difference at `4k × 1` in exchange for stricter memory budgeting and automated parity guards. Rather than picking whichever single number looked larger, we disclose both receipts side by side.",
        ],
      },
      {
        heading: "3. How the Final Architecture Works, Step by Step",
        paragraphs: [
          "We rebuilt the 8-GPU hybrid training loop across `halo/models/`, `halo/kernels/`, `halo/optimizers/adamw_bf16.py`, and `halo/trainers/`.",
        ],
      },
      {
        heading: "Step 1: Zero-Spill Hybrid Mamba-2 SSD Kernels and CUDA Graphs",
        paragraphs: [
          "To keep Mamba-2 chunk scans strictly within Hopper's 255-register ceiling, we separated the compute stages inside `d2dd339e` and preceding kernel commits (`f93a020b`, `19dcecbf`): heavy dense chunk contractions run through Hopper's asynchronous warp-group matrix instructions (**cuBLAS-WGMMA**), while the lightweight state scan runs in a dedicated zero-spill Triton kernel. From there, we vectorized recurrent state passing out of Python loops (`d2dd339e`) and recorded entire Mamba-2 block execution chains once so the GPU replays them back-to-back without CPU launch gaps, a capture mechanism known as **CUDA Graphs**. Because Mamba-2 executes fixed chunk dimensions inside each recurrent scan block, graph capture stays immune to the multi-shape recapture stalls that hurt variable-length attention tracks.",
        ],
      },
      {
        heading: "Step 2: Coalesced EP8 Collectives, SonicMoE/QuACK, and Guarded SM90 FP8 MoE",
        paragraphs: [
          "Across 8 GPUs linked over NVLink (`~900 GB/s`), launching many small synchronization packets leaves the fabric waiting on protocol latency and CPU coordination. We coalesced asynchronous EP8 AllReduce exchanges and deferred gradient-norm checks into unified communication waves (`414092aa`, `f93a020b`), upgraded our batched expert dispatch using **SonicMoE / QuACK** grouped GEMM with pipelined **BF16 AdamW** optimizer buckets, and enabled **guarded SM90 FP8 MoE** on `fd477d9e` and `4334b8a2`. Guarded admission ensures FP8 tensor cores accelerate expert projections only when tensor shapes and dynamic ranges satisfy parity bounds.",
        ],
      },
      {
        heading: "Step 3: Three-Species Dynamic-Programming `TapeSAC`",
        paragraphs: [
          "Uniform activation checkpointing treats Mamba-2 scans, GQA attention blocks, and EP8 MoE layers identically, either wasting gigabytes of VRAM saving cheap scan states or wasting compute recomputing expensive attention maps. On `4334b8a2`, we generalized **TapeSAC** into a three-species dynamic-programming planner that scores Mamba-2, Attention, and MoE independently by memory freed per millisecond of recomputation. That planner holds peak VRAM to **44.63 GiB** (`4334b8a2`) and **45.5 GiB** (pre-FP8 BF16) at `4k × 1`, and **49.1 GiB** even when scaling fourfold in sequence length to `16k × 1`. Subsequent commits (`996ae5ce`, `2bffd0c2`, `bf162ef2`) hardened replicated gradient buckets and TapeSAC calibration syncs when ranks see unequal local token counts.",
        ],
      },
      {
        heading: "4. Cross-Track Reuse and Formal Verification",
        paragraphs: [
          "`opt-nemotron` reuses our shared **SonicMoE / QuACK** grouped GEMM kernels, pipelined **BF16 AdamW** launch planner, and **TapeSAC** engine (extended here to 3-species DP). Our standalone Apache-2.0 Zero-Mathlib **Lean 4.34** (`463` total theorems, `7/7` **NativeTrust PASS**) + **Z3 SMT** (`21/21` Gate B checks) suite formally verifies multi-GPU **DeepEP** dispatch consensus and publish-before-read transport traces (`59` theorems in `deepep_lean/`), EP8 memory budgets, and FP8 admission contracts. Notably, Z3's Triton AST pass also detected and eliminated an `int32` offset overflow hazard in `halo/kernels/nemotron_gated_norm.py` (line 263) with a concrete bitvector counterexample (`rows=2147483648, row=1305762399, stride=1073741825`) before it could corrupt large-batch runs on silicon.",
        ],
      },
      {
        heading: "5. Verified Benchmarks, Parity, and Numerical Disclosures",
        paragraphs: [
          "Measured on `8× NVIDIA H200 SXM` (EP8, 25 steps, seed 42, base `db5cca3f2f52`). Following competition FAQ rules for single-point live measurements, these are single-point `compare.py measure` receipts rather than a full 12-point 3-repeat `compare.py run` sweep.",
        ],
        bullets: [
          "**Parity & provenance disclosure:** Live HEAD `4334b8a2` enables guarded SM90 FP8 MoE by default (`0.06%` mean loss difference across 25 steps); pre-FP8 BF16 `compare.py measure` at `4k × 1` matches `last_loss` exactly to 4 decimal places (`0.9202 vs 0.9202`). Subsequent commits after `4334b8a2` synchronize replicated gradient buckets and TapeSAC calibration across uneven ranks; the live `4334b8a2` receipt predates those collective hygiene fixes.",
        ],
        table: {
          headers: ["Row & Build", "Point (`seq × batch`)", "Baseline (tok/s/GPU)", "Optimized (tok/s/GPU)", "Speedup", "Peak VRAM", "Loss / Parity Receipt"],
          rows: [
            ["`nemotron-3.5-lightning-sft-ep8` (HEAD `4334b8a2`, live)", "`4k × 1`", "6,374.6", "**12,971.2**", "**2.035×** (`103.8k` cluster)", "**44.63 GiB**", "Mean loss `0.93796` vs `0.93854` (**0.06%** diff)"],
            ["`nemotron-3.5-lightning-sft-ep8` (pre-FP8 BF16 `compare.py`)", "`4k × 1`", "6,398.5", "**13,394.4** (rep 2: `13,381.9`)", "**2.093×** peak / **2.092×** med", "**45.5 GiB**", "`last_loss` `0.9202 vs 0.9202` (`step1` `1.2307 vs 1.2317`)"],
            ["`nemotron-3.5-lightning-sft-ep8` (pre-FP8 BF16 `compare.py`)", "`16k × 1`", "Unmeasured", "**13,671.5**", "Measured", "**49.1 GiB**", "`step1` `1.2136`, `last_loss` `0.9081`"],
            ["`nemotron-3.5-lightning-sft-lora-ep8` (companion LoRA)", "`4k × 1`", "6,800.2", "**15,399.2**", "**2.265×**", "**40.4 GiB**", "`step1` `1.2302 vs 1.2317`"],
          ],
        },
      },
      {
        heading: "6. How to Reproduce, Limits, and Credits",
        paragraphs: [
          "`python scripts/benchmarks/reference/compare.py measure nemotron-3.5-lightning-sft-ep8 --point 4096x1`",
        ],
        bullets: [
          "**Hardware & wall time:** `8× NVIDIA H200 SXM` (EP8); ~4 minutes per single launch from a populated Hugging Face cache.",
          "**Limits:** Collected via single-point `compare.py measure` launches at `4096x1` and `16384x1` (plus companion LoRA at `4096x1`) rather than a full 12-point 3-repeat sweep due to 8× H200 compute cost.",
          "**What it builds on:** PyTorch (`https://github.com/pytorch/pytorch`), Triton (`https://github.com/triton-lang/triton`), DeepEP (`https://github.com/deepseek-ai/DeepEP`), QuACK / SonicMoE grouped GEMM patterns, Mamba-2 SSD (`https://github.com/state-spaces/mamba`), Modal, and Lovable.",
        ],
      },
    ],
    receipts: [
      { label: 'Live EP8 at 4k × 1', value: '2.035×' },
      { label: 'Live throughput', value: '12,971.2 tok/s/GPU' },
      { label: 'Pre-FP8 BF16 at 4k × 1', value: '2.093× · 45.5 GiB' },
      { label: 'Companion LoRA', value: '2.265×' },
    ],
  },
  {
    tour: metaCinema,
    title: 'Meta',
    subtitle: 'Muse-Glimmer-30B LoRA',
    badge: '1.783×',
    hardware: '1× NVIDIA H200 SXM',
    peak: '101.8 GiB',
    rescue: '32k × 1',
    checks: '7/7 passed',
    hook: 'We fit 32,768 tokens alongside 55.5 GiB of frozen weights in pure BF16.',
    sections: [
      {
        heading: "Track 04: `opt-meta` (1.783× Muse-Glimmer-30B Single-GPU LoRA + Pure-BF16 32k Rescue)",
        paragraphs: [],
        bullets: [
          "**Model:** `meta-models/Muse-Glimmer-30B`",
          "**Category:** `sft-step-time`",
          "**Reference Row:** `muse-glimmer-30b-sft-lora-1gpu`",
          "**Hardware:** `1× NVIDIA H200 SXM` (141 GB HBM)",
          "**Branch:** `opt-meta`",
          "**Team Lead:** `@parcadei`",
          "**Headline Result:** **1.783×** pure-BF16 geometric mean across 9 shared points (`2,309.9 → 4,119.2 tok/s/GPU`, `+78.33%`), peak **2.218×** at `1k × 1`, `-23.0 GiB` VRAM reduction at `4k × 5` (`125.3 → 102.3 GiB`), and **`32k × 1` pure-BF16 OOM rescue** at **3,340.4 tok/s/GPU** and **101.8 GiB**",
        ],
      },
      {
        heading: "1. The Physical Problem: 55.5 GiB Static Weights, L2 Pollution, and the Backward Weight Wall",
        paragraphs: [
          "Loading `Muse-Glimmer-30B` in 16-bit Brain Floating Point (**BF16**) consumes **55.5 GiB** (nearly 40% of a 141 GB H200) before the first training token even enters the model. Unlike small dense models where activations dominate memory, a 30-billion-parameter model leaves barely 85 GiB for optimizer states, LoRA adapters, CUDA workspace buffers, and every layer's saved forward activations. Halo's baseline (`db5cca3f2f52`) managed a geometric mean of **2,309.9 tok/s/GPU**, surged to **125.3 GiB** on `4k × 5` (five 4,096-token sequences processed together), and crashed out of memory (**OOM**) on `32k × 1` (a single 32,768-token chapter whose pairwise attention grid expands `64×` over `4k`).",
          "Even though LoRA freezes the 55.5 GiB base model and updates only small adapter matrices (`728` trainable parameter tensors), the backward pass still multiplies incoming gradients through those massive frozen base weights to propagate `dX` down to earlier layers. Two physical traps sit right on top of that constraint:",
        ],
        bullets: [
          "**The naive FP8 dual-copy trap:** Converting weights to 8-bit floating point (**FP8**) promises 2× Tensor Core throughput on Hopper. Yet keeping *both* the 55.5 GiB BF16 master weights and an FP8 shadow copy (~27.8 GiB) consumes roughly 83.3 GiB purely for frozen weights, instantly violating single-H200 VRAM limits at `32k × 1` (proven formally in our Lean 4.34 model).",
          "**Unfused norms, wasted vocabulary projections, and L2 thrashing:** Separate RMSNorm, GLU activation, and LoRA projection kernels streamed transient intermediate tensors back and forth across HBM while pushing hot base-weight tiles out of the H200's L2 cache. Simultaneously, Halo's softcapped cross-entropy head computed vocabulary logits across all prompt positions marked `-100` (ignored tokens that contribute zero gradient), wasting both memory and FLOPs on discarded outputs.",
        ],
      },
      {
        heading: "2. What Broke Along the Way: CUDA Graph Recapture Stalls Across Dynamic Shapes",
        paragraphs: [
          "Early on, capturing whole backbone blocks inside CUDA Graphs looked like an easy way to eliminate Python dispatch overhead across small batches. When we ran multi-shape training sweeps, however, an unguarded CUDA Graph capture prototype silently triggered **graph recapture** across shape transitions, injecting **~13 seconds** of dead stall overhead while CUDA tore down and rebuilt execution graphs on the fly.",
          "Timing that 13-second penalty proved a clear engineering boundary: CUDA Graphs pay off only on strictly static tensor dimensions. Rather than relying on brittle graph capture across variable sequences, we lifted safe static caps carefully on `30e54fd6` and shifted our core speedups on `bd3a81ee` and `b70a504b` to fused kernels, streaming L2 cache-eviction hints, and Hopper's **Programmatic Dependent Launch (PDL)**, which overlaps neighboring kernel boundaries in hardware across all 10 shapes with zero recapture penalties.",
        ],
      },
      {
        heading: "3. How the Final Architecture Works, Step by Step",
        paragraphs: [
          "We engineered `opt-meta` across `halo/models/`, `halo/kernels/`, `halo/optimizers/adamw_bf16.py`, and `halo/trainers/sft.py` in two clear, audited stages: first, a **100% pure BF16** sweep (`30e54fd6`) that established the official `1.783×` score and `101.8 GiB` `32k × 1` rescue; second, Hopper-native L2 cache hints, PDL overlap, and gated single-copy FP8 upgrades on HEAD (`bd3a81ee`, `b70a504b`).",
        ],
      },
      {
        heading: "Step 1: Fused Muse Operations, Precomputed Valid Indices, and Compacted Softcap Loss (`30e54fd6`)",
        paragraphs: [
          "In the official `result.json` build (`30e54fd6`), we eliminated redundant HBM round-trips inside `halo/kernels/muse_ops.py`, `halo/kernels/fused_glu.py`, and `halo/kernels/fused_lora.py` by fusing normalization, gated linear units, and LoRA projections into single-pass vectorized kernels. On the loss boundary (`halo/kernels/softcap_cross_entropy.py`), we precomputed valid target indices (`valid_idx`) so the softcapped cross-entropy kernel skips ignored `-100` prompt tokens *before* projecting hidden states up to the giant vocabulary table. Skipping unused prompt projections cuts both HBM traffic and temporary logit VRAM across long sequences while staying bit-exact in pure BF16.",
        ],
      },
      {
        heading: "Step 2: Sliding-First `TapeSAC` and Fused BF16 AdamW (`30e54fd6`, `b70a504b`)",
        paragraphs: [
          "`Muse-Glimmer-30B` mixes cheaper sliding-window attention layers with full global attention layers. Because sliding-window attention operates on bounded local windows rather than quadratic all-pairs context, checkpointing sliding-window layers first frees maximum HBM per millisecond of backward recompute. Pairing sliding-first **TapeSAC** selective checkpointing with **fused BF16 AdamW** launch planning dropped `4k × 5` peak VRAM by **-23.0 GiB** (**125.3 → 102.3 GiB**) and rescued **`32k × 1` at 3,340.4 tok/s/GPU and 101.8 GiB** in pure BF16 (`30e54fd6`).",
        ],
      },
      {
        heading: "Step 3: Streaming L2 Eviction Hints, Hopper PDL Overlap, and Single-Copy FP8 >= 8,192 Tokens (`bd3a81ee`, `b70a504b`)",
        paragraphs: [
          "On HEAD after `30e54fd6`, we resolved the dual-copy FP8 and L2-thrashing walls cleanly (`bd3a81ee`, `b70a504b`). First, **streaming cache-eviction hints** mark single-use logit chunks and transient quantization buffers so they stream past L2 cache rather than evicting reused normalization weights (`bd3a81ee`). Second, Hopper's **Programmatic Dependent Launch (PDL)** signals the GPU scheduler to begin loading the next kernel's prologue onto SMs before the previous kernel finishes draining its epilogue, erasing inter-kernel launch bubbles without CUDA Graph recapture risk. Third, `halo/kernels/lowp/sm90_fp8_lora.py` stores frozen base weights in a **single-copy** quantized layout (no 55.5 GiB BF16 duplicate alongside FP8) and gates FP8 Tensor Cores strictly at **≥ 8,192 tokens** (`b70a504b`), leaving shorter batches in pure BF16 where quantization overhead outweighs matrix math speedups.",
        ],
      },
      {
        heading: "4. Cross-Track Reuse and Formal Verification",
        paragraphs: [
          "`opt-meta` shares **TapeSAC** (`halo/models/tape_sac.py`), **fused BF16 AdamW** (`halo/optimizers/adamw_bf16.py`), streaming L2 eviction hints, and token-thresholded **FP8 admission gating** directly across `opt-hf`, `opt-inkling`, `opt-nemotron`, `opt-gpt-oss`, and `opt-gemma`. Our standalone Apache-2.0 Zero-Mathlib **Lean 4.34** (`463` theorems, `7/7` **NativeTrust PASS**) + **Z3 SMT** (`21/21` Gate B checks) verifier formally proves single-copy FP8 VRAM feasibility (and why dual-copy FP8 violates single-H200 bounds) alongside TapeSAC checkpoint budgets.",
        ],
      },
      {
        heading: "5. Verified Benchmarks, Parity, and Numerical Disclosures",
        paragraphs: [
          "Official 3-repeat `compare.py run` sweep on `1× NVIDIA H200 SXM` (`muse-glimmer-30b-sft-lora-1gpu`, comparing base `db5cca3f2f52` against **pure BF16** commit `30e54fd6`, 25 steps per launch, 1 discarded warm-up per side, 3 interleaved repeats, seed 42): **4,119.2** vs **2,309.9 tok/s/GPU** geometric mean across 9 shared points (**1.783×**, `+78.33%`), plus **`32k × 1` rescued at 101.8 GiB**.",
        ],
        bullets: [
          "**Parity & provenance disclosure:** The official `result.json` sweep (`30e54fd6`) ran in **pure BF16**, passing all 7 Halo checks (`finite_loss`, `batch_digests`, `order`, `data`, `step1_loss`, `loss_band`, `loss_mean`) at every shared point with **728/728** trainable parameter tensors receiving gradients per step on both base and head (optimizer update participation coverage). Because `32k × 1` OOMed on the baseline, it enters as a rescued configuration rather than into the 9-point geometric mean. Subsequent commits (`bd3a81ee`, `b70a504b`) on HEAD enable streaming L2 eviction hints, Hopper PDL, sliding-first TapeSAC, and single-copy FP8 frozen-base LoRA at `≥ 8,192` tokens (leaving `< 8,192` shapes in BF16).",
        ],
        table: {
          headers: ["Point (`seq × batch`)", "Baseline (tok/s/GPU)", "Optimized (`30e54fd6`, BF16)", "Speedup", "Peak VRAM (Base → Opt)", "Parity Status"],
          rows: [
            ["`1k × 1`", "1,610.1", "**3,571.2**", "**2.218×**", "61.1 → 72.6 GiB", "7/7 GREEN"],
            ["`1k × 16`", "2,535.9", "**4,091.8**", "**1.614×**", "111.8 → 105.5 GiB", "7/7 GREEN"],
            ["`2k × 1`", "2,131.8", "**4,186.6**", "**1.964×**", "64.4 → 87.4 GiB", "7/7 GREEN"],
            ["`2k × 8`", "2,518.3", "**4,118.5**", "**1.635×**", "111.8 → 105.6 GiB", "7/7 GREEN"],
            ["`4k × 1`", "2,358.5", "**4,645.5**", "**1.970×**", "71.2 → 117.0 GiB", "7/7 GREEN"],
            ["`4k × 5`", "2,497.6", "**3,973.3**", "**1.591×**", "125.3 → **102.3 GiB**", "7/7 GREEN"],
            ["`8k × 1`", "2,429.2", "**4,480.9**", "**1.845×**", "84.7 → 113.7 GiB", "7/7 GREEN"],
            ["`8k × 2`", "2,465.1", "**4,075.5**", "**1.653×**", "111.8 → 105.6 GiB", "7/7 GREEN"],
            ["`16k × 1`", "2,421.2", "**4,020.2**", "**1.660×**", "111.8 → 105.6 GiB", "7/7 GREEN"],
            ["`32k × 1`", "OOM", "**3,340.4**", "**Rescued**", "OOM → **101.8 GiB**", "Rescued"],
          ],
        },
      },
      {
        heading: "6. How to Reproduce, Limits, and Credits",
        paragraphs: [
          "`python scripts/benchmarks/reference/compare.py measure muse-glimmer-30b-sft-lora-1gpu --point 4096x1`",
        ],
        bullets: [
          "**Hardware & wall time:** `1× NVIDIA H200 SXM`; ~4 minutes per single point from a populated Hugging Face cache.",
          "**Limits:** Covers dense `Muse-Glimmer-30B` LoRA SFT on Hopper H200 (SM90); single-copy FP8 LoRA and PDL target Hopper+ GPUs with clean BF16 fallback on earlier architectures.",
          "**What it builds on:** PyTorch (`https://github.com/pytorch/pytorch`), Triton (`https://github.com/triton-lang/triton`), FlashAttention (`https://github.com/Dao-AILab/flash-attention`), PEFT (`https://github.com/huggingface/peft`), Modal, and Lovable.",
        ],
      },
    ],
    receipts: [
      { label: 'Geometric mean', value: '1.783×' },
      { label: '32k peak', value: '101.8 GiB' },
      { label: 'Measured precision', value: 'Pure BF16' },
      { label: 'Memory saved at 4k × 5', value: '23.0 GiB' },
    ],
  },
  {
    tour: hfCinema,
    title: 'Hugging Face',
    subtitle: 'Dense Qwen3-4B SFT',
    badge: '1.158×',
    hardware: '1× NVIDIA H200 SXM',
    peak: '127.4 GiB',
    rescue: '32k × 1',
    checks: '7/7 passed',
    hook: 'Compacted, chunked cross-entropy and SM90 FP8 fit 32k tokens without checkpointing.',
    sections: [
      {
        heading: "5. `opt-hf` · 1.158× Dense Qwen3-4B SFT + Book-Length 32k Rescue",
        paragraphs: [],
        bullets: [
          "**Model:** `Qwen/Qwen3-4B-Instruct-2507`",
          "**Category:** `sft-step-time`",
          "**Reference Row:** `qwen3-4b-sft-1gpu`",
          "**Hardware:** `1× NVIDIA H200 SXM` (`141 GiB` HBM3e)",
          "**Branch:** `opt-hf`",
          "**Team lead:** `@parcadei`",
        ],
      },
      {
        heading: "The Bottleneck",
        paragraphs: [
          "Training a 4-billion-parameter dense model end-to-end puts an NVIDIA H200 SXM into a completely different physical regime than fine-tuning a 30B model with lightweight adapters. In a dense model, every token activates every weight in every layer, and in 16-bit Brain Floating Point (`BF16`), all 4 billion weights occupy roughly `8 GiB` out of the chip's `141 GiB` main memory, called High Bandwidth Memory (`HBM`). Because weights consume under `6%` of the card, the GPU's matrix engines are no longer stalled loading giant parameter tables. Instead, the training step hits two opposite walls across Halo's 10 benchmark shapes.",
          "On tiny workloads, such as a single short two-page document (`1k × 1`, `1,024` tokens), the H200 spends most of its time idling between thousands of tiny Python kernel launches and small optimizer updates, crawling at **`7,815.6` word-pieces (`tokens`) per second per GPU (`tok/s/GPU`)**. On large multi-document batches, such as twelve 2,048-token essays (`2k × 12`), six 10-page reports (`4k × 6`), or three long technical articles (`8k × 3`), storing intermediate forward activations pins peak memory at **`134.2 GiB`**, leaving barely `6.8 GiB` beneath the `141 GiB` ceiling. Worse, predicting the next word across Qwen3's `151,936`-entry vocabulary over a single book-length `32,768`-token document (`32k × 1`, roughly 80 pages) forces the unmodified output head to materialize a **`32,768 × 151,936` table** of nearly `5 billion` unnormalized prediction scores at once, called **logits**. That multi-gigabyte spike, combined with saved layer activations, pushes peak allocation past `141 GiB` and crashes Out Of Memory (`OOM`).",
          "A strict benchmark rule makes that memory rescue much harder. The reference configuration (`qwen3-4b-sft-1gpu.yaml`) explicitly sets `gradient_checkpointing: false`, turning off the mechanism that discards forward activations and recomputes them during backpropagation. Because recomputation is disabled, our selective activation checkpointing planner (`TapeSAC`) stays completely inactive (`0%` rework). Every gigabyte needed to rescue `32k × 1` and relieve `134.2 GiB` batches had to come from eliminating redundant memory buffers and wasted memory trips rather than recomputing old math.",
        ],
      },
      {
        heading: "What Failed When We Tried the Obvious Fix",
        paragraphs: [
          "Our first attempt turned on Hopper's fast 8-bit floating-point matrix math (`FP8`) across every dense linear layer unconditionally. On Hopper (`SM90+`), `FP8` doubles raw Tensor Core matrix math throughput and halves operand traffic compared to `BF16`, so enabling it everywhere seemed like an easy win. In practice, casting a tensor to `FP8` requires computing per-row scale factors and allocating temporary quantization buffers; on short shapes like `1k × 1`, that setup cost and per-call CUDA allocator churn outweighed the faster multiply and slowed training *below* the `BF16` baseline.",
          "Profiling also exposed a quieter hardware drag inside the output loss and layer norms. Standard cross-entropy and normalization kernels stream large, single-use activation rows through the GPU's `50 MiB` on-chip L2 cache, evicting hot weight tiles that subsequent layers need immediately. Fixing both throughput and memory required matching each mechanism to the physical bottleneck of its workload regime.",
        ],
      },
      {
        heading: "What We Built and Why",
        paragraphs: [
          "We rebuilt the dense SFT pipeline across `halo/kernels/compacted_ce.py`, `halo/kernels/lowp/sm90_fp8.py`, `halo/kernels/fused_qkv_qk_rope.py`, `halo/kernels/fused_add_rmsnorm.py`, `halo/models/families/qwen3_5.py`, `halo/models/causal_batch.py`, and `halo/optimizers/adamw_bf16.py` around three modular upgrades:",
        ],
        bullets: [
          "**Compacted, chunked cross-entropy with streaming L2 eviction (`halo/kernels/compacted_ce.py`, `71da8ed8`):** During supervised fine-tuning (`SFT`), prompt tokens carry the ignore label `-100` and contribute zero gradient to model weights, yet standard loss heads still project logits for every single sequence position. Our compacted loss filters out ignored rows before calling the vocabulary projection (`lm_head`), then processes only the supervised rows in bounded chunks capped at **`512 MiB`** of transient logits (`1,728` rows at vocabulary `V = 151,936` in `BF16`). Inside each chunk, a single Triton launch computes streaming normalization (`online log-sum-exp`), writes logit gradients in-place to avoid allocating a duplicate tokens-by-vocabulary gradient buffer, guards completely masked tiles against `-inf - (-inf) = NaN`, and tags single-use rows with `evict_first` cache hints so they stream past L2 without kicking out hot weights. That change eliminates the multi-gigabyte `32,768 × 151,936` logits spike completely while keeping `TapeSAC` off.",
          "**Token-gated rowwise SM90 FP8 dense projections with stream-local scratch reuse (`59f6afa9`, `a5317bc3`, `f10bb37d`):** Rather than forcing `FP8` onto small launch-bound steps, we gate Hopper's per-row calibrated 8-bit matrix math (**rowwise FP8**) on Qwen3's gated feed-forward layers (`SwiGLU MLPs`) to engage automatically only at **`≥ 4,096` flattened tokens** (`~10` pages), keeping shorter shapes (`1k × 1` and `2k × 1`) in pure `BF16`. To protect numerical stability at model boundaries, the gate leaves the first three and last three transformer layers in `BF16`, while interior layers run `FP8` across training forwards, evaluation forwards, input gradients (`dX`), and weight gradients (`dW`). Reusing two dedicated quantization scratch slots per CUDA stream (`_Fp8ScratchSlot`, aligned to 256 rows) eliminates per-step CUDA allocator churn during eager execution, lifting a twelve-essay batch (`2k × 12`, `24,576` tokens) from `21,100.6` to **`24,266.3 tok/s/GPU`** (`1.150×`) while trimming peak memory from **`134.2` to `101.3 GiB`**.",
          "**Fused layer conduits, Backbone CUDA Graphs, and BF16 AdamW launch planning (`halo/models/families/qwen3_5.py`, `halo/optimizers/adamw_bf16.py`):** Between layers, bouncing temporary tensors back and forth to off-chip `HBM` wastes bandwidth and launch latency. We merged Query-Key-Value splitting, head row balancing (`Q/K RMSNorm`), and word-position rotation (`RoPE`) into a single contiguous layout kernel (`fused_qkv_qk_rope`) producing clean batch-sequence-head-dimension tensors for FlashAttention in one pass, paired with single-pass residual addition and row normalization (`fused_add_rmsnorm` with `evict_first` cache hints). We also pre-validated causal mask and target layouts on CPU (`CausalTargetSeal` via `HALO_CAUSAL_BATCH_METADATA`) and captured the entire transformer trunk (`embed -> layers -> final_norm`) into two static GPU replay sequences (`BackboneGraphRunner`, one forward graph and one backward graph) when eligible. Bundling parameter updates inside `AdamWBF16` multi-tensor launch plans removes host launch gaps, driving our largest single-shape gain on `1k × 1` from `7,815.6` to **`12,563.1 tok/s/GPU`** (**`1.607×`**).",
        ],
      },
      {
        heading: "Shared Modularity Across Tracks",
        paragraphs: [
          "`halo/kernels/compacted_ce.py`, `halo/kernels/fused_add_rmsnorm.py`, `halo/kernels/pdl.py`, and `halo/optimizers/adamw_bf16.py` share their streaming cache-eviction policy, `-inf - (-inf)` NaN-guard discipline, and multi-tensor optimizer launch planning directly across `opt-inkling`, `opt-meta`, `opt-nemotron`, `opt-gpt-oss`, and `opt-gemma`. Meanwhile, FP8 admission thresholds and scratch-slot safety are checked offline inside our standalone Lean 4.34 and Z3 verifier (`parcadei/halo-ptx-verifier`).",
        ],
      },
      {
        heading: "Verified Results & Numerical Disclosures",
        paragraphs: [
          "Measured on `1× NVIDIA H200 SXM` (`qwen3-4b-sft-1gpu`, `100` steps, `1` discarded warm-up launch, `3` interleaved repeats per side, seed `42`, base `db5cca3f2f52`, head `59f6afa9`): geometric mean throughput across the `9` shared points rose from `16,045.1` to **`18,577.4 tok/s/GPU`** (**`1.158×`**, `+15.78%`), with **`9/9` shared points outside noise**, **`7/7` parity checks GREEN** on every repeat (`finite_loss`, `batch_digests`, `order`, `data`, `step1_loss`, `loss_band`, `loss_mean`), **`398/398`** parameters with gradients covered by optimizer steps on base and head, and **`32k × 1` rescued at `127.4 GiB`** with zero gradient checkpointing.",
        ],
        table: {
          headers: ["Shape (`seq × batch`)", "Human Scale", "Baseline (tok/s/GPU)", "Optimized (tok/s/GPU)", "Speedup", "Peak VRAM (Base → Opt)", "Status"],
          rows: [
            ["`1k × 1`", "1 short doc (~2 pages)", "7,815.6", "**12,563.1**", "**1.607×**", "31.5 → 31.6 GiB", "7/7 PASS"],
            ["`1k × 16`", "16 short docs", "21,687.4", "**24,714.6**", "**1.140×**", "97.0 → 75.1 GiB (`-21.9 GiB`)", "7/7 PASS"],
            ["`2k × 1`", "1 essay (~5 pages)", "14,210.5", "**16,023.7**", "**1.128×**", "31.8 → 32.8 GiB", "7/7 PASS"],
            ["`2k × 12`", "12 essays", "21,100.6", "**24,266.3**", "**1.150×**", "134.2 → **101.3 GiB** (`-32.9 GiB`)", "7/7 PASS"],
            ["`4k × 1`", "1 report (~10 pages)", "17,145.3", "**18,216.5**", "**1.062×**", "41.1 → 36.1 GiB (`-5.0 GiB`)", "7/7 PASS"],
            ["`4k × 6`", "6 reports", "19,837.0", "**22,331.0**", "**1.126×**", "134.2 → **101.3 GiB** (`-32.9 GiB`)", "7/7 PASS"],
            ["`8k × 1`", "1 long article", "16,549.5", "**18,057.3**", "**1.091×**", "59.8 → 48.9 GiB (`-10.8 GiB`)", "7/7 PASS"],
            ["`8k × 3`", "3 long articles", "17,488.1", "**19,482.1**", "**1.114×**", "134.2 → **101.3 GiB** (`-32.9 GiB`)", "7/7 PASS"],
            ["`16k × 1`", "1 extended paper", "14,088.1", "**15,254.3**", "**1.083×**", "97.0 → 75.1 GiB (`-21.9 GiB`)", "7/7 PASS"],
            ["`32k × 1`", "1 book-length doc (~80 pages)", "OOM", "**11,051.6**", "**Rescued**", "OOM → **127.4 GiB**", "Rescued"],
          ],
        },
      },
      {
        heading: "Numerical & benchmark disclosures",
        paragraphs: [],
        bullets: [
          "On Hopper (`SM90+`), rowwise `FP8` activates automatically for eligible interior dense MLPs starting at `≥ 4,096` flattened tokens (`59f6afa9`), covering training and eval forwards plus `dX` and `dW`. Because `FP8` is not numerically equivalent to `BF16`, mean loss rose slightly at each point while staying strictly inside all `7/7` Halo parity tolerances. Set `HALO_SM90_ROWWISE_FP8=0` to revert to pure `BF16`.",
          "The `398/398` update record counts trainable parameters holding gradients covered by each optimizer step on base and head; it does not compare parameter update values.",
          "Only `opt-hf` fit at `32k × 1`, so that point has no baseline comparison and does not enter the `1.158×` geometric mean.",
        ],
      },
      {
        heading: "How to Reproduce, Limits & Credits",
        paragraphs: [
          "`python scripts/benchmarks/reference/compare.py measure qwen3-4b-sft-1gpu --point 4096x1`",
          "Requires **`1× NVIDIA H200 SXM`** (`~3` min per single-point launch from a populated Hugging Face cache; cold-cache `run.minutes` including download and data prep was not timed). **Limits:** Rowwise `FP8` targets Hopper+ (`SM90+`); earlier GPU architectures fall back cleanly to `BF16`. **What it builds on:** PyTorch, Triton, FlashAttention, Liger-Kernel, and TensorLean (`arXiv:2612.05654`) for online-softmax NaN-guard formalization.",
        ],
      },
    ],
    receipts: [
      { label: 'Geometric mean', value: '1.158×' },
      { label: '32k peak', value: '127.4 GiB' },
      { label: 'Transient logits', value: '512 MiB cap' },
      { label: 'Rowwise SM90 FP8', value: '≥ 4,096 tokens' },
    ],
  },
  {
    tour: gptOssCinema,
    title: 'GPT-OSS-20B',
    subtitle: 'Packed Experts on EP2',
    badge: '1.142×',
    hardware: '2× NVIDIA H200 SXM',
    peak: '109.1 GiB',
    rescue: '3/3 workloads',
    checks: '7/7 on 6 shared shapes',
    hook: 'We packed expert weights without freezing them and cut the optimizer from 435 tensors to 387.',
    sections: [
      {
        heading: "6. `opt-gpt-oss` · 1.142× GPT-OSS-20B EP2 + 3/3 OOM Rescues",
        paragraphs: [],
        bullets: [
          "**Model:** `openai/gpt-oss-20b`",
          "**Category:** `sft-step-time`",
          "**Reference Row:** `gpt-oss-20b-sft-ep2`",
          "**Hardware:** `2× NVIDIA H200 SXM` (`EP2`, `141 GiB` HBM3e per GPU)",
          "**Branch:** `opt-gpt-oss`",
          "**Team lead:** `@parcadei`",
        ],
      },
      {
        heading: "The Bottleneck",
        paragraphs: [
          "Splitting a 20-billion-parameter Mixture-of-Experts (`MoE`) model across two H200 GPUs over NVLink using 2-way Expert Parallelism (`EP2`, `gradient_checkpointing: false`) places half of each layer's specialist feed-forward networks on each GPU. In Halo's baseline (`db5cca3f2f52`), that two-chip layout hit two compounding hardware walls.",
          "First, across all `24` MoE layers, the baseline unpacked every expert's paired filter (`gate_proj`) and expand (`up_proj`) weights and biases into separate tensors, producing **`435` separate optimizer tensors** instead of `387` and forcing three grouped matrix multiplies per layer instead of two. Because `gate_proj` and `up_proj` consume the exact same routed token activations, splitting them apart forced every GPU to read identical input tensors out of slow `HBM` twice and schedule `48` extra optimizer updates per step. Second, peak activation memory sat directly on the `141 GiB` H200 cliff: Halo's unmodified baseline crashed out of memory on a 16,000-token report (`16k × 1`), crashed on a book-length 32,000-token document (`32k × 1`), and even failed `2` out of `3` repeats on twelve short 1,000-token articles (`1k × 12`, barely fitting `1/3` at `119.6 GiB`), leaving only `6` reliably runnable workloads out of `9`.",
        ],
      },
      {
        heading: "What Failed Along the Way",
        paragraphs: [
          "Two real pitfalls shaped the final branch. Midway through tuning `EP2`, an early diagnostic check read a single scalar tensor back onto the host CPU inside the training loop. Because CUDA runs GPU kernels asynchronously behind a command queue, reading one scalar forced the host CPU to block until both H200s drained every queued kernel, injecting a **`91.5 ms` dead-air bubble** into every training step until we removed the host sync.",
          "On the numerical side, aggressive low-precision approximations (`SM90 FP8 MoE` and the `QuACK` SwiGLU epilogue) shifted routed activations just enough on short shapes to threaten strict `loss_mean` parity in a `24`-layer MoE model. Rather than compromising `BF16` loss accuracy for extra headline speed, we deliberately kept both `SM90 FP8 MoE` (`57dc5a4b`) and the `QuACK` SwiGLU epilogue (`148af8e8`) **opt-in and off by default**, ensuring the default submission runs pure `BF16` with **`0` environment flags**.",
        ],
      },
      {
        heading: "What We Built and Why",
        paragraphs: [
          "We eliminated duplicate memory reads, matched upstream `BF16` rounding bit-for-bit where attention feeds routing, and compacted peak activation memory across `halo/distributed/expert_parallel/families/gpt_oss.py`, `halo/kernels/gptoss_rope.py`, `halo/kernels/gptoss_linear_ce.py`, `halo/kernels/gptoss_sonic_moe.py`, `halo/kernels/fused_add_rmsnorm.py`, `halo/kernels/gated_residual.py`, and `halo/optimizers/adamw_bf16.py`:",
        ],
        bullets: [
          "**Packed interleaved `gate_up` expert projections (`435 → 387` tensors, `0` frozen packed expert parameters):** OpenAI's `gpt-oss-20b` checkpoint stores each expert's filter and expand projections natively interleaved (`[g0, u0, g1, u1, ...]`). Instead of unpacking them into separate `gate_proj` and `up_proj` weights and biases during grouped matrix multiplication, `EPGptOssMoELayer` retains the native interleaved `gate_up_proj` and `gate_up_proj_bias` tensors across all `24` MoE layers. That single change merges **`48` redundant tensors (`24 × 2`)**, replaces three MoE matrix multiplies with two, cuts `HBM` reads of routed token inputs in half, and eliminates load/save re-interleaving. Unit tests (`9cdd8aa2`) verify **`0` frozen packed expert parameters**, proving that merging weights never drops gradient flow: every packed expert weight and bias receives exact backward gradients and optimizer hook updates.",
          "**Exact-rounding fused half-width RoPE (`9c825316`, `halo/kernels/gptoss_rope.py`):** Rotary Position Embeddings (`RoPE`) normally slice Query and Key heads in half, multiply by cosine and sine tables, negate, and concatenate across several small memory-bound kernels. Our fused 128-bit vectorized Triton kernel processes one shared Key/Value head alongside every Query head attached to it in Grouped-Query Attention (`GQA`) in a single launch with `evict_first` streaming hints, speeding up a 2,048-token essay (`2k × 1`) from `8,590.0` to **`10,350.3 tok/s/GPU`** (**`1.205×`**). Crucially, fusing math blindly into higher precision breaks `BF16` parity; by explicitly preserving PyTorch's intermediate `BF16` product rounding `(x1*c).to(bf16) ± (x2*s).to(bf16)` before summation, our fused kernel matches upstream `GptOssAttention` to **15 decimal places**.",
          "**Big-chunk compacted linear cross-entropy, clamped SwiGLU, SonicMoE/DeepEP tuning & BF16 AdamW (`gptoss_linear_ce.py`, `834c9ab1`):** Scoring a `201,088`-entry vocabulary over `12,288` to `32,768` tokens at once creates massive multi-gigabyte logit and gradient buffers. Our chunked cross-entropy bounds transient logits to **`1,600 MiB`** (`4,096` rows at the `201,088`-entry vocabulary in `BF16` = `1.53 GiB`), computes streaming softmax in chunks, and scales logit gradients in-place on the GPU. Alongside `GluCombine.gptoss` (exact FP32-accumulated clamped SwiGLU activation), `gated_residual` and `fused_add_rmsnorm` kernels that recompute cheap pointwise steps instead of caching duplicate buffers, tuned Triton cache hints (`834c9ab1`), batched expert matrix scheduling (`SonicMoE` grouped GEMM), aligned inter-chip `NVLink` wire padding (`DeepEP`), and `AdamWBF16` multi-tensor launch plans, peak VRAM drops by **`17.1` to `28.9 GiB`** (`4k × 2`: `-17.15 GiB`; `8k × 1`: `-17.17 GiB`; `2k × 5`: `-22.16 GiB`; `1k × 12`: `-28.95 GiB`). That headroom pulls all three crashed or cliff-edge workloads cleanly under `141 GiB`.",
        ],
      },
      {
        heading: "Shared Modularity Across Tracks",
        paragraphs: [
          "`opt-gpt-oss` shares its `AdamWBF16` multi-tensor launch planner, `fused_add_rmsnorm` L2 streaming hints, and `SonicMoE` + `DeepEP` collective tuning with `opt-inkling`, `opt-nemotron`, `opt-hf`, and `opt-gemma`. Its intermediate `BF16` rounding discipline inside `gptoss_rope.py` directly informed the explicit `SM90` inline `PTX` rounding fix on `opt-gemma`.",
        ],
      },
      {
        heading: "Verified Results & Numerical Disclosures",
        paragraphs: [
          "Official 3-repeat `compare.py run gpt-oss-20b-sft-ep2` on `2× NVIDIA H200 SXM` (`EP2`, `25` steps, `1` discarded warm-up launch, `3` interleaved repeats, seed `42`, base `db5cca3f2f52`, head `9c825316`, pure `BF16`, **`0` environment flags**): geometric mean throughput across all `6` shared workloads rose from `10,952.2` to **`12,511.4 tok/s/GPU`** (**`1.142×`**, `+14.2%`), with **`6/6` shared points outside noise**, **`6/6` passing all `7/7` parity checks** (`finite_loss`, `batch_digests`, `order`, `data`, `step1_loss`, `loss_band`, `loss_mean`) with zero parity failures, `435 → 387` parameter tensors with `0` frozen packed expert parameters, and **`3/3` OOM rescues** (`1k × 12`, `16k × 1`, `32k × 1`).",
        ],
        table: {
          headers: ["Shape (`seq × batch`)", "Human Scale", "Baseline (tok/s/GPU)", "Optimized (tok/s/GPU)", "Speedup", "Peak VRAM (Base → Opt)", "Status"],
          rows: [
            ["`1k × 1`", "1 short doc", "4,746.9", "**5,530.0**", "**1.165×**", "82.0 → 81.5 GiB", "7/7 PASS"],
            ["`1k × 12`", "12 short articles", "OOM (fit 1/3)", "**17,928.6**", "**Rescued**", "119.6 → **90.7 GiB** (`-28.9 GiB`)", "Fit 3/3"],
            ["`2k × 1`", "1 essay", "8,590.0", "**10,350.3**", "**1.205×**", "82.0 → 81.5 GiB", "7/7 PASS"],
            ["`2k × 5`", "5 essays", "15,921.8", "**17,669.2**", "**1.110×**", "110.3 → **88.1 GiB** (`-22.2 GiB`)", "7/7 PASS"],
            ["`4k × 1`", "1 medium report", "12,300.7", "**14,245.5**", "**1.158×**", "82.0 → 81.6 GiB", "7/7 PASS"],
            ["`4k × 2`", "2 medium reports", "14,995.6", "**16,663.3**", "**1.111×**", "100.6 → **83.5 GiB** (`-17.1 GiB`)", "7/7 PASS"],
            ["`8k × 1`", "1 long article", "14,411.8", "**15,977.2**", "**1.109×**", "100.6 → **83.4 GiB** (`-17.2 GiB`)", "7/7 PASS"],
            ["`16k × 1`", "1 extended report", "OOM", "**14,836.2**", "**Rescued**", "OOM → **87.6 GiB**", "Rescued 3/3"],
            ["`32k × 1`", "1 book-length doc", "OOM", "**12,986.1**", "**Rescued**", "OOM → **109.1 GiB**", "Rescued 3/3"],
          ],
        },
      },
      {
        heading: "Numerical & benchmark disclosures",
        paragraphs: [],
        bullets: [
          "Default submission runs pure `BF16` with `0` environment flags; `SM90 FP8 MoE` (`57dc5a4b`) and the `QuACK` SwiGLU epilogue (`148af8e8`) remain opt-in and off by default.",
          "In our saved `competition/result.json`, `compare.py` recorded `verdict.pass: false` solely because the *unmodified baseline* sat on the H200 VRAM limit at `1k × 12` and crashed on `2/3` baseline repeats (whereas our branch ran `3/3` repeats cleanly at **`17,928.6 tok/s/GPU`**); all `6/6` shared points pass `7/7` parity checks with zero failures.",
        ],
      },
      {
        heading: "How to Reproduce, Limits & Credits",
        paragraphs: [
          "`python scripts/benchmarks/reference/compare.py measure gpt-oss-20b-sft-ep2 --point 4096x1`",
          "Requires **`2× NVIDIA H200 SXM`** (`~4` min per single-point launch from a populated HF cache; cold-cache timing unmeasured). **Limits:** Measured on `2× NVIDIA H200 SXM` (`EP2`, `BF16` default, `0` env flags). **What it builds on:** PyTorch, Triton, FlashAttention, DeepEP, and SonicMoE grouped-GEMM patterns.",
        ],
      },
    ],
    receipts: [
      { label: 'Geometric mean', value: '1.142×' },
      { label: 'OOM rescues', value: '1k × 12, 16k × 1, 32k × 1' },
      { label: 'Memory saved at 2k × 5', value: '22.16 GiB' },
      { label: 'Frozen packed experts', value: '0' },
    ],
  },
  {
    tour: gemmaCinema,
    title: 'Gemma 4',
    subtitle: 'Phase-Split, Sliding Window and TapeSAC',
    badge: '1.072×',
    hardware: '2× NVIDIA H200 SXM',
    peak: '116.5 GiB',
    rescue: '3/3 books',
    checks: '7/7 passed',
    hook: 'Phase-Split overlapped compute with transfers. A cached sliding window and TapeSAC made room for three books.',
    sections: [
      {
        heading: "7. `opt-gemma` · 1.072× Gemma-4 26B-A4B via Phase-Split, TapeSAC & 0.0-ULP Inline PTX",
        paragraphs: [],
        bullets: [
          "**Model:** `google/gemma-4-26B-A4B-it`",
          "**Category:** `sft-step-time`",
          "**Reference Row:** `gemma4-26b-a4b-sft-ep2`",
          "**Hardware:** `2× NVIDIA H200 SXM` (`EP2`, `141 GiB` HBM3e per GPU)",
          "**Branch:** `opt-gemma`",
          "**Team lead:** `@parcadei`",
        ],
      },
      {
        heading: "What Gemma 4 Is & Why It Hits Both Walls",
        paragraphs: [
          "`google/gemma-4-26B-A4B-it` is a 26-billion-parameter hybrid model (`30` decoder layers, `~4B` active parameters per token) split across `2× NVIDIA H200 SXM` GPUs under 2-way Expert Parallelism (`EP2`). Inside every decoder layer, Gemma 4 runs **two feed-forward branches in parallel**: an always-on **dense MLP** (`Gemma4TextMLP`) sitting directly beside a **128-expert Mixture-of-Experts (`MoE`) branch** (`64` local experts per GPU), where a sibling router sends each token to the **top 8 active experts** (`top-8`). On the attention side, layers alternate between local sliding-window attention (`head_dim = 256`, looking back `1,024` tokens) and global attention (`head_dim = 512`, twice the width of standard attention slices).",
          "That hybrid geometry creates two immediate physical bottlenecks before a single tuning pass runs. For speed, shuffling routed tokens back and forth across the `NVLink` inter-chip bridge through a collective communication engine called `DeepEP` (`dispatch` and `combine`) stalls the GPU if the parallel dense MLP sits waiting on network transfers. For memory, `512`-wide attention tensors squeeze Hopper's `228 KB` fast on-chip workspace (`SRAM`) and blow past the `141 GiB` HBM ceiling on every book-length document size (`8k × 1`, `16k × 1`, and `32k × 1`), where Halo's unmodified baseline crashes OOM.",
        ],
      },
      {
        heading: "What We Built First: Phase-Split Overlap + Sliding Window & TapeSAC Memory Rescue",
        paragraphs: [
          "We tackled throughput and long-context memory first across `halo/models/families/gemma4.py`, `halo/kernels/gemma4_sonic_moe.py`, `halo/models/attention/sdpa_flex_sliding.py`, and `halo/models/tape_sac.py`:",
        ],
        bullets: [
          "**Full-token Phase-Split overlap + SonicMoE grouped GEMMs + fused QKV (`halo/kernels/gemma4_sonic_moe.py`):** Rather than running Gemma 4's dense MLP and routed MoE branch sequentially while NVLink transfers idle the compute array, our **full-token Phase-Split** schedule overlaps the dense MLP's `gate_proj` and `up_proj` matrix multiplies directly on top of `DeepEP` token dispatch, then overlaps its gated GELU activation (`GeGLU`) and `down_proj` directly on top of `DeepEP` combine. The backward pass mirrors that overlap for dense gradients and expert weight gradients (`dW`), running strictly on `default_stream` and `comm_stream` with **zero extra CUDA streams** (keeping token-halved Split-Sandwich opt-in). Pairing Phase-Split overlap with batched expert matrix multiplies (**SonicMoE grouped GEMMs**, keeping exact FP32 `GeGLU` intermediates) and fused Query-Key-Value projection (**fused QKV**) lifts speed across every runnable workload (`1.072×` geomean, peaking at **`1.105×`** on two 2,048-token essays at `2k × 2`).",
          "**Why CPU offload failed (`-41%`), and how Cached Sliding Window + TapeSAC rescued `8k`, `16k`, and `32k`:** To fit book-length `8k × 1`, `16k × 1`, and `32k × 1` sequences under `141 GiB`, we first tested offloading layer activations over `PCIe` to host CPU RAM. Throughput cratered by **`-41%`**, because the `64 GB/s` `PCIe` cable is **`75×` slower** than the H200's `4.8 TB/s` `HBM`, proving that on-chip recomputation beats host offload decisively. We therefore solved the memory cliff entirely on GPU. First, `sdpa_flex_sliding.py` caches a reusable lower-triangular boolean causal mask for unpadded rows inside the `1,024`-token sliding window (`q_length <= sliding_window`), alongside `BF16`-exact softcap chunked cross-entropy (`a64ad08e`, `98e6d6d1`). Second, our selective activation checkpointing planner (**TapeSAC**, commits `195c36bd` and `9ee5ee52`) runs a Pareto search across Gemma 4's asymmetric layer tiers (`TIER_0` uncheckpointed, `TIER_1` dense branch recomputed, `TIER_2` routed MoE sub-block recomputed while keeping expensive `512`-wide attention and dense MLP live, `TIER_F` full layer recomputed) aligned to a `0.82` EP memory cap. That cuts **`14.1` to `16.5 GiB`** off shared runs (`1k × 5`, five short 1,000-token docs: `126.0 → 109.4 GiB`, **`-16.5 GiB`**; `2k × 2`: `118.1 → 103.1 GiB`, **`-15.0 GiB`**; `4k × 1`, one 4,000-token report: `122.0 → 107.8 GiB`, **`-14.1 GiB`**) and rescues **all `3/3` book-length OOM workloads** (`8k × 1` at `106.8 GiB`, `16k × 1` at `109.7 GiB`, and `32k × 1` at `116.5 GiB`).",
        ],
      },
      {
        heading: "Then Came the 0.0-ULP Inline PTX Knife-Edge",
        paragraphs: [
          "Once Gemma 4 was fast and fit `32k` cleanly, fusing attention prep exposed the tightest numerical trap in the competition. To see why a tiny rounding detail can break a 26B model, picture 16-bit `BF16` numbers between `1.0` and `2.0` as a **128-tick steel ruler** whose ticks sit `1/128 = 0.0078125` apart. That single-tick gap is **1 Unit in the Last Place (`1 ULP`)**. (To keep the analogy honest: unlike a physical steel ruler with fixed millimeter spacing, `BF16` tick spacing doubles at every power of two, though between any two adjacent powers of two the ticks stay evenly spaced.)",
          "Normally a `1-ULP` shift vanishes into gradient noise. The catch is that Gemma 4's sibling router outputs cluster tightly around `0.02` to `0.06`, leaving razor-thin margins between the 8th-ranked selected expert and the 9th-ranked rejected expert. Any `1-ULP` nudge on borderline tokens can flip which expert wins a top-8 slot, sending those tokens down different weights across `30` layers and blowing out Step 2 loss parity (`loss_band`).",
          "Two separate compiler behaviors caused exactly that `1-ULP` drift when we tried standard Triton kernel fusion:",
        ],
        bullets: [
          "**Compiler `FMA` contraction (`fma.rn.bf16` vs `mul.rn + add.rn`):** When computing `a * b + c` inside rotary position embeddings (`gemma4_rope_only`), PyTorch's reference rounds the multiplication first and the addition second (`2` rounding steps). NVIDIA's PTX compiler (`NVPTX`) automatically contracts `a * b + c` into a single fused multiply-add instruction (`fma.rn.bf16`, `1` rounding step). Our `Z3` SMT solver formally proved those two expressions can land `1 ULP` apart on `BF16` inputs.",
          "**Divergent reduction trees in row normalization (`Gemma4RMSNorm`):** A fused Triton row-normalization kernel (`Gemma4RMSNorm`) looked fast on paper, *but* Triton's FP32 reduction tree sums vector lanes in a slightly different order than PyTorch's `aten::mean` tree, shifting outputs by `1 ULP` and immediately triggering top-8 routing flips.",
        ],
      },
      {
        heading: "We solved both hazards with a strict **reduction-free fusion boundary** and **inline PTX**:",
        paragraphs: [],
        bullets: [
          "**Explicit SM90 inline PTX `mul.rn.bf16` + `add.rn.bf16` (`45b42495`, `halo/kernels/gemma4_ops.py`):** Inside `gemma4_rope_only` (covering both `head_dim = 256` and `head_dim = 512`), we used `tl.inline_asm_elementwise` to emit explicit `mul.rn.bf16` followed by `add.rn.bf16` instructions so `NVPTX` can never contract them into `fma.rn.bf16`. Independent `BF16` forward and backward checks measure **`0.0` max diff (`0.0 ULP`)** across both head widths.",
          "**Reduction-free post-FFN residual scaling (`gemma4_res_add_scale`, `5290e3b4`) + exact `aten::mean` RMSNorm:** We restricted default elementwise fusion to reduction-free operations (`gemma4_res_add_scale`, also **`0.0` max diff / `0.0 ULP`** forward and backward) and moved fused Triton RMSNorm (`HALO_GEMMA4_FUSED_MERGE_BF16`) behind an opt-in flag (off by default) so every `Gemma4RMSNorm` executes PyTorch's exact `aten::mean` reduction tree.",
        ],
      },
      {
        heading: "Step 2 parity",
        paragraphs: [
          "With `0` environment flags and `0` waivers, Gemma 4's router stayed locked on Step 2, passing all **`7/7` Halo parity checks** cleanly with **`RC=0` PASS**.",
        ],
      },
      {
        heading: "Shared Modularity Across Tracks",
        paragraphs: [
          "`opt-gemma` shares `TapeSAC` (`halo/models/tape_sac.py`), `SonicMoE` grouped GEMM, and `AdamWBF16` multi-tensor launch planning directly with `opt-inkling`, `opt-nemotron`, `opt-meta`, `opt-hf`, and `opt-gpt-oss`. Its `fma.rn.bf16` non-contraction theorem, TMA bounds, `TapeSAC` memory budgets, and discrete MoE routing-descent invariant (`F(ker q) ⊆ ker q`) are machine-checked inside `parcadei/halo-ptx-verifier`.",
        ],
      },
      {
        heading: "Verified Results & Numerical Disclosures",
        paragraphs: [
          "Official 3-repeat `compare.py run gemma4-26b-a4b-sft-ep2` on `2× NVIDIA H200 SXM` (`EP2`, `25` steps, `1` discarded warm-up launch, `3` interleaved repeats, seed `42`, base `db5cca3f2f52`, head `45b42495ae17`, pure `BF16`, **`0` environment flags**, `79.4 min` full 8-point sweep, **`RC=0` PASS**): geometric mean throughput across all `5` shared points rose from `5,967.5` to **`6,399.2 tok/s/GPU`** (**`1.072×`**, `+7.23%`), with **`5/5` shared points outside noise**, **`5/5` passing all `7/7` checks including Step 2 (`loss_band`) with `0` waivers**, **`627/627`** updated parameters matching base, and **`3/3` book-length OOM rescues** (`8k × 1`, `16k × 1`, `32k × 1`).",
        ],
        table: {
          headers: ["Shape (`seq × batch`)", "Human Scale", "Baseline (tok/s/GPU)", "Optimized (tok/s/GPU)", "Speedup", "Peak VRAM (Base → Opt)", "Status"],
          rows: [
            ["`1k × 1`", "1 short doc", "2,970.1", "**3,175.5**", "**1.069×**", "101.9 → 100.9 GiB", "7/7 PASS (Step 2 PASS, 0 waivers)"],
            ["`1k × 5`", "5 short docs", "7,498.7", "**8,040.2**", "**1.072×**", "126.0 → **109.4 GiB** (`-16.5 GiB`)", "7/7 PASS (Step 2 PASS, 0 waivers)"],
            ["`2k × 1`", "1 essay", "5,469.7", "**5,738.4**", "**1.049×**", "101.9 → 101.0 GiB", "7/7 PASS (Step 2 PASS, 0 waivers)"],
            ["`2k × 2`", "2 essays", "8,024.1", "**8,866.1**", "**1.105×**", "118.1 → **103.1 GiB** (`-15.0 GiB`)", "7/7 PASS (Step 2 PASS, 0 waivers)"],
            ["`4k × 1`", "1 medium report", "7,741.9", "**8,260.8**", "**1.067×**", "122.0 → **107.8 GiB** (`-14.1 GiB`)", "7/7 PASS (Step 2 PASS, 0 waivers)"],
            ["`8k × 1`", "1 short book", "OOM", "**9,880.1**", "**Rescued**", "OOM → **106.8 GiB**", "Rescued 3/3"],
            ["`16k × 1`", "1 medium book", "OOM", "**9,330.0**", "**Rescued**", "OOM → **109.7 GiB**", "Rescued 3/3"],
            ["`32k × 1`", "1 full book (~80 pages)", "OOM", "**7,873.3**", "**Rescued**", "OOM → **116.5 GiB**", "Rescued 3/3"],
          ],
        },
      },
      {
        heading: "Numerical & benchmark disclosures",
        paragraphs: [],
        bullets: [
          "Independent `BF16` forward and backward unit checks measure **`0.0 ULP`** (`0.0` max diff) specifically for `gemma4_rope_only` (`head_dim ∈ {256, 512}`) and `gemma4_res_add_scale`. These checks do not establish whole-step bitwise identity: at `4096 × 1`, Step 1 loss differed by `1 FP32 ULP`, and Step 2 passed `loss_band` cleanly with zero waivers (`compare.py` receipts do not print raw Step 2 scalars).",
          "Fused Triton RMSNorm (`HALO_GEMMA4_FUSED_MERGE_BF16`) remains opt-in and off by default to preserve PyTorch's `aten::mean` reduction tree, and token-halved Split-Sandwich remains opt-in behind default full-token Phase-Split overlap.",
        ],
      },
      {
        heading: "How to Reproduce, Limits & Credits",
        paragraphs: [
          "`python scripts/benchmarks/reference/compare.py measure gemma4-26b-a4b-sft-ep2 --point 4096x1`",
          "Requires **`2× NVIDIA H200 SXM`** (`~4` min per single-point launch from a populated HF cache; **`79.4` min** for the full 8-point 3-repeat `compare.py run` sweep). **Limits:** Measured on `2× NVIDIA H200 SXM` (`EP2`, `BF16` default, `0` env flags). **What it builds on:** PyTorch, Triton, FlashAttention, DeepEP, QuACK / SonicMoE grouped GEMM patterns, Lean 4.34, Z3, and TensorLean (`arXiv:2612.05654`).",
        ],
      },
    ],
    receipts: [
      { label: 'Geometric mean', value: '1.072×' },
      { label: 'Book OOM rescues', value: '3/3' },
      { label: 'RoPE and residual scaling', value: '0.0 ULP' },
      { label: 'Step 2', value: 'PASS · 0 waivers' },
    ],
  },
  {
    tour: verifierCinema,
    title: 'HALO PTX Verifier',
    subtitle: 'Lean 4.34 and Z3',
    badge: '463 declarations',
    hardware: 'CPU · Lean 4.34 / Z3',
    checks: '289 tests passed',
    hook: 'Z3 audited 24 PTX kernels on a CPU in 3.88 seconds.',
    sections: [
      {
        heading: "8. `halo-ptx-verifier` · Standalone Zero-Mathlib Lean 4.34 + Z3 GPU Verifier",
        paragraphs: [],
        bullets: [
          "**Repository:** `parcadei/halo-ptx-verifier`",
          "**License:** `Apache-2.0`",
          "**Scope:** `463` live-audited Lean `4.34.0` declarations (`0` external Lean deps, `0` Mathlib) + `Z3 SMT` PTX/Triton/cost-refinement engine + `7/7` NativeTrust auditor + `289` standalone pytest checks PASS",
          "**Team lead:** `@parcadei`",
        ],
      },
      {
        heading: "The Bottleneck",
        paragraphs: [
          "Custom GPU kernel engineering usually runs on a slow, expensive trial-and-error loop. Engineers write a fused Triton or low-level assembly (`PTX`) kernel, rent an H200 node, run three or four test shapes (`1k × 1`, `2k × 1`, `4k × 1`), and hope the remaining billions of legal tensor dimensions hold. Across real production sizes, rare bugs slip silently past those sample tests onto expensive silicon: a masked load forgets a fallback value and injects `NaN` into softmax, a 32-bit integer (`int32`) index-times-stride offset wraps past `2 GiB`, an unsynchronized cross-stream launch clobbers live workspace bytes, or `NVPTX` quietly contracts `a * b + c` into `fma.rn.bf16`, shifting a `BF16` value by `1 ULP` and flipping an MoE router on Step 2.",
          "We needed a verification gate that runs on a laptop CPU in seconds at **`$0` GPU cost** *before* launching cloud nodes, without bloating any of our 7 Halo submission branches with verification dependencies.",
        ],
      },
      {
        heading: "What Broke Earlier Verification Approaches",
        paragraphs: [
          "Two traps defeat naive formal verification. First, importing heavyweight proof libraries like Lean's `Mathlib` forces evaluators to download gigabytes of external dependencies and wait through long builds before checking a single theorem. Second, a green compiler run alone cannot guarantee honesty: a file can compile cleanly while hiding an unfinished `sorry` placeholder, delegating trust to unverified compiled code via `native_decide` or `bv_decide`, declaring a custom `axiom`, or proving a **vacuous** theorem whose preconditions silently contradict one another.",
        ],
      },
      {
        heading: "What We Built and Why",
        paragraphs: [
          "We built `parcadei/halo-ptx-verifier` cleanly as a standalone **Apache-2.0** repository (`215` tracked files) combining two complementary verification engines behind a 7-gate live trust auditor:",
        ],
        bullets: [
          "**Engine 1: Zero-Mathlib Lean 4.34.0 Proof Suites (`lean_certs/` + `deepep_lean/`, `463` live-audited declarations):** Rather than testing three shapes, Lean's core type-checker proves universal invariants across *every* legal input simultaneously with **zero external Lean packages** and **zero Mathlib**. Across `17` modules in `lean_certs/` (`404` declarations) and `2` modules in `deepep_lean/` (`59` declarations), Lean proves `BF16` pack/unpack round-trips, grouped GEMM Tensor Memory Accelerator (`TMA`) tile bounds and bank-conflict-free shared-memory address shuffles (`XOR swizzle bijections`), producer-consumer hardware barriers (`PTX mbarrier` synchronization), all-masked online-softmax `NaN` guards, softmax backward conservation, high-precision reduction tree bounds, Last-In First-Out save-and-recompute stack safety (`TapedAutograd` grab-drop-glue algebra, `22` theorems grounded in Abbott & Zardini, *Grab, Drop, Glue*, `arXiv:2612.04311`), CPU tokenization chunk equivalence, routing equivalence preservation (`F(ker q) ⊆ ker q`, proving small upstream differences do not scramble router buckets), single-copy vs dual-copy `FP8` VRAM feasibility, and `DeepEP` distributed consensus, coordinated refusal, publish-before-read ordering, and token conservation.",
          "**Engine 2: Z3 SMT PTX, Triton & Pre-GPU Cost-Refinement Gate (`src/halo_verifier/`):** Lean checks universal algebraic models; an automated constraint solver (**Z3 SMT**, capped at `512 MB` and `2,000 ms` per query) inspects actual compiled **PTX** instructions, Triton Python ASTs, launch-stream timelines, and H200 hardware profiles (`H200_SXM`, `B200_SXM`, `B300_SXM`) to search every possible bit pattern for concrete counterexamples. Triton `3.6.0` + `Z3` compiled and audited `24` real PTX kernels across Hopper (`sm90`) and Blackwell (`sm100`, `sm103`) in **`3.88 s`** on CPU, matched **`21/21` Z3 admission backtest verdicts** (`100%` precision and `100%` recall across 4 pre-GPU gates plus `Gate B` tile geometry and `TapeSAC` memory caps, alongside 4 counterexample-guided probes that separate fast from slow kernels when naive byte counts alias them together, known as `CEGAR` observer refinement), verified cross-architecture `PTX` equivalence, and sealed certified runs inside tamper-evident **SHA-256 `halo-receipt-v1`** JSON bundles (`receipt_v1.py`) and Merkle-hashed kernel registry bundles (`pckr`, `5.022 ms` verification).",
          "**Live 7-Gate Trust & Anti-Vacuity Auditor (`native_trust_audit.py`):** To guarantee zero fake proofs, `native_trust_audit.py` inspects both standalone Lean suites statically and live inside Lean `4.34.0` across **`7/7` hard gates**:",
          "`own_zero_hard_escapes`: `0` `sorry` unfinished-proof placeholders, `0` `native_decide` or `bv_decide` external-compiler shortcuts, and `0` unproven custom `axiom` declarations.",
          "`spec_layer_dag_and_zero_mathlib`: spec files (`HaloSpec.lean`, `DeepEPSpec.lean`, `FrozenSpecs.lean`) never import proof files, with `0` Mathlib imports.",
          "`live_all_suites_standard_axioms_only`: queries `Lean.collectAxioms` across all `463` live declarations, permitting only `{propext, Classical.choice, Quot.sound}`.",
          "`live_zero_structure_prop_field_violations` & `live_zero_unexpected_unused_prop_hyps`: live anti-vacuity linters blocking unsatisfiable or unused logical proposition (`Prop`) assumptions.",
          "`live_fuel_kernelize_standard_axioms_only` & `live_bf16_zero_native_axioms`: confirms fuel-bounded kernelization and `BF16` bit proofs rely solely on standard Lean kernel axioms.",
          "**Optional Upstream TensorLean Bridge (`deep_lean/`):** Separate from our standalone `463`-declaration core, an optional `8`-file bridge integrates with upstream **TensorLean** (`arXiv:2612.05654`) when cloned into `vendor/TensorLean`, lifting `24` PTX kernels (`16` direct + `8` composed) across `sm_90a`, `sm_100`, and `sm_103`. When `vendor/TensorLean` is absent, optional bridge tests skip cleanly while the full standalone verifier builds and passes.",
        ],
      },
      {
        heading: "Concrete Pre-Silicon Failures Caught",
        paragraphs: [],
        bullets: [
          "**Gemma-4 `fma.rn.bf16` 1-ULP router flip (`opt-gemma`):** Z3 bit-blasted `BF16` arithmetic to prove `fma.rn.bf16` diverges by `1 ULP` from separate `mul.rn.bf16 + add.rn.bf16`, directly motivating the inline `PTX` fix in `gemma4_rope_only` that locked `0.0 ULP` parity and passed Step 2 with zero waivers.",
          "**Upstream masked-softmax `NaN` hazard (`reports/halo_upstream_audit.json`):** Static Triton AST analysis flagged `TRITON_MASKED_LOAD_MISSING_OTHER` (`P1_HIGH`) at `halo/kernels/masked_softmax.py:37`, where masked-off elements lacked an explicit `other=` fill before entering `tl.exp`.",
          "**Nemotron `int32` offset overflow (`reports/halo_7track_audit.json`):** Z3 flagged `TRITON_INT32_OFFSET_OVERFLOW` (`P1_HIGH`) at `halo/kernels/nemotron_gated_norm.py:263` and emitted the concrete counterexample `rows=2147483648, row=1305762399, stride=1073741825, offset=1402051701318638175`, proving the index-times-stride product wrapped before pointer addition.",
          "**Online-softmax `-oo` NaN witness (`reports/halo_ptx_audit.md`) & pre-GPU H200 performance rejections (`reports/cost_refinement_audit.md`):** Z3 PTX checking caught `ONLINE_SOFTMAX_NEG_INF_NAN` (`P1_HIGH`) at `softcap_cross_entropy.ptx:486` (witnessing `block_max=\"-oo\"`, `difference=\"NaN\"`), while pre-GPU cost-refinement gates rejected unfused rowwise `FP8` (`-15.4%` to `-26.4%`) and under-tiled Pingpong EVT at `T = 4096` (`-3.3%`) before burning GPU time while admitting fused fast-accum `FP8` (`+32.3%` over unfused).",
        ],
      },
      {
        heading: "Verified Component Inventory",
        paragraphs: [],
        table: {
          headers: ["Component", "Scope", "Verified Status", "External Lean Deps"],
          rows: [
            ["`lean_certs/`", "`17` modules (`HaloSpec`, `HaloCerts`, `FrozenSpecs`, `Audit`, `AntiVacuity`)", "**`404` declarations**, `0` warnings, `0` errors, `0` `sorry`", "**None** (`0` Mathlib)"],
            ["`deepep_lean/`", "`2` modules (`CollectiveAgreement`, `TransportRefinement`)", "**`59` declarations**, `0` warnings, `0` errors, `0` `sorry`", "**None** (`0` Mathlib)"],
            ["`native_trust_audit.py`", "Static + live Lean `4.34.0` kernel & anti-vacuity auditor", "**`7/7` NativeTrust PASS** (`0` `native_decide`, `0` custom axioms)", "Standalone Python"],
            ["`src/halo_verifier/`", "Z3 PTX/Triton/DeepEP verifier, cost refinement, `halo-receipt-v1`, `pckr`", "**`24/24` PTX audited in `3.88 s`** (`sm90`/`sm100`/`sm103`), **`21/21` Z3 admission verdicts**", "`z3-solver`"],
            ["`tests/`", "Standalone Python + Z3 + Lean test suite", "**`289` standalone pytest PASS** (`295 passed, 7 skipped` when sibling worktrees sit adjacent)", "`pytest`, `z3-solver`"],
            ["`deep_lean/`", "Optional upstream TensorLean PTX-lift bridge (`8` files)", "`24` PTX kernels lifted (`16` direct + `8` composed) when vendor cloned", "Optional `vendor/TensorLean`"],
          ],
        },
      },
      {
        heading: "How to Reproduce, Limits & Credits",
        paragraphs: [
          "`# 1. Build both standalone Zero-Mathlib Lean 4.34 suites (0 warnings, 0 errors)\n(cd lean_certs && LEAN_NUM_THREADS=1 lake build)\n(cd deepep_lean && LEAN_NUM_THREADS=1 lake build)\n\n# 2. Run the 7-gate static + live Lean trust audit\npython3 native_trust_audit.py --no-vendor --fail-on-bv-decide\n\n# 3. Run the standalone Python + Z3 + Lean verification suite\npytest -q`",
          "**Hardware & wall time:** Pure CPU on any laptop (`~15-30 s` cold Lean build, `3.88 s` PTX compile + Z3 audit, **`$0` GPU cost**). **Limits:** Formal models verify declared launch contracts, PTX arithmetic and memory bounds, hardware cost profiles, and collective transport specs rather than physical silicon microarchitecture; they complement live H200 `compare.py` benchmarking rather than replacing it. **What it builds on:** Lean `4.34.0`, Z3 SMT Solver, Abbott & Zardini (*Grab, Drop, Glue*, `arXiv:2612.04311`), TensorLean (`arXiv:2612.05654`) for the optional `deep_lean/` frontend, NativeTrust (`arXiv:2611.00373v1`), and Lean source/anti-vacuity linters adapted under Apache-2.0.",
        ],
      },
    ],
    receipts: [
      { label: 'Lean declarations', value: '463' },
      { label: 'NativeTrust', value: '7/7 passed' },
      { label: 'Z3 admission backtest', value: '21/21 matched' },
      { label: 'License', value: 'Apache-2.0' },
    ],
  },
].map((episode, index) => ({
  ...episode,
  primer: false as const,
  ...filmDetails(episode.tour, 'EP ', index),
}));
export type Episode = (typeof episodes)[number];

function filmDetails({ id, duration }: CinemaTourSpec, prefix: string, index: number) {
  return {
    id,
    ep: prefix + String(index + 1).padStart(2, '0'),
    thumbnail: '/thumbs/' + id + '.png',
    durationLabel:
      Math.floor(duration / 60) + ':' + String(Math.floor(duration % 60)).padStart(2, '0'),
  };
}

export const foundations = [
  {
    tour: foundation01Cinema,
    title: foundation01Cinema.title,
    badge: 'Tokens & Weights',
    hook: "How does a piece of text become a row of numbers?",
    sections: [
      {
        heading: "From text to a row number",
        paragraphs: [
          "A tokenizer cuts text into pieces called **tokens**. A piece might be a whole word, part of a word or even a space. Each piece has an ID in a vocabulary. Two nearby IDs need not mean anything alike.",
        ],
      },
      {
        heading: "What the model learns",
        paragraphs: [
          "The ID selects a row in the **embedding** table. That row is a vector, a list of numbers the model can work with. Training adjusts those numbers along with the other **weights** that mix the features of each vector. Reading the same token twice starts with the same row, even when the surrounding words change its meaning.",
        ],
      },
    ],
    receipts: [
      { label: 'Token', value: 'A piece of text' },
      { label: 'ID', value: 'A vocabulary index' },
      { label: 'Embedding', value: 'A learned vector' },
      { label: 'Weights', value: 'Numbers adjusted during training' },
    ],
  },
  {
    tour: foundation02Cinema,
    title: foundation02Cinema.title,
    badge: 'Attention',
    hook: "How does a model decide which earlier words matter to the word it is reading?",
    sections: [
      {
        heading: "One vector, three jobs",
        paragraphs: [
          "A **projection** is a linear weight matrix that reshapes a token vector into a specialized role. Multiplying by `q_proj` makes a query (what to look for), `k_proj` makes a key (what to match against), and `v_proj` makes a value (what to pass along).",
        ],
      },
      {
        heading: "How position changes the match",
        paragraphs: [
          "**RoPE** rotates pairs of numbers in each query and key by angles that depend on position. Their dot product then reflects how far apart the tokens are. Softmax turns the allowed match scores into shares that add to one. Each attention head uses those shares to mix the values. The output projection `o_proj` maps the combined head results back to the width of the token vector.",
        ],
      },
    ],
    receipts: [
      { label: 'Query', value: 'What this token seeks' },
      { label: 'Key', value: 'What a token can match' },
      { label: 'Value', value: 'Information to mix' },
      { label: 'RoPE', value: 'Position encoded by rotation' },
    ],
  },
  {
    tour: foundation11Cinema,
    title: foundation11Cinema.title,
    badge: 'Transformer Block',
    hook: "Follow one token through a block that adds context and filters features without erasing the input.",
    sections: [
      {
        heading: "Keep a running total",
        paragraphs: [
          "The **residual stream** carries a vector for each token. RMSNorm divides by a measure of the vector's typical size and applies learned scales. Attention reads this normalized copy, and the block adds the result to the original stream. A second normalization prepares the input for the feed-forward layer.",
        ],
      },
      {
        heading: "Read the three weight tables",
        paragraphs: [
          "In **SwiGLU**, `up_proj` is the expander weight table. It makes a wider list of features. In parallel, `gate_proj` is the filter or valve weight table. Its output passes through a curve called SiLU, then multiplies the expanded features one by one. The `down_proj` shrink-back weight table returns the result to the original width so the block can add it to the stream.",
        ],
      },
      {
        heading: "Why GPT-OSS calls it `gate_up`",
        paragraphs: [
          "GPT-OSS packs the gate and up weights into one table, alternating their output channels: `gate 0, up 0, gate 1, up 1`. Each pair still supplies a valve and the feature it controls. The down projection stays separate.",
        ],
      },
    ],
    receipts: [
      { label: 'Residual stream', value: 'Running sum of updates' },
      { label: 'RMSNorm', value: 'Scale by root mean square' },
      { label: 'SwiGLU', value: 'Gate expanded features' },
      { label: 'gate_up', value: 'Interleaved gate and up weights' },
    ],
  },
  {
    tour: foundation03Cinema,
    title: foundation03Cinema.title,
    badge: 'Loss & Softmax',
    hook: "Why does a confident wrong guess cost more than an uncertain one?",
    sections: [
      {
        heading: "Turn scores into odds",
        paragraphs: [
          "The model produces a raw score, or **logit**, for each possible next token. Softmax exponentiates the scores and divides each result by the total. The resulting probabilities add to one.",
        ],
      },
      {
        heading: "Price the correct token",
        paragraphs: [
          "For one known answer, **cross-entropy** is the negative natural log of its probability. Giving the answer 50% costs about 0.69. Giving it 1% costs about 4.61. For each logit, the gradient is its probability minus its target, which is one for the answer and zero elsewhere.",
        ],
      },
    ],
    receipts: [
      { label: 'Logit', value: 'Raw prediction score' },
      { label: 'Softmax', value: 'Scores to probabilities' },
      { label: 'Target', value: 'Observed next token' },
      { label: 'Loss', value: 'Cost of the prediction' },
    ],
  },
  {
    tour: foundation04Cinema,
    title: foundation04Cinema.title,
    badge: 'Gradients & AdamW',
    hook: "Trace one prediction error back to the weights that helped cause it.",
    sections: [
      {
        heading: "What to keep from the forward pass",
        paragraphs: [
          "An **activation** is an intermediate result, such as the features a layer produces for a token. During training, the model saves some of these results or computes them again so it can work backward from the loss.",
        ],
      },
      {
        heading: "How far to move a weight",
        paragraphs: [
          "A **gradient** tells us how the loss would change for a tiny increase in a weight. AdamW tracks moving averages of gradients and squared gradients. It uses the first to choose a direction and the second to scale the step. A separate weight decay step nudges selected weights toward zero.",
        ],
      },
    ],
    receipts: [
      { label: 'Activation', value: 'Intermediate result' },
      { label: 'Gradient', value: 'Slope of the loss' },
      { label: 'AdamW', value: 'Adaptive update rule' },
      { label: 'Weight decay', value: 'Separate pull toward zero' },
    ],
  },
  {
    tour: foundation05Cinema,
    title: 'Inside a GPU: CPU vs GPU, HBM, SRAM & OOM',
    badge: 'GPU Memory',
    hook: "Why can a model fit in GPU memory and still run out of space during training?",
    sections: [
      {
        heading: "Divide the work",
        paragraphs: [
          "A CPU has a few powerful cores suited to varied instructions and branching decisions. A GPU runs many similar operations at once. A large matrix product gives those workers plenty of independent results to compute.",
        ],
      },
      {
        heading: "Budget for the busiest moment",
        paragraphs: [
          "**HBM** holds large arrays on the GPU package. Workers bring small tiles into fast on-chip **SRAM** for reuse. Training needs room for weights, saved activations, gradients and optimizer state. Even a short-lived extra buffer can push the peak past available memory and trigger an out-of-memory error.",
        ],
      },
    ],
    receipts: [
      { label: 'CPU', value: 'Varied control flow' },
      { label: 'GPU', value: 'Many parallel operations' },
      { label: 'HBM', value: 'High-bandwidth storage' },
      { label: 'SRAM', value: 'Fast on-chip working space' },
    ],
  },
  {
    tour: foundation06Cinema,
    title: foundation06Cinema.title,
    badge: 'Kernels & Graphs',
    hook: "Two GPU programs can do the same math and spend very different amounts of time moving data.",
    sections: [
      {
        heading: "What the CPU launches",
        paragraphs: [
          "A **kernel** is a program the GPU runs across many threads. In a matrix multiply called **GEMM**, groups of threads compute small tiles of the answer. They reuse input values across several products before writing the tile back.",
        ],
      },
      {
        heading: "Two ways to cut waiting",
        paragraphs: [
          "If a second kernel immediately reads the first result to apply a function, **fusion** can keep that result on chip instead of writing it out and fetching it again. A **CUDA Graph** tackles a different delay: the CPU can replay a recorded sequence of operations without submitting each launch separately.",
        ],
      },
    ],
    receipts: [
      { label: 'Kernel', value: 'GPU program' },
      { label: 'GEMM', value: 'Matrix multiply and accumulate' },
      { label: 'Fusion', value: 'Combine neighboring operations' },
      { label: 'CUDA Graph', value: 'Replay a sequence of work' },
    ],
  },
  {
    tour: foundation07Cinema,
    title: foundation07Cinema.title,
    badge: 'LoRA & MoE',
    hook: "Which weights change during training, and which ones run for a particular token?",
    sections: [
      {
        heading: "Train a small correction",
        paragraphs: [
          "**LoRA** freezes a large weight matrix and trains two smaller matrices instead. One maps the input into a narrow space and the other maps it back out. Their contribution adds to the original output. The width of that narrow space sets the rank limit of the correction.",
        ],
      },
      {
        heading: "Choose experts per token",
        paragraphs: [
          "In a **mixture of experts**, a router scores several feed-forward networks for each token. It selects a few and combines their outputs using routing weights. LoRA limits what gets trained, while routing limits which experts run. A model can use both.",
        ],
      },
    ],
    receipts: [
      { label: 'LoRA', value: 'Low-rank correction' },
      { label: 'Rank', value: 'Width of the adapter bottleneck' },
      { label: 'Router', value: 'Scores experts per token' },
      { label: 'Expert', value: 'A selectable network' },
    ],
  },
  {
    tour: foundation08Cinema,
    title: 'Multi-GPU Scaling: NVLink, PCIe & Expert Parallelism',
    badge: 'Multi-GPU',
    hook: "A token can spend more time traveling between GPUs than being processed by an expert.",
    sections: [
      {
        heading: "Where the experts live",
        paragraphs: [
          "With **expert parallelism**, different GPUs hold different experts. The router may choose an expert on another GPU. Workers group tokens by destination and exchange them, then send the results back to restore the original token order.",
        ],
      },
      {
        heading: "What sets the pace",
        paragraphs: [
          "PCIe connects devices in a server. NVLink gives supported GPUs a high-bandwidth path between them. Faster links can shorten transfers, but if most tokens choose experts on one GPU, the other GPUs still wait for it to finish.",
        ],
      },
    ],
    receipts: [
      { label: 'Expert parallelism', value: 'Split experts across GPUs' },
      { label: 'All-to-all', value: 'Exchange batches by destination' },
      { label: 'PCIe', value: 'General device interconnect' },
      { label: 'NVLink', value: 'High-bandwidth GPU link' },
    ],
  },
  {
    tour: foundation09Cinema,
    title: foundation09Cinema.title,
    badge: 'BF16 / FP8 / ULP',
    hook: "Why can a small change in arithmetic produce a different answer on the same GPU?",
    sections: [
      {
        heading: "Count the gaps",
        paragraphs: [
          "BF16 uses 16 bits per number, while FP8 uses eight. Fewer bits save space but leave fewer distinct values. A **ULP** measures the spacing at a given scale. Near larger magnitudes, even the same format can leave a wider gap between neighboring numbers.",
        ],
      },
      {
        heading: "Count the roundings",
        paragraphs: [
          "A fused multiply-add (**FMA**) computes a product plus a sum with one final rounding. Separate operations can round twice and land on a neighboring value. An invalid operation such as zero divided by zero can instead produce **NaN**, a marker that can spread through later calculations.",
        ],
      },
    ],
    receipts: [
      { label: 'BF16', value: '16-bit floating point' },
      { label: 'FP8', value: '8-bit floating point' },
      { label: 'ULP', value: 'Unit in the last place' },
      { label: 'FMA', value: 'Multiply and add, round once' },
    ],
  },
  {
    tour: foundation10Cinema,
    title: 'Proof Before Silicon: PTX, Z3, Lean & Receipts',
    badge: 'PTX / Z3 / Lean',
    hook: "How can you check a proposed GPU shortcut before spending time on a hardware run?",
    sections: [
      {
        heading: "Ask for a counterexample",
        paragraphs: [
          "**PTX** describes GPU operations in a virtual instruction language. To check a rewrite, encode both versions and ask **Z3** whether any allowed input makes the results differ. A single example disproves the claim. If the solver rules out every example, that conclusion covers only the encoded rules and inputs.",
        ],
      },
      {
        heading: "Keep a checkable record",
        paragraphs: [
          "**Lean** checks a proof against a precise statement. A receipt can tie that statement and the check result to a particular file by recording its hash. Change the file and the hash changes. A correctness proof still leaves one question for the hardware: is the new version faster?",
        ],
      },
    ],
    receipts: [
      { label: 'PTX', value: 'Virtual GPU instructions' },
      { label: 'Z3', value: 'Checks for counterexamples' },
      { label: 'Lean', value: 'Checks formal proofs' },
      { label: 'Receipt', value: 'Record tied to an artifact' },
    ],
  },
].map((primer, index) => ({
  ...primer,
  primer: true as const,
  ...filmDetails(primer.tour, 'F', index),
}));
