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
        heading: "Mistral prepares data 72.255× faster and tokenises 64.593× faster",
        paragraphs: [],
        bullets: [
          "**Model:** `mistralai/Mistral-Small-4-119B-2603`",
          "**Category:** `data-processing`",
          "**Reference row:** `mistral-small-4-data-processing-cpu16`",
          "**Companion row:** `mistral-small-4-tokenization-cpu16`",
          "**Hardware:** `\"\"` (16 pinned x86_64 CPUs, CPU-only)",
          "**Branch:** `opt-mistral`",
          "**Team lead:** `@parcadei`",
          "**Throughput:** Data preparation rose from `1,767.5 to 127,713.9 rows/s` and cold runs fell from `83.7 s to 27.1 s`. Tokenisation alone went from `1.94M to 125.51M text-tokens/s`, with launch-to-exit time down from `73.9 s to 19.7 s`. Both runs produced bit-identical `batch_digests`.",
        ],
      },
      {
        heading: "One thread left 15 cores waiting",
        paragraphs: [
          "We had 100,000 independent web articles to prepare for Mistral Small 4. With 16 pinned CPU cores, we could have worked on 16 articles at once. Yet the baseline at `db5cca3f2f52` took **83.7 seconds** from launch to exit and managed just `1,767.5 rows/s`.",
          "The profile showed 15 cores sitting idle for much of the run. Even the busy core spent time on work the model never needed.",
        ],
        bullets: [
          "**Python queued the work.** Only one thread at a time could run Python bytecode under the **global interpreter lock (GIL)**. That thread had to fetch rows, split strings and assemble batches.",
          "**The scanner kept backtracking.** Before merging word fragments, a regular expression looked for spaces, punctuation and runs of digits. Checking the text character by character meant tens of billions of branches.",
          "**We decoded columns we never read.** Each compressed Parquet file stores text separately from URLs, scores and identifiers. The loader decoded whole row groups, then copied data between Arrow buffers and Python objects.",
          "**The clock started before the first article.** Halo times everything from Python starting up to the last file closing. Importing PyTorch and CUDA took tens of seconds on a job that never used a GPU.",
        ],
      },
      {
        heading: "A serial fallback cut the speedup from 56.172× to 32.189×",
        paragraphs: [
          "We wrote C99 decoders so workers could unpack Snappy and Zstd pages without calling PyArrow. In a head-to-head test at `cc13dd30`, our scalar code lost to PyArrow’s vectorised C++ routines. We kept PyArrow for decompression and used C99 to split, merge and pack the text.",
          "Then a fallback in the loader quietly made all 16 workers read files in turn. The hashes still matched, but the speedup fell from **56.172×** to **32.189×**. Timing the whole run exposed the regression. Once workers could stream Parquet pages into Arrow without sharing a lock, the speedup reached **72.255×**.",
        ],
      },
      {
        heading: "All 16 cores now work on the same stream",
        paragraphs: [
          "The loader in `halo/data/sources/loading.py` feeds workers as pages arrive. The entry point is `halo/data/preprocessed/prepare_dataset_tool.py`. From there, `halo/data/preprocessed/tokenization.py` calls the native engine and `halo/data/preprocessed/text_batch.py` assembles batches.",
        ],
      },
      {
        heading: "The loader reads only the text",
        paragraphs: [
          "Each local `fineweb-edu` shard lists its columns in the Parquet footer. We use that list to request just `text` at `cc13dd30` and `00fffa52`. PyArrow workers decompress the pages into shared **Arrow IPC** buffers, where C and Python can read the same bytes and offsets without copying each string.",
        ],
      },
      {
        heading: "Workers scan 64 bytes at a time",
        paragraphs: [
          "Halo compiles the C99 code in `halo/data/preprocessed/native_text_engine.py` and calls it through `ctypes`. That call releases the GIL, so 16 workers can scan UTF-8 text in parallel.",
          "At `00fffa52`, each worker tests **64 bytes** at a time with vector instructions. It records spaces, ASCII letters, digits and UTF-8 continuation boundaries in 64-bit masks. Those masks tell the worker where to split the text before looking up any merges.",
        ],
      },
      {
        heading: "Workers reuse token IDs for familiar fragments",
        paragraphs: [
          "To turn `t` and `h` into `th`, then `th` and `e` into `the`, the tokeniser merges adjacent pieces in priority order. That’s **byte-pair encoding (BPE)**. Across 100,000 articles, fragments such as `\" the\"`, `\" and\"` and `\" of\"` recur tens of millions of times.",
          "At `00fffa52`, each worker uses a `wyhash` fingerprint to look up short fragments in its own **L1/L2 cache**. If neither level has the answer, the worker runs BPE and saves the exact Mistral Small 4 token IDs. Throughput rose from **1.94M to 125.51M text-tokens/s** with **0** differences in token IDs.",
        ],
      },
      {
        heading: "Packing long documents first leaves less padding",
        paragraphs: [
          "Training uses fixed-length blocks, so every empty slot costs compute. Workers take spare work from one another and pack the longest sequences first. Each sequence goes into the tightest gap it fits, a rule called **best-fit decreasing (BFD)**.",
          "At `cc13dd30` and `00fffa52`, the packer never splits a document or changes its token order. Deterministic packing rules keep the Arrow IPC output 100% reproducible.",
        ],
      },
      {
        heading: "Cold runs saved 56.6 seconds before later import changes",
        paragraphs: [
          "At `00fffa52`, median launch-to-exit time fell from **83.7 s to 27.1 s**. That saving predates the change at `24535920`, where `halo/data/deferred_imports.py` lets text-only jobs defer loading PyTorch and CUDA.",
        ],
      },
      {
        heading: "Splitting the input preserves the token sequence",
        paragraphs: [
          "Other CPU jobs can reuse the streaming loader and deferred imports. To check that parallel chunks produce the same tokens and packing digests, we modelled the pipeline in the standalone Apache-2.0 `halo-ptx-verifier`.",
          "The verifier checks `463` theorems across `lean_certs/` and `deepep_lean/` in **Lean 4.34** without Mathlib. It found `0` `sorry` placeholders, `0` `native_decide` calls and `0` custom axioms. NativeTrust passed `7/7` checks and Z3 passed `21/21` at Gate B.",
        ],
      },
      {
        heading: "All 4 checks passed on every cold run",
        paragraphs: [
          "We compared unmodified Halo `1.3.0` at `db5cca3f2f52` with `00fffa52` on 16 pinned x86_64 vCPUs, `CPUs 0-15`. Each launch processed all 100,000 rows of the `sample-10BT` subset of `HuggingFaceFW/fineweb-edu`. We discarded 1 warm-up and interleaved 3 repeats per side.",
        ],
        bullets: [
          "**Parity:** `inputs`, `batch_digests`, `cold_launches` and `whole_launch` all passed. We found **0** differences in token IDs or batch digests. Later changes on `opt-mistral` preserved that match.",
          "**Page overlap:** At `a23ca0d6`, `HALO_PARQUET_PAGE_OVERLAP=0` keeps memory use predictable by default. Set `HALO_PARQUET_PAGE_OVERLAP=1` to overlap decoding and tokenisation within a fixed budget.",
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
        heading: "Reproduce the CPU runs",
        paragraphs: [
          "`python scripts/benchmarks/reference/compare.py measure mistral-small-4-data-processing-cpu16`",
        ],
        bullets: [
          "**Run time:** Allow about 2 minutes per launch with 16 pinned x86_64 CPUs and a populated Hugging Face cache. For tokenisation alone, run `python scripts/benchmarks/reference/compare.py measure mistral-small-4-tokenization-cpu16`.",
          "**Scope:** We left `run.hardware` empty and measured no GPU work. The x86_64 fast paths use AVX2 or AVX-512, with SSE2, NEON and scalar C alternatives.",
          "**Credits:** PyArrow (`https://github.com/apache/arrow`), Hugging Face Datasets and Tokenizers (`https://github.com/huggingface/tokenizers`), Modal for isolated 16-CPU container runs, and Lovable for the interactive Proof Explorer.",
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
        heading: "Inkling fine-tunes 4.064× faster and fits 32k on one GPU",
        paragraphs: [],
        bullets: [
          "**Model:** `thinkingmachines/Inkling-2-Mini`",
          "**Category:** `sft-step-time`",
          "**Reference row:** `inkling2-mini-sft-lora-1gpu`",
          "**Hardware:** `1× NVIDIA H200 SXM` (141 GB HBM)",
          "**Branch:** `opt-inkling`",
          "**Team lead:** `@parcadei`",
          "**Results:** Across 9 shared shapes, the geometric mean rose from `2,413.9 to 9,810.4 tok/s/GPU` (`+306.4%`). The biggest gain was **6.338×** at `1k × 1`. At `4k × 5`, peak memory fell from **136.6 to 106.8 GiB** (`-29.8 GiB`). The baseline ran out of memory at `32k × 1`. Our run used **106.1 GiB** and sustained **8,234.8 tok/s/GPU**.",
        ],
      },
      {
        heading: "Freezing the weights didn’t make the activations fit",
        paragraphs: [
          "We froze the base weights of `Inkling-2-Mini` and trained just `240` small parameter tensors using **low-rank adaptation (LoRA)**. Even so, five 4,096-token documents at `4k × 5` used **136.6 GiB** for 20,480 tokens per step. A single 32,768-token document needs a pairwise attention grid `64×` the size of one 4,096-token grid. At `32k × 1`, the baseline ran out of memory.",
          "Each processing unit on the H200 has a **228 KB** scratchpad beside its Tensor Cores, called **SRAM**. The GPU also has **141 GB** of high-bandwidth memory, or **HBM**. Even at `4.8 TB/s`, accessing HBM takes roughly 20× as long, so it matters which results leave the scratchpad.",
        ],
        bullets: [
          "**Attention kept writing temporary results to HBM.** Token pairs the same distance apart share a bias, so each diagonal in the `N × N` bias table is constant. The baseline wrote out that whole **Toeplitz** table, the smoothly capped scores and the reordered `dK/dV` gradients, then read them back.",
          "**Experts ran in small batches.** Each layer routes tokens to specialist networks in a **mixture of experts (MoE)**. Launching a matrix multiply per expert left processing units idle. Reading the gradient norm with `.item()` also made the CPU wait for the GPU on every step.",
          "**Saved results filled the remaining space.** The baseline kept every layer’s output for the backward pass. At `4k × 5`, that left less than 5 GiB of headroom.",
        ],
      },
      {
        heading: "Recomputing every layer gave back the speed gain",
        paragraphs: [
          "Dropping intermediate results between layers let `32k × 1` fit within 141 GB. But the backward pass then had to repeat the expensive attention calculations. That wiped out the time we’d saved on attention and expert launches.",
          "We also tried caching frozen expert weights in 8-bit floating point, or **FP8**, to halve the bytes read. Without a cap, the cache competed with long sequences for memory. Switching precision also risked changing the loss relative to our 16-bit baseline, **BF16**.",
        ],
      },
      {
        heading: "The measured runs stayed in BF16",
        paragraphs: [
          "We kept pure BF16 as the default for all 10 points. The changes span the model and kernels in `halo/models/` and `halo/kernels/`, the optimiser in `halo/optimizers/adamw_bf16.py` and the training loop in `halo/trainers/sft.py`.",
        ],
      },
      {
        heading: "Attention now keeps temporary scores on chip",
        paragraphs: [
          "Our Triton kernels calculate relative scores a tile at a time and apply the smooth cap inside the cross-entropy calculation. Keeping those values on chip saves gigabytes of traffic per step. The changes landed in `021cac80`, `8afa2ea4` and `5e0213c4`.",
          "At `021cac80`, we grouped BF16 reads and writes into `128-bit` transfers and calculated `softcap * log2e` outside the loop. We replaced FP32 division with hardware reciprocals and base-`e` exponentials with base-2 `exp2`. Short runs benefited most: `1k × 1` went from **1,084.6 to 6,873.9 tok/s/GPU**.",
        ],
      },
      {
        heading: "One launch handles the active experts",
        paragraphs: [
          "We batched the experts’ matrix multiplies into one launch with **SonicMoE grouped GEMM** at `5e0213c4` and `10b776e8`. Deferring gradient scaling in PyTorch at `a85a49fc` let the CPU queue more work without waiting for the norm. The fused BF16 AdamW optimiser also reuses its launch plan at `8bf06f51` and `eebc7cbb`.",
        ],
      },
      {
        heading: "Keeping attention results makes 32k affordable",
        paragraphs: [
          "To decide what to keep, we measured how many bytes each operation freed per millisecond it took to repeat. Our planner, **TapeSAC** in `halo/models/tape_sac.py`, saves expensive attention outputs but recomputes norms, gates and other cheap operations. With fused BF16 AdamW, that let `32k × 1` fit within 141 GB.",
        ],
      },
      {
        heading: "Other models reuse the planner with their own costs",
        paragraphs: [
          "The shared code covers TapeSAC, grouped expert multiplies, gradient scaling and fused BF16 AdamW. The tracks `opt-meta`, `opt-nemotron`, `opt-hf`, `opt-gpt-oss` and `opt-gemma` reuse these components with model-specific cost tables.",
          "The Apache-2.0 verifier checks that tile transfers map addresses one to one, that `TapedAutograd` restores saved values in reverse order and that plans fit in memory. Its **Lean 4.34** suite covers `463` theorems without Mathlib. NativeTrust passed `7/7` checks and Z3 passed `21/21` at Gate B.",
        ],
      },
      {
        heading: "All 9 shared shapes passed the BF16 checks",
        paragraphs: [
          "We compared `db5cca3f2f52` with `021cac80` on `1× NVIDIA H200 SXM` for `inkling2-mini-sft-lora-1gpu`. Each launch ran 25 steps with seed 42. We discarded 1 warm-up launch per side and interleaved 3 repeats across 10 points.",
        ],
        bullets: [
          "**Parity:** All 7 checks passed on every repeat: `finite_loss`, `batch_digests`, `order`, `data`, `step1_loss`, `loss_band` and `loss_mean`. Both versions produced non-zero gradients for **240/240** trainable tensors at every step.",
          "**Off by default:** Later changes at `bd070873` and `6fd9b63e` added a single-copy SM90 FP8 expert cache capped at `18 GiB` per device. Computing the Toeplitz contraction on chip and reordering the `dK/dV` grid also require explicit opt-in.",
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
        heading: "Reproduce the single-GPU run",
        paragraphs: [
          "`python scripts/benchmarks/reference/compare.py measure inkling2-mini-sft-lora-1gpu --point 4096x1`",
        ],
        bullets: [
          "**Run time:** Allow about 4 minutes per point on `1× NVIDIA H200 SXM` with a populated Hugging Face cache. The full 10-point `compare.py run` sweep took **183 minutes** for **87 launches** with 3 repeats.",
          "**Scope:** The official results cover pure BF16 on Hopper H200 (SM90). We didn’t measure SM100/Blackwell or the optional FP8 cache.",
          "**Credits:** PyTorch (`https://github.com/pytorch/pytorch`), Triton (`https://github.com/triton-lang/triton`), FlashAttention (`https://github.com/Dao-AILab/flash-attention`), SonicMoE grouped GEMM patterns, PEFT (`https://github.com/huggingface/peft`), Modal, and Lovable.",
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
        heading: "Nemotron runs 2.035× faster across 8 H200s",
        paragraphs: [],
        bullets: [
          "**Model:** `nvidia/NVIDIA-Nemotron-3.5-Lightning-30B-A3B-BF16`",
          "**Category:** `sft-step-time`",
          "**Reference row:** `nemotron-3.5-lightning-sft-ep8`",
          "**Companion row:** `nemotron-3.5-lightning-sft-lora-ep8`",
          "**Hardware:** `8× NVIDIA H200 SXM` (8-way Expert Parallelism, **EP8**)",
          "**Branch:** `opt-nemotron`",
          "**Team lead:** `@parcadei`",
          "**Live run:** At `4k × 1`, `4334b8a2` reached **12,971.2** against **6,374.6 tok/s/GPU**, or `103.8k cluster tok/s`. Mean loss differed by `0.06%`.",
          "**Earlier BF16 runs:** Before FP8, `compare.py measure` recorded **13,394.4 tok/s/GPU** at `4k × 1` (**2.093×**, **45.5 GiB**) and **13,671.5 tok/s/GPU** at `16k × 1` (**49.1 GiB**). The companion LoRA run reached **15,399.2 tok/s/GPU** (**2.265×**, **40.4 GiB**).",
        ],
      },
      {
        heading: "Mamba-2 ran out of registers",
        paragraphs: [
          "The 30-billion-parameter `NVIDIA-Nemotron-3.5-Lightning-30B-A3B` handles context in two ways. Some layers share keys and values across query heads, a technique called **grouped-query attention (GQA)**. Others carry a fixed-size summary from chunk to chunk with **Mamba-2**. That scan grows linearly with sequence length, whether the input contains 4,096 or 16,384 tokens.",
          "A third type of layer routes tokens to specialist networks in a **mixture of experts (MoE)**. We spread those experts across 8 GPUs using **EP8**. Tokens travel over NVLink at roughly `900 GB/s`, about `14×` the bandwidth of host PCIe.",
          "The baseline combined each chunk’s matrix multiplies and state updates in one Triton kernel. Together they needed more than the **255** 32-bit registers available per thread on Hopper (SM90). The compiler moved temporary values into much slower GPU memory, a **register spill**. At `4k × 1`, the baseline managed `6,374.6` to `6,398.5 tok/s/GPU`.",
        ],
      },
      {
        heading: "Python timings hid the spills",
        paragraphs: [
          "The scan finished without errors, but its speed tracked memory bandwidth rather than Tensor Core throughput. We only saw why when we checked register use and inspected the generated SASS and PTX instructions.",
          "We also lost throughput when we combined guarded SM90 FP8 expert calculations with a new checkpoint plan at `4334b8a2`. At `4k × 1`, the live run was about 3% slower than the earlier BF16 run. It used **44.63 GiB** at peak and checked numerical tolerances automatically.",
        ],
      },
      {
        heading: "The 8 GPUs also waited between launches",
        paragraphs: [
          "Python launched each chunk separately, and small exchanges and gradient checks kept stopping all 8 GPUs. We changed the training loop in `halo/trainers/`, the model and kernels in `halo/models/` and `halo/kernels/`, and the optimiser in `halo/optimizers/adamw_bf16.py`.",
        ],
      },
      {
        heading: "Splitting the scan eliminated register spills",
        paragraphs: [
          "We moved the large matrix multiplies to Hopper’s warp-group instructions through **cuBLAS-WGMMA**. That left just the state update in Triton, small enough to fit within 255 registers without spilling. The split spans `f93a020b`, `19dcecbf` and `d2dd339e`.",
          "At `d2dd339e`, we also vectorised state transfers and recorded the block’s operations for the GPU to replay as a **CUDA Graph**. Because each scan uses fixed chunk dimensions, the GPU can reuse that recording without waiting for Python between chunks.",
        ],
      },
      {
        heading: "Fewer exchanges keep the experts busy",
        paragraphs: [
          "At `414092aa` and `f93a020b`, we combined small gradient exchanges into larger asynchronous AllReduce operations and deferred the norm checks. We grouped expert multiplies with **SonicMoE and QuACK** and pipelined batches of BF16 AdamW updates. At `fd477d9e` and `4334b8a2`, expert projections use SM90 FP8 only when the tensor shapes and value ranges meet the numerical limits.",
        ],
      },
      {
        heading: "TapeSAC weighs each layer’s recomputation cost separately",
        paragraphs: [
          "Repeating a scan can be cheap, whereas repeating full attention can cost most of a step. At `4334b8a2`, **TapeSAC** scores scans, attention and expert layers separately by the memory each frees per millisecond of recomputation. It then uses dynamic programming to choose what to save within the budget.",
          "Some GPUs receive more tokens than others. Later fixes at `996ae5ce`, `2bffd0c2` and `bf162ef2` keep replicated gradient batches and TapeSAC calibration in sync when those counts differ.",
        ],
      },
      {
        heading: "A large row offset could overflow before the load",
        paragraphs: [
          "At line 263 of `halo/kernels/nemotron_gated_norm.py`, multiplying a row index by its stride could overflow an `int32`. The Z3 solver found a concrete example: `rows=2147483648, row=1305762399, stride=1073741825`. We fixed the calculation before running large batches.",
          "We reused the shared expert kernels, AdamW launch planner and TapeSAC. The standalone Apache-2.0 verifier checks EP8 budgets and FP8 eligibility alongside `59` theorems in `deepep_lean/` about whether DeepEP ranks agree and publish data before peers read it. The full **Lean 4.34** suite has `463` theorems without Mathlib. NativeTrust passed `7/7` checks and Z3 passed `21/21` at Gate B.",
        ],
      },
      {
        heading: "The earlier BF16 run was faster at 4k",
        paragraphs: [
          "We compared individual points against `db5cca3f2f52` on `8× NVIDIA H200 SXM` with EP8, 25 steps and seed 42. The competition FAQ permits these live `compare.py measure` runs in place of a full 12-point `compare.py run` sweep with 3 repeats.",
        ],
        bullets: [
          "**Loss:** With guarded FP8 enabled by default at `4334b8a2`, mean loss differed by `0.06%` over 25 steps. The earlier BF16 run at `4k × 1` matched `last_loss` to 4 decimal places: `0.9202 vs 0.9202`. The live measurement predates the fixes for uneven token counts.",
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
        heading: "Reproduce the EP8 measurements",
        paragraphs: [
          "`python scripts/benchmarks/reference/compare.py measure nemotron-3.5-lightning-sft-ep8 --point 4096x1`",
        ],
        bullets: [
          "**Run time:** Allow about 4 minutes per launch on `8× NVIDIA H200 SXM` with EP8 and a populated Hugging Face cache.",
          "**Scope:** Given the cost of 8× H200 runs, we measured `4096x1` and `16384x1` individually. We also ran LoRA at `4096x1`.",
          "**Credits:** PyTorch (`https://github.com/pytorch/pytorch`), Triton (`https://github.com/triton-lang/triton`), DeepEP (`https://github.com/deepseek-ai/DeepEP`), QuACK / SonicMoE grouped GEMM patterns, Mamba-2 SSD (`https://github.com/state-spaces/mamba`), Modal, and Lovable.",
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
        heading: "Muse-Glimmer-30B runs 1.783× faster and fits 32k in BF16",
        paragraphs: [],
        bullets: [
          "**Model:** `meta-models/Muse-Glimmer-30B`",
          "**Category:** `sft-step-time`",
          "**Reference row:** `muse-glimmer-30b-sft-lora-1gpu`",
          "**Hardware:** `1× NVIDIA H200 SXM` (141 GB HBM)",
          "**Branch:** `opt-meta`",
          "**Team lead:** `@parcadei`",
          "**Results:** Across 9 shared points, geometric mean throughput rose from `2,309.9 to 4,119.2 tok/s/GPU` (`+78.33%`). The peak gain was **2.218×** at `1k × 1`. Peak memory at `4k × 5` fell from **125.3 to 102.3 GiB** (`-23.0 GiB`). At `32k × 1`, only the optimised run finished, reaching **3,340.4 tok/s/GPU** at **101.8 GiB**.",
        ],
      },
      {
        heading: "Frozen weights still take up 55.5 GiB",
        paragraphs: [
          "Before we process a single token, the 30 billion weights of `Muse-Glimmer-30B` take up **55.5 GiB** in 16-bit BF16. That’s nearly 40% of a 141 GB H200. It leaves roughly 85 GiB for adapters, optimiser state, CUDA workspaces and the values each layer saves for later.",
          "The baseline peaked at **125.3 GiB** for five 4,096-token sequences. A single 32,768-token sequence needs an attention grid `64×` the size of a `4k` grid. At `32k × 1`, the baseline ran out of memory.",
          "We trained only the `728` tensors in the small adapters using **LoRA**. But to pass gradients back to earlier layers, the backward pass still has to multiply through the frozen weights to calculate `dX`.",
        ],
        bullets: [
          "**A second copy won’t fit.** Hopper can double Tensor Core throughput (2×) with 8-bit weights, or **FP8**. Keeping about 27.8 GiB of FP8 weights alongside the 55.5 GiB BF16 originals takes roughly 83.3 GiB. Our Lean 4.34 model shows that leaves too little room for `32k × 1`.",
          "**Temporary results displaced reusable weights.** Separate kernels for normalisation, gating and LoRA projections wrote temporary tensors to main memory and pushed weights out of the L2 cache. The loss calculation also scored the entire vocabulary for prompt positions marked `-100`, even though those scores contributed no gradient.",
        ],
      },
      {
        heading: "Changing shapes cost about 13 seconds in graph rebuilds",
        paragraphs: [
          "We tried recording whole blocks as CUDA Graphs so Python wouldn’t have to launch every operation. When the input shape changed, our prototype tore down and rebuilt the recording. Across the sweep, those rebuilds left the GPU waiting for about **13 seconds**.",
          "At `30e54fd6`, we relaxed the limits on static shapes where we could safely reuse the recording. For work that varied across the 10 shapes, we concentrated on cutting memory traffic and overlapping launches instead.",
        ],
      },
      {
        heading: "The official result predates the FP8 changes",
        paragraphs: [
          "The official `result.json` at `30e54fd6` records a **100% BF16** run. We added Hopper-specific changes later at `bd3a81ee` and `b70a504b`. The training loop in `halo/trainers/sft.py` ties together the model in `halo/models/` and the operations in `halo/kernels/`.",
        ],
      },
      {
        heading: "Ignored tokens never reach the vocabulary projection",
        paragraphs: [
          "At `30e54fd6`, we first listed the positions with valid targets in `valid_idx`. The loss kernel in `halo/kernels/softcap_cross_entropy.py` now skips `-100` positions before calculating vocabulary scores. That saves space for long prompts and keeps the BF16 result bit-exact.",
          "We also combined the operations within normalisation, gated linear units and LoRA projections into single vectorised passes. Those kernels live in `halo/kernels/muse_ops.py`, `halo/kernels/fused_glu.py` and `halo/kernels/fused_lora.py`.",
        ],
      },
      {
        heading: "Local attention costs less to repeat",
        paragraphs: [
          "Some layers compare each token with a sliding window of neighbours, while others compare it with the entire sequence. Repeating the local calculation frees more memory per millisecond, so **TapeSAC** discards those results first. With fused BF16 AdamW, the `30e54fd6` run fit `32k × 1` into **101.8 GiB**. The later `b70a504b` changes also use this sliding-window priority.",
        ],
      },
      {
        heading: "FP8 pays off only from 8,192 tokens",
        paragraphs: [
          "At `bd3a81ee`, we marked temporary scores and quantisation buffers as the first things to evict from L2. That leaves room for normalisation weights we’ll need again. Hopper can also start loading the next kernel before the current one finishes, using **Programmatic Dependent Launch (PDL)**.",
          "At `b70a504b`, `halo/kernels/lowp/sm90_fp8_lora.py` stores one quantised copy of the frozen weights without a 55.5 GiB BF16 duplicate. It uses FP8 for batches of **≥ 8,192 tokens**. At `< 8,192` tokens, quantisation costs more than it saves, so shorter batches stay in BF16.",
        ],
      },
      {
        heading: "The memory check covers weights and saved activations",
        paragraphs: [
          "The tracks `opt-hf`, `opt-inkling`, `opt-nemotron`, `opt-gpt-oss` and `opt-gemma` share code for cache hints, FP8 eligibility, TapeSAC and fused BF16 AdamW. The planner lives in `halo/models/tape_sac.py` and the optimiser in `halo/optimizers/adamw_bf16.py`.",
          "The standalone Apache-2.0 verifier checks the single-copy memory budget alongside the checkpoint plan. Its **Lean 4.34** suite covers `463` theorems without Mathlib. NativeTrust passed `7/7` checks and Z3 passed `21/21` at Gate B.",
        ],
      },
      {
        heading: "The 9-point mean excludes the 32k run",
        paragraphs: [
          "We ran `compare.py run` for `muse-glimmer-30b-sft-lora-1gpu` on `1× NVIDIA H200 SXM`, comparing `db5cca3f2f52` with `30e54fd6`. Each launch used seed 42 and ran 25 steps. We discarded 1 warm-up per side and interleaved 3 repeats. Because the baseline ran out of memory at `32k × 1`, we report that point separately.",
        ],
        bullets: [
          "**Parity:** All 7 checks passed at every shared point: `finite_loss`, `batch_digests`, `order`, `data`, `step1_loss`, `loss_band` and `loss_mean`. Both versions produced gradients for **728/728** trainable tensors at every step.",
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
        heading: "Reproduce the BF16 run",
        paragraphs: [
          "`python scripts/benchmarks/reference/compare.py measure muse-glimmer-30b-sft-lora-1gpu --point 4096x1`",
        ],
        bullets: [
          "**Run time:** Allow about 4 minutes per point on `1× NVIDIA H200 SXM` with a populated Hugging Face cache.",
          "**Scope:** We measured dense `Muse-Glimmer-30B` LoRA fine-tuning on Hopper H200 (SM90). Single-copy FP8 and PDL target Hopper and later GPUs. Earlier hardware falls back to BF16.",
          "**Credits:** PyTorch (`https://github.com/pytorch/pytorch`), Triton (`https://github.com/triton-lang/triton`), FlashAttention (`https://github.com/Dao-AILab/flash-attention`), PEFT (`https://github.com/huggingface/peft`), Modal, and Lovable.",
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
        heading: "Qwen3-4B runs 1.158× faster and fits 32k without checkpointing",
        paragraphs: [],
        bullets: [
          "**Model:** `Qwen/Qwen3-4B-Instruct-2507`",
          "**Category:** `sft-step-time`",
          "**Reference row:** `qwen3-4b-sft-1gpu`",
          "**Hardware:** `1× NVIDIA H200 SXM` (`141 GiB` HBM3e)",
          "**Branch:** `opt-hf`",
          "**Team lead:** `@parcadei`",
        ],
      },
      {
        heading: "Short batches waited for launches, long ones ran out of memory",
        paragraphs: [
          "We trained all 4 billion weights of Qwen3-4B rather than fitting adapters to a frozen 30B model. In 16-bit `BF16`, those weights occupy about `8 GiB`, under `6%` of the H200’s `141 GiB` of high-bandwidth memory (HBM). Across the 10 shapes, the limiting factor was batch size.",
          "At `1k × 1`, the GPU spent much of its time waiting for Python to launch kernels and small optimiser updates. Those `1,024` tokens went through at just **`7,815.6 tok/s/GPU`**. Larger batches of twelve 2,048-token documents (`2k × 12`), six 10-page reports (`4k × 6`) or three long articles (`8k × 3`) pushed memory to **`134.2 GiB`**, leaving `6.8 GiB` free.",
          "At `32k × 1`, a single `32,768`-token document spans roughly 80 pages. For each position, the model scores `151,936` possible next tokens. Holding the whole `32,768 × 151,936` table meant keeping nearly `5 billion` scores, or **logits**, alongside the saved activations. Together they exceeded `141 GiB`.",
          "The reference file `qwen3-4b-sft-1gpu.yaml` sets `gradient_checkpointing: false`. That rules out discarding activations and repeating the work later, so TapeSAC stayed off with `0%` rework. We had to find space in the temporary buffers instead.",
        ],
      },
      {
        heading: "Switching every layer to FP8 slowed short runs",
        paragraphs: [
          "On Hopper (`SM90+`), 8-bit `FP8` can double raw matrix throughput and halve operand traffic compared with `BF16`. But each conversion needs a scale for every row and somewhere to store the result. At `1k × 1`, calculating those scales and allocating buffers on every call made FP8 slower than BF16.",
          "The profile also showed why the next layer kept fetching weights from main memory. The loss and normalisation kernels streamed rows through the `50 MiB` L2 cache just once, displacing weights we needed again almost immediately.",
        ],
      },
      {
        heading: "Scoring only the targets caps temporary logits at 512 MiB",
        paragraphs: [
          "The training prompt carries the label `-100`, so none of its positions contributes to the loss. At `71da8ed8`, `halo/kernels/compacted_ce.py` removes those positions before the vocabulary projection, `lm_head`. We then score at most `1,728` BF16 rows at a time for `V = 151,936`.",
        ],
        bullets: [
          "**Reuse the scores.** One Triton launch per chunk normalises scores as they arrive using online log-sum-exp, then writes gradients over the logits. It guards fully masked tiles against `-inf - (-inf) = NaN` and marks single-use rows `evict_first` so L2 can retain the weights.",
          "**Use FP8 where it pays.** At `≥ 4,096` tokens across the batch, roughly 10 pages, we switch the inner feed-forward layers to rowwise FP8. The first three and last three layers stay in BF16, as do `1k × 1` and `2k × 1`. Inside the eligible SwiGLU layers, FP8 covers training, evaluation and both input and weight gradients, `dX` and `dW`.",
          "**Reuse the conversion buffers.** In `halo/kernels/lowp/sm90_fp8.py`, each CUDA stream reuses two `_Fp8ScratchSlot` buffers aligned to 256 rows. The changes span `59f6afa9`, `a5317bc3` and `f10bb37d`. At `2k × 12`, those `24,576` tokens went from `21,100.6` to **`24,266.3 tok/s/GPU`** (`1.150×`), while peak memory fell from `134.2` to **`101.3 GiB`**.",
          "**Prepare attention in one pass.** In `halo/kernels/fused_qkv_qk_rope.py`, we split queries, keys and values, normalise the queries and keys and rotate them for position. FlashAttention receives the layout it needs straight away. In `halo/kernels/fused_add_rmsnorm.py`, we also combine residual addition with normalisation and apply `evict_first`.",
          "**Check the layout before replay.** In `halo/models/causal_batch.py`, `CausalTargetSeal` uses `HALO_CAUSAL_BATCH_METADATA` to validate masks and targets on the CPU. For eligible batches, `BackboneGraphRunner` in `halo/models/families/qwen3_5.py` records `embed -> layers -> final_norm` as two CUDA Graphs, one forward and one backward.",
          "**Group the updates.** In `halo/optimizers/adamw_bf16.py`, `AdamWBF16` updates several tensors per launch. Short runs gained most: `1k × 1` rose from `7,815.6` to **`12,563.1 tok/s/GPU`** (**`1.607×`**).",
        ],
      },
      {
        heading: "The same cache rules work across models",
        paragraphs: [
          "We share cache hints, masked-row checks and optimiser launch plans with `opt-inkling`, `opt-meta`, `opt-nemotron`, `opt-gpt-oss` and `opt-gemma`. The shared kernels include `halo/kernels/pdl.py`. Before training, we check FP8 thresholds and buffer reuse with Lean 4.34 and Z3 in `parcadei/halo-ptx-verifier`.",
        ],
      },
      {
        heading: "All 9 shared shapes ran faster",
        paragraphs: [
          "Across the `9` shared points, geometric mean throughput rose from `16,045.1` to **`18,577.4 tok/s/GPU`** (`+15.78%`). The gain exceeded measurement noise at **`9/9`** points. Only the optimised run finished `32k × 1`, using **`127.4 GiB`** without checkpointing.",
          "We compared `db5cca3f2f52` with `59f6afa9` on `1× NVIDIA H200 SXM` for `qwen3-4b-sft-1gpu`. We ran `100` steps with seed `42`, discarded `1` warm-up launch and interleaved `3` repeats per side.",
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
        heading: "Mean loss rose slightly but stayed within tolerance",
        paragraphs: [],
        bullets: [
          "**Precision:** FP8 raised mean loss slightly at each point. Every repeat still passed **`7/7`** checks: `finite_loss`, `batch_digests`, `order`, `data`, `step1_loss`, `loss_band` and `loss_mean`. Set `HALO_SM90_ROWWISE_FP8=0` for pure BF16.",
          "**Coverage:** Both optimisers updated `398/398` trainable parameters with gradients. That count doesn’t compare the values of the updates.",
          "**Comparison:** The `1.158×` mean excludes `32k × 1` because there’s no baseline timing.",
        ],
      },
      {
        heading: "Reproduce the Qwen3 run",
        paragraphs: [
          "`python scripts/benchmarks/reference/compare.py measure qwen3-4b-sft-1gpu --point 4096x1`",
          "Allow about 3 minutes per point on **`1× NVIDIA H200 SXM`** with a populated Hugging Face cache. We didn’t time cold-cache `run.minutes` including downloads and data preparation. Rowwise FP8 needs Hopper or later (`SM90+`). Earlier GPUs use BF16.",
          "We used PyTorch, Triton, FlashAttention and Liger-Kernel. The formal check for NaNs in online softmax draws on TensorLean (`arXiv:2612.05654`).",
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
        heading: "GPT-OSS-20B runs 1.142× faster and recovers 3/3 workloads",
        paragraphs: [],
        bullets: [
          "**Model:** `openai/gpt-oss-20b`",
          "**Category:** `sft-step-time`",
          "**Reference row:** `gpt-oss-20b-sft-ep2`",
          "**Hardware:** `2× NVIDIA H200 SXM` (`EP2`, `141 GiB` HBM3e per GPU)",
          "**Branch:** `opt-gpt-oss`",
          "**Team lead:** `@parcadei`",
        ],
      },
      {
        heading: "Two projections read the same tokens twice",
        paragraphs: [
          "We split the 20-billion-parameter model across two H200s linked by NVLink. Each GPU holds half of each layer’s specialist networks, or experts. In this two-way split, called **EP2**, the baseline unpacked the weights and biases for two operations that take the same input: filtering (`gate_proj`) and expanding (`up_proj`).",
          "Across `24` mixture-of-experts layers, that meant reading the same routed tokens twice from GPU memory. Each layer needed three grouped matrix multiplies instead of two. The optimiser handled **`435`** tensors rather than `387`, adding `48` updates per step.",
          "Only `6` of `9` workloads reliably fit in `141 GiB`. The baseline ran out of memory on both a 16,000-token report at `16k × 1` and a 32,000-token document at `32k × 1`. Even twelve 1,000-token articles at `1k × 12` finished just `1/3` times, peaking at `119.6 GiB` on the successful run.",
        ],
      },
      {
        heading: "Reading one number cost 91.5 ms per step",
        paragraphs: [
          "A diagnostic in the training loop copied a single value back to the CPU. Before the CPU could read it, both H200s had to finish all their queued work. Removing that check closed a **`91.5 ms`** gap in every step.",
          "We also tried lower precision for expert calculations and the final gated activation. On short sequences, both changed the values passed between experts enough to put `loss_mean` at risk across `24` layers. We kept BF16 as the default.",
        ],
      },
      {
        heading: "Keeping expert weights packed removes 48 updates",
        paragraphs: [
          "The checkpoint already pairs filter and expansion weights in the order `[g0, u0, g1, u1, ...]`. In `halo/distributed/expert_parallel/families/gpt_oss.py`, `EPGptOssMoELayer` keeps `gate_up_proj` and `gate_up_proj_bias` in that order from loading through training to saving.",
        ],
        bullets: [
          "**Packed experts:** Across `24` layers we merged `48` tensors (`24 × 2`), taking the optimiser from `435 to 387`. The two projections now read their input once. Tests at `9cdd8aa2` confirmed exact backward gradients and optimiser hooks for every packed weight and bias, with **`0` frozen parameters**.",
          "**Position and rounding:** To encode position, `halo/kernels/gptoss_rope.py` rotates queries and keys in half-width pairs. At `9c825316`, one 128-bit vectorised Triton kernel handles each shared key/value head and its query heads together, using `evict_first`. At `2k × 1`, a 2,048-token sequence went from `8,590.0` to **`10,350.3 tok/s/GPU`** (`1.205×`).",
          "**Round before adding.** PyTorch rounds both products first: `(x1*c).to(bf16) ± (x2*s).to(bf16)`. Keeping those intermediate BF16 roundings made our position kernel match `GptOssAttention` to **15 decimal places**.",
          "**Bound the loss buffer.** Scoring `12,288` to `32,768` tokens against `201,088` vocabulary entries at once needs gigabytes. In `halo/kernels/gptoss_linear_ce.py`, we cap temporary logits at **`1,600 MiB`**. Each `4,096`-row BF16 chunk takes `1.53 GiB`, and we normalise scores as they arrive and scale gradients in place.",
          "**Avoid duplicate buffers.** In `halo/kernels/gptoss_sonic_moe.py`, `GluCombine.gptoss` accumulates the clamped SwiGLU activation in FP32. The kernels in `halo/kernels/gated_residual.py` and `halo/kernels/fused_add_rmsnorm.py` repeat cheap operations instead of storing extra copies. We also tuned Triton cache hints at `834c9ab1`.",
          "**Batch the work.** SonicMoE groups expert multiplies, DeepEP aligns transfers over NVLink and `halo/optimizers/adamw_bf16.py` groups optimiser updates. Together the changes saved **`17.1` to `28.9 GiB`**. The measured differences were `-17.15 GiB` at `4k × 2`, `-17.17 GiB` at `8k × 1`, `-22.16 GiB` at `2k × 5` and `-28.95 GiB` at `1k × 12`.",
        ],
      },
      {
        heading: "Gemma needed the same rounding rule",
        paragraphs: [
          "The intermediate BF16 rounding in `gptoss_rope.py` guided the explicit SM90 assembly fix in `opt-gemma`. We also shared the `AdamWBF16` planner, L2 hints and SonicMoE and DeepEP changes across `opt-inkling`, `opt-nemotron`, `opt-hf` and `opt-gemma`.",
        ],
      },
      {
        heading: "All 6 shared workloads passed all 7 checks",
        paragraphs: [
          "Across `6` shared workloads, geometric mean throughput rose from `10,952.2` to **`12,511.4 tok/s/GPU`** (`+14.2%`). Gains exceeded noise at `6/6` points and all passed `7/7` checks: `finite_loss`, `batch_digests`, `order`, `data`, `step1_loss`, `loss_band` and `loss_mean`. We also recovered `3/3` workloads: `1k × 12`, `16k × 1` and `32k × 1`.",
          "We ran `compare.py run gpt-oss-20b-sft-ep2` on `2× NVIDIA H200 SXM`, comparing `db5cca3f2f52` with `9c825316`. Both used EP2, `gradient_checkpointing: false`, `25` steps and seed `42`. We discarded `1` warm-up launch and interleaved `3` repeats.",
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
        heading: "Two baseline crashes explain the failed verdict",
        paragraphs: [],
        bullets: [
          "**Settings:** We ran pure BF16 with `0` environment flags. SM90 FP8 experts at `57dc5a4b` and the QuACK SwiGLU epilogue at `148af8e8` remain off unless explicitly enabled.",
          "**Verdict:** `compare.py` wrote `verdict.pass: false` to `competition/result.json` solely because the baseline ran out of memory on `2/3` repeats at `1k × 12`. Our branch completed `3/3` at **`17,928.6 tok/s/GPU`**. None of the shared points failed a parity check.",
        ],
      },
      {
        heading: "Reproduce the EP2 run",
        paragraphs: [
          "`python scripts/benchmarks/reference/compare.py measure gpt-oss-20b-sft-ep2 --point 4096x1`",
          "Allow about 4 minutes per point on **`2× NVIDIA H200 SXM`** with a populated Hugging Face cache. We didn’t time a cold cache. The run uses PyTorch, Triton, FlashAttention, DeepEP and SonicMoE grouped matrix multiplies.",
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
        heading: "Gemma 4 runs 1.072× faster with 0.0 ULP drift in two kernels",
        paragraphs: [],
        bullets: [
          "**Model:** `google/gemma-4-26B-A4B-it`",
          "**Category:** `sft-step-time`",
          "**Reference row:** `gemma4-26b-a4b-sft-ep2`",
          "**Hardware:** `2× NVIDIA H200 SXM` (`EP2`, `141 GiB` HBM3e per GPU)",
          "**Branch:** `opt-gemma`",
          "**Team lead:** `@parcadei`",
        ],
      },
      {
        heading: "Gemma’s dense branch waited for the experts",
        paragraphs: [
          "Gemma 4 has 26 billion parameters, but each token uses about 4B. In each of `30` decoder layers, every token goes through the same dense network, `Gemma4TextMLP`. A router also picks the **top 8** of **128 experts** for that token. With two-way expert parallelism (`EP2`), each H200 holds `64` experts.",
          "Sending tokens to those experts and bringing the results back takes two transfers across NVLink. The library that handles them, **DeepEP**, calls these operations `dispatch` and `combine`. The dense branch could run independently, but the baseline made it wait for the transfers.",
          "Attention alternates between a local window of `1,024` tokens with `head_dim = 256` and a global view with `head_dim = 512`. Those double-width heads put pressure on Hopper’s `228 KB` of on-chip scratch space, or SRAM. At `8k × 1`, `16k × 1` and `32k × 1`, the baseline also exhausted the GPU’s `141 GiB` of main memory.",
        ],
      },
      {
        heading: "Moving activations to the CPU cost 41% of throughput",
        paragraphs: [
          "We tried storing activations in host memory to make room for longer sequences. At `64 GB/s`, the PCIe link had `75×` less bandwidth than the H200’s `4.8 TB/s` memory. Throughput fell sharply (`-41%`). We kept the work on the GPUs and changed how `halo/models/families/gemma4.py` schedules it.",
        ],
        bullets: [
          "**Work during transfers.** While DeepEP sends tokens out, the dense branch runs `gate_proj` and `up_proj`. As results return, it applies the gated activation `GeGLU` and runs `down_proj`. This full-token schedule, **Phase-Split**, also overlaps dense gradients and expert weight gradients (`dW`) on the backward pass using just `default_stream` and `comm_stream`.",
          "**Group the experts.** In `halo/kernels/gemma4_sonic_moe.py`, SonicMoE batches expert matrix multiplies while preserving FP32 GeGLU intermediates. We also combined the query, key and value projections. The biggest gain was **`1.105×`** at `2k × 2`, a pair of 2,048-token documents.",
          "**Reuse the window.** For unpadded inputs where `q_length <= sliding_window`, `halo/models/attention/sdpa_flex_sliding.py` reuses a triangular mask that hides future tokens. We also process the smoothly capped cross-entropy loss in chunks, preserving BF16 results at `a64ad08e` and `98e6d6d1`.",
          "**Choose what to repeat.** At `195c36bd` and `9ee5ee52`, TapeSAC searches for the cheapest plan within a `0.82` expert-parallel memory cap. It can keep everything (`TIER_0`), repeat the dense branch (`TIER_1`) or repeat the whole layer (`TIER_F`). A fourth option, `TIER_2`, repeats only the routed experts and keeps the costly `512`-wide attention and dense results.",
          "**Memory saved:** Peak use fell by `14.1` to `16.5 GiB`. Five 1,000-token documents at `1k × 5` went from `126.0 to 109.4 GiB` (`-16.5 GiB`). At `2k × 2`, peak use fell from `118.1 to 103.1 GiB` (`-15.0 GiB`), and a 4,000-token report at `4k × 1` went from `122.0 to 107.8 GiB` (`-14.1 GiB`).",
          "**Long sequences:** All `3/3` workloads that previously ran out of memory finished. Peak use was `106.8 GiB` at `8k × 1`, `109.7 GiB` at `16k × 1` and `116.5 GiB` at `32k × 1`.",
        ],
      },
      {
        heading: "One rounding step changed which expert won",
        paragraphs: [
          "Once we could run `32k`, we tried combining the operations that prepare attention. The results differed by just one step between neighbouring 16-bit BF16 values, or **1 unit in the last place (ULP)**. Between `1.0` and `2.0`, there are 128 such steps, each `1/128 = 0.0078125` wide. That spacing doubles at each successive power of two.",
          "Gemma’s router scores cluster between `0.02` and `0.06`. A shift of `1 ULP` can swap the 8th and 9th experts, changing which weights process a token. Over `30` layers, those changes took the Step 2 loss outside the permitted range, `loss_band`.",
          "We traced the drift to two changes in arithmetic order. One changed when we rounded a product, the other changed which values we added first.",
        ],
        bullets: [
          "**One rounding instead of two.** For `a * b + c` in `gemma4_rope_only`, PyTorch rounds the product and then the sum. The NVPTX compiler combined both operations into `fma.rn.bf16`, replacing `2` roundings with `1`. Z3 proved that the two results can differ by `1 ULP`.",
          "**A different sum.** In `Gemma4RMSNorm`, Triton added FP32 values in a different order from PyTorch’s `aten::mean`. That changed the normalised result by `1 ULP`, enough to alter the top-8 selection.",
        ],
      },
      {
        heading: "Separate instructions restored the reference rounding",
        paragraphs: [],
        bullets: [
          "**Position:** At `45b42495` in `halo/kernels/gemma4_ops.py`, we used `tl.inline_asm_elementwise` to specify two SM90 instructions directly in PTX. In `gemma4_rope_only`, `mul.rn.bf16` now precedes `add.rn.bf16`, so NVPTX can’t fuse them into `fma.rn.bf16`.",
          "**Normalisation:** We kept PyTorch’s `aten::mean` for every `Gemma4RMSNorm`. By default we combine only operations that don’t sum across elements, such as the residual scaling in `gemma4_res_add_scale` at `5290e3b4`.",
        ],
      },
      {
        heading: "Step 2 passed without a waiver",
        paragraphs: [
          "With the original rounding order back in place, the router kept the same experts on Step 2. Gemma passed **`7/7`** Halo checks with `0` environment flags and `0` waivers, returning **`RC=0`**.",
        ],
      },
      {
        heading: "The verifier checks when routing stays unchanged",
        paragraphs: [
          "We share TapeSAC in `halo/models/tape_sac.py`, SonicMoE and the `AdamWBF16` launch planner with `opt-inkling`, `opt-nemotron`, `opt-meta`, `opt-hf` and `opt-gpt-oss`. In `parcadei/halo-ptx-verifier`, we check rounding, tile transfer bounds and checkpoint budgets. The routing check asks whether inputs that share a routing decision still agree after a transformation: `F(ker q) ⊆ ker q`.",
        ],
      },
      {
        heading: "All 5 shared points improved beyond measurement noise",
        paragraphs: [
          "Geometric mean throughput rose from `5,967.5` to **`6,399.2 tok/s/GPU`** (`1.072×`, `+7.23%`). All `5/5` shared points passed the checks, and the count of updated parameters matched the baseline at `627/627`. The other `3/3` points had no baseline timing.",
          "We ran `compare.py run gemma4-26b-a4b-sft-ep2` on `2× NVIDIA H200 SXM` in pure BF16 with EP2, comparing `db5cca3f2f52` with `45b42495ae17`. Each launch used `25` steps and seed `42`. We discarded `1` warm-up launch and interleaved `3` repeats.",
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
        heading: "Exact kernel results didn’t mean an exact training step",
        paragraphs: [],
        bullets: [
          "**Kernel checks:** Independent BF16 forward and backward tests found **`0.0 ULP`** difference (`0.0` maximum) for `gemma4_rope_only` at `head_dim ∈ {256, 512}` and for `gemma4_res_add_scale`. At `4096 × 1`, Step 1 loss still differed by `1 FP32 ULP`. Step 2 passed `loss_band`, but `compare.py` doesn’t print the raw Step 2 values.",
          "**Optional paths:** `HALO_GEMMA4_FUSED_MERGE_BF16` enables fused Triton RMSNorm. The token-halved Split-Sandwich schedule is also optional. Neither ran by default.",
        ],
      },
      {
        heading: "Reproduce the Gemma run",
        paragraphs: [
          "`python scripts/benchmarks/reference/compare.py measure gemma4-26b-a4b-sft-ep2 --point 4096x1`",
          "Allow about 4 minutes per point on **`2× NVIDIA H200 SXM`** with a populated Hugging Face cache. The full 8-point `compare.py run` sweep took **`79.4` minutes** with 3 repeats.",
          "The training code uses PyTorch, Triton, FlashAttention, DeepEP and grouped matrix multiplies based on QuACK and SonicMoE. The checks use Lean 4.34, Z3 and TensorLean (`arXiv:2612.05654`).",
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
        heading: "Lean 4.34 and Z3 check GPU kernels on a CPU",
        paragraphs: [],
        bullets: [
          "**Repository:** `parcadei/halo-ptx-verifier`",
          "**Licence:** `Apache-2.0`",
          "**Scope:** We audited `463` Lean `4.34.0` declarations with `0` external Lean dependencies and `0` Mathlib imports. The Z3 solver checks PTX, Triton and cost estimates. NativeTrust passed `7/7` checks and all `289` standalone pytest checks passed.",
          "**Team lead:** `@parcadei`",
        ],
      },
      {
        heading: "A few passing shapes can hide an overflow",
        paragraphs: [
          "A kernel can pass `1k × 1`, `2k × 1` and `4k × 1` on an H200 and still read the wrong address on a larger input. Multiply a row number by its stride and the result can overflow a 32-bit integer (`int32`) past `2 GiB`. Another kernel might overwrite a buffer that a different stream still needs.",
          "We wanted to catch those errors on a laptop before renting a GPU. Keeping the checks separate also meant none of the 7 Halo submission branches needed extra dependencies.",
        ],
      },
      {
        heading: "A clean build can still hide an unfinished proof",
        paragraphs: [
          "Lean can compile a proof with an unfinished `sorry`, a custom `axiom` or a result that relies on compiled code through `native_decide` or `bv_decide`. Even a complete proof tells you little if no input can satisfy its assumptions.",
          "We needed to check what each proof relied on as well as whether it compiled. We also wanted to avoid downloading gigabytes of dependencies just to start checking, so the standalone suites use Lean without Mathlib.",
        ],
      },
      {
        heading: "Lean checks the rules and Z3 looks for counterexamples",
        paragraphs: [
          "We put both checks in a standalone Apache-2.0 repository, `parcadei/halo-ptx-verifier`, with `215` tracked files. Lean checks the model for every input that meets its assumptions. Z3 looks for specific inputs that break the rules in the code we actually compile.",
        ],
        bullets: [
          "**Lean suites:** The `17` modules in `lean_certs/` contain `404` declarations. Another `2` modules in `deepep_lean/` add `59`. Lean `4.34.0` checks all `463` without external packages.",
          "**Data movement:** The proofs check that packing and unpacking BF16 values preserves them and that grouped matrix tiles stay within the Tensor Memory Accelerator (TMA) bounds. They also check one-to-one address rearrangements that avoid memory bank conflicts (XOR swizzles) and the barriers between writers and readers (`PTX mbarrier`).",
          "**Arithmetic:** We check that masked inputs can’t introduce NaNs in the model of online softmax. Other proofs cover conservation in the backward pass, error bounds for high-precision sums and equivalent tokenisation across CPU chunks.",
          "**Saved values:** The `22` theorems in `TapedAutograd` check that the backward pass retrieves saved values in reverse order. They draw on Abbott and Zardini’s *Grab, Drop, Glue* (`arXiv:2612.04311`). We also compare memory budgets for single and duplicate FP8 weight copies.",
          "**Routing:** The condition `F(ker q) ⊆ ker q` checks whether a transformation preserves agreement between routing decisions. For DeepEP, we check that GPUs agree to proceed or refuse together, publish data before anyone reads it and account for every token.",
          "**Code checks:** In `src/halo_verifier/`, Z3 inspects compiled GPU instructions (PTX), Triton syntax trees and the order of launches across streams. Each query has a `512 MB` memory limit and a `2,000 ms` deadline. We use the `H200_SXM`, `B200_SXM` and `B300_SXM` hardware profiles.",
          "**Architecture checks:** Triton `3.6.0` and Z3 compiled and audited `24` kernels on a CPU in **`3.88 s`**. We checked PTX equivalence across Hopper (`sm90`) and Blackwell (`sm100`, `sm103`).",
          "**Cost checks:** The backtest matched `21/21` admission decisions with `100%` precision and `100%` recall. It covered 4 pre-GPU checks, Gate B tile geometry and TapeSAC memory limits. When byte counts couldn’t distinguish fast kernels from slow ones, we used 4 probes to refine the model with counterexamples, a technique called `CEGAR`.",
          "**Records:** `receipt_v1.py` seals each certified run in a `halo-receipt-v1` JSON bundle with SHA-256 so changes are detectable. Checking the kernel registry’s Merkle hashes in `pckr` took `5.022 ms`.",
          "**Trust checks:** `native_trust_audit.py` reads the source and queries both suites inside Lean `4.34.0`. They passed all `7/7` checks.",
          "**Unfinished proofs:** `own_zero_hard_escapes` found `0` uses of `sorry`, `0` shortcuts through `native_decide` or `bv_decide` and `0` custom `axiom` declarations.",
          "**Dependencies:** `spec_layer_dag_and_zero_mathlib` confirms that `HaloSpec.lean`, `DeepEPSpec.lean` and `FrozenSpecs.lean` don’t import proof files. It also found `0` Mathlib imports.",
          "**Axioms:** `live_all_suites_standard_axioms_only` queries `Lean.collectAxioms` for all `463` declarations. It permits only `{propext, Classical.choice, Quot.sound}`.",
          "**Assumptions:** `live_zero_structure_prop_field_violations` and `live_zero_unexpected_unused_prop_hyps` flag contradictory or unused logical assumptions of type `Prop`.",
          "**Kernel proofs:** `live_fuel_kernelize_standard_axioms_only` and `live_bf16_zero_native_axioms` check that bounded kernelisation and BF16 bit proofs use only standard Lean axioms.",
          "**Optional TensorLean checks:** The `8` files in `deep_lean/` connect to TensorLean (`arXiv:2612.05654`) in `vendor/TensorLean`. They translate `24` PTX kernels, `16` directly and `8` by composition, across `sm_90a`, `sm_100` and `sm_103`. Without that checkout, only the optional bridge tests skip.",
        ],
      },
      {
        heading: "The checks caught rounding, masking and indexing errors",
        paragraphs: [],
        bullets: [
          "**Gemma 4:** For `opt-gemma`, Z3 found BF16 inputs where `fma.rn.bf16` differs from `mul.rn.bf16 + add.rn.bf16` by `1 ULP`, enough to change the selected expert. Explicit PTX in `gemma4_rope_only` reduced the kernel difference to `0.0 ULP`. Step 2 passed without waivers.",
          "**Masked softmax:** At `halo/kernels/masked_softmax.py:37`, a masked load fed `tl.exp` without specifying an `other=` value for inactive elements. The report `reports/halo_upstream_audit.json` flags `TRITON_MASKED_LOAD_MISSING_OTHER` as `P1_HIGH`.",
          "**Nemotron:** At `halo/kernels/nemotron_gated_norm.py:263`, the product overflowed before the pointer addition. Z3 supplied `rows=2147483648, row=1305762399, stride=1073741825, offset=1402051701318638175`. The report `reports/halo_7track_audit.json` records `TRITON_INT32_OFFSET_OVERFLOW` as `P1_HIGH`.",
          "**Online softmax:** At `softcap_cross_entropy.ptx:486`, Z3 found `block_max=\"-oo\"` and `difference=\"NaN\"`. The report `reports/halo_ptx_audit.md` records `ONLINE_SOFTMAX_NEG_INF_NAN` as `P1_HIGH`.",
          "**H200 performance:** The cost checks rejected unfused rowwise FP8 (`-15.4%` to `-26.4%`) and Pingpong EVT with too few tiles at `T = 4096` (`-3.3%`). They accepted fused FP8 with fast accumulation (`+32.3%` over unfused). See `reports/cost_refinement_audit.md`.",
        ],
      },
      {
        heading: "Both standalone suites passed without Mathlib",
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
        heading: "Reproduce the CPU checks",
        paragraphs: [
          "`# 1. Build both standalone Zero-Mathlib Lean 4.34 suites (0 warnings, 0 errors)\n(cd lean_certs && LEAN_NUM_THREADS=1 lake build)\n(cd deepep_lean && LEAN_NUM_THREADS=1 lake build)\n\n# 2. Run the 7-gate static + live Lean trust audit\npython3 native_trust_audit.py --no-vendor --fail-on-bv-decide\n\n# 3. Run the standalone Python + Z3 + Lean verification suite\npytest -q`",
          "A cold Lean build takes about `15-30 s` on a laptop CPU. Compiling PTX and running the Z3 audit took `3.88 s` at **`$0` GPU cost**.",
          "The models cover launch conditions, PTX arithmetic, memory bounds, hardware cost estimates and communication between GPUs. They don’t model the physical chip in full, so we still measure performance on an H200 with `compare.py`.",
          "We used Lean `4.34.0`, Z3 and NativeTrust (`arXiv:2611.00373v1`). We adapted the Lean source and assumption checks under Apache-2.0.",
          "**Platforms used:** Across the competition, we used Modal for 49 runs (41.34 wall-hrs, 65.59 GPU-hrs). Lovable hosts the interactive Proof Explorer. The standalone `halo-ptx-verifier` uses the Apache-2.0 licence.",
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
