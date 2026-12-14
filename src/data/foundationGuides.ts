type Concept = [term: string, tag: string, explanation: string];

export const foundationGuides = {
  'foundations-f01': [
    [
      'Token',
      'A piece of text',
      'A word like “cat” can fit in one piece, while a longer word might take three pieces called tokens. Each token needs its own row of numbers, so more pieces take up more GPU memory.',
    ],
    [
      'Tokenizer',
      'A row number',
      'The tokenizer gives each piece a number, like 2841 for “cat” in this example. That number tells the GPU which row to read, so it can go straight there without searching through words.',
    ],
    [
      'Embedding',
      'A starting meaning',
      'Row 2841 holds 4,096 numbers that describe how the model uses “cat”. The GPU compares patterns across those numbers, so “cat” can resemble “kitten” even if their row numbers are far apart.',
    ],
    [
      'Weights',
      'What training tunes',
      'Each number in the table is a setting the model can learn, called a weight. Training changes those settings in GPU memory so the next lookup can give a better starting point.',
    ],
  ],
  'foundations-f02': [
    [
      'Query (q_proj)',
      'What it asks',
      'In “the cat slept because it was tired,” the word “it” needs a clue about who was tired. The GPU turns the numbers for “it” into a query so it can score many possible clues at once.',
    ],
    [
      'Key (k_proj)',
      'What can match',
      'Each earlier word offers a set of numbers called a key that the query can match. The GPU saves those keys as it reads, so the next word can reuse them instead of making them again.',
    ],
    [
      'Value (v_proj)',
      'What gets passed on',
      'A key helps pick a word, but a separate set of numbers called its value carries the details. If “cat” gets a strong match, the GPU gives its details more weight when it mixes the values.',
    ],
    [
      'Sliding window',
      'How far to look',
      'A sliding window limits each search to a recent stretch of tokens. As the window moves, the GPU can skip older keys and values, so a long story needs fewer memory reads.',
    ],
  ],
  'foundations-f11': [
    [
      'Residual highway',
      'Keep the original',
      'A block keeps the incoming row of numbers while it works on a change. The GPU adds that change to the saved row, so the block need not rebuild the whole message.',
    ],
    [
      'RMSNorm',
      'Set the scale',
      'Some rows arrive with much larger numbers than others. The GPU measures the size of each row and rescales it so a few large numbers are less likely to overwhelm the next calculation.',
    ],
    [
      'SwiGLU',
      'Filter the features',
      'One path expands the row to show more patterns, while a second path sets a strength for each pattern. The GPU multiplies matching pairs in parallel so the gate can weaken some signals and boost others.',
    ],
    [
      'Down projection',
      'Make the update fit',
      'The filtered row is too wide to add to the original row. The GPU mixes it down to the original width so every new number has a matching place to go.',
    ],
  ],
  'foundations-f03': [
    [
      'Logits',
      'Score every choice',
      'The model compares its final row of numbers with one row for each possible next token. The GPU does those comparisons together, producing a list of raw scores called logits.',
    ],
    [
      'Softmax',
      'Turn scores into odds',
      'The raw scores can be negative, so they are hard to read as chances. The GPU uses softmax to turn them into shares that add up to 100%, with the largest share going to the highest score.',
    ],
    [
      'Target token',
      'Check the text',
      'In “the cat slept,” the answer after “the cat” is already in the training text. The GPU uses the ID for “slept” to pick out its chance, even if another word ranked first.',
    ],
    [
      'Cross-entropy loss',
      'Price the mistake',
      'A guess of 1% for the right answer costs much more than a guess of 50%. The GPU computes that cost with a negative logarithm, so a confident mistake stands out during training.',
    ],
  ],
  'foundations-f04': [
    [
      'Forward pass',
      'Save the clues',
      'As the GPU makes a guess, each layer produces numbers called activations. The GPU keeps some of them in memory so it can trace a mistake later without repeating every step.',
    ],
    [
      'Backward pass',
      'Trace the error',
      'The model measures the cost of a wrong guess and works back through the layers. At each layer the GPU uses saved clues to find how changing each weight would affect that cost, a number called a gradient.',
    ],
    [
      'AdamW',
      'Choose a step',
      'One batch of text can point a weight in a different direction from the last batch. The GPU keeps two running averages per weight so AdamW can smooth the direction and adjust the step size.',
    ],
    [
      'Weight update',
      'Keep the change',
      'The GPU applies the chosen step and slightly shrinks weights that use weight decay. It writes the new numbers back to memory so the next batch starts with the change already in place.',
    ],
  ],
  'foundations-f05': [
    [
      'CPU and GPU',
      'Divide the work',
      'A CPU has a few large cores that handle tasks like deciding what to run next. A GPU has thousands of smaller cores, so it can apply the same math to many numbers at once.',
    ],
    [
      'HBM and SRAM',
      'Store and reuse',
      'The GPU stores large tables in high bandwidth memory, or HBM, and brings small pieces into fast local memory called SRAM. A group of cores can reuse a piece there instead of fetching it for every calculation.',
    ],
    [
      'Out of memory (OOM)',
      'Why training stops',
      'A model that fits for reading still needs room for saved results and weight changes during training. A longer passage creates more results, so the GPU can run out of space even though the model stayed the same size.',
    ],
    [
      'TapeSAC',
      'Trade time for space',
      'Some results cost far more to make than others, so TapeSAC keeps the expensive ones. The GPU rebuilds cheaper results when needed instead of holding them in memory for the whole pass.',
    ],
  ],
  'foundations-f06': [
    [
      'Kernel',
      'One GPU job',
      'A program can ask the GPU to run a small job called a kernel, like adding two rows. If three jobs run separately, each may read and write a row in main memory, so the data makes three round trips.',
    ],
    [
      'Kernel fusion',
      'Skip return trips',
      'The GPU can combine those three jobs into one kernel and keep the middle results on the chip. Only the input and final result need to travel, so the same math takes less memory traffic.',
    ],
    [
      'GEMM tile',
      'Reuse a small block',
      'To multiply two large tables, the GPU breaks the work into small blocks called tiles. Each tile fits in fast local storage so the cores can use its numbers in many products before fetching more.',
    ],
    [
      'CUDA Graph',
      'Replay the jobs',
      'The CPU normally tells the GPU when to start each job. It can record a whole list of jobs and their order instead, so one command starts the same sequence on every training step.',
    ],
  ],
  'foundations-f07': [
    [
      'Frozen weights',
      'Keep the base',
      'A model can use what it already knows without changing its main set of weights. The GPU still reads those weights, but it saves memory because it need not track updates for them.',
    ],
    [
      'LoRA adapter',
      'Train a small addition',
      'Two small tables called A and B work together to add a correction to the base result. The GPU trains just those tables, so it stores far fewer changes than it would for the full model.',
    ],
    [
      'Mixture of experts',
      'Split the work',
      'A layer can hold 128 different groups of weights called experts. All those weights need storage, but the GPU can skip the math for groups a token does not use.',
    ],
    [
      'Top-K router',
      'Pick a few',
      'A router scores the experts for each token and picks the highest scores. If K is two, for example, the GPU runs just two experts and mixes their answers instead of running all 128.',
    ],
  ],
  'foundations-f08': [
    [
      'Expert parallelism',
      'Share the storage',
      'Eight GPUs can split 128 experts into groups of 16. Each GPU holds just one group, so the team can fit more weights than one GPU could hold alone.',
    ],
    [
      'PCIe',
      'Spot the bottleneck',
      'A token may need an expert on another GPU, so its numbers travel over a link such as PCIe. When many tokens need the same link, GPU cores can sit idle waiting for their inputs.',
    ],
    [
      'NVLink',
      'Move more at once',
      'The GPUs here can exchange about seven times as much data per second over NVLink as over PCIe. That extra room shortens busy transfers, but it does not make the math itself seven times faster.',
    ],
    [
      'All-to-all',
      'Send and return',
      'Each GPU sorts tokens by destination and sends each group to the GPU that holds its expert. The answers travel back, so even a fast team can end up waiting for the busiest GPU.',
    ],
  ],
  'foundations-f09': [
    [
      'FP32',
      'A fine grid',
      'A GPU stores numbers at fixed marks, with over eight million equal steps from one to two in FP32. Those close marks keep rounding errors small, but each number takes four bytes of memory.',
    ],
    [
      'BF16 and FP8',
      'Fit more numbers',
      'Between one and two, BF16 has 128 steps and FP8 E4M3 has just eight. The GPU can move more numbers per trip because each takes two bytes or one, but the wider gaps can change the answer.',
    ],
    [
      'Fused multiply-add',
      'Round only once',
      'A GPU can multiply two numbers and add a third in one instruction called FMA. It keeps the full product until the end, so the result can differ from rounding after each step.',
    ],
    [
      'ULP parity',
      'Count the gap',
      'One step between neighboring numbers in the same format is one unit in the last place, or ULP. A gap of zero steps means the GPU matched the reference value for that check, even if it took a faster route.',
    ],
  ],
  'foundations-f10': [
    [
      'PTX kernel',
      'Describe the shortcut',
      'A GPU job can be written as a list of instructions in a language called PTX. A checker can compare the old and new lists on a CPU before anyone spends GPU time on a trial.',
    ],
    [
      'Z3 solver',
      'Look for a mismatch',
      'The checker asks whether any allowed input makes the two lists give different answers. For one 32-bit input, Z3 can rule out a mismatch across all 2³² patterns under the stated rules instead of sampling a few on a GPU.',
    ],
    [
      'Lean 4',
      'Check the reasoning',
      'A proof spells out why a change preserves the answer under specific rules. Lean checks each step on a CPU, so a gap in that reasoning can stop the change before a GPU run.',
    ],
    [
      'SHA-256 receipt',
      'Match the file',
      'A receipt pairs the check result with a fingerprint of the code called a SHA-256 hash. Comparing that fingerprint before the GPU run helps catch a changed file, but the run still has to measure speed.',
    ],
  ],
} satisfies Record<string, [Concept, Concept, Concept, Concept]>;

export type FoundationId = keyof typeof foundationGuides;
