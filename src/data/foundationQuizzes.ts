export interface FoundationQuiz {
  takeaway: string;
  questions: {
    prompt: string;
    choices: { text: string; feedback: string }[];
    correctIndex: number;
  }[];
}

const choice = (text: string, feedback: string) => ({ text, feedback });

export const foundationQuizzes: Record<string, FoundationQuiz> = {
  'foundations-f01': {
    takeaway: 'Each word piece gets a label that points to a list of numbers, and learned weights mix those numbers to predict what comes next.',
    questions: [
      {
        prompt: 'A model meets a name it has never seen. How can it read the name without adding it to its dictionary?',
        choices: [
          choice('Use the number for a similar name.', 'A similar name might sound right, but it would lose the spelling. Instead, the chip can keep the spelling by reading smaller pieces.'),
          choice('Split it into pieces it already knows.', 'Yes. The pieces already have numbers, so the chip can read a new name as a familiar set of parts.'),
          choice('Give it the next free number.', 'A new number would need a new entry. Instead, the chip looks up parts of the name in entries it already has.'),
        ],
        correctIndex: 1,
      },
      {
        prompt: 'Two word pieces have ID numbers 41 and 42. Why might their meanings be far apart?',
        choices: [
          choice('The numbers are just labels for looking things up.', 'Exactly. Each label points to a list of numbers learned from text, so two nearby labels can lead to very different lists.'),
          choice('The numbers count how many times each piece appears.', 'A count would tell you how common a piece is. An ID points to a row instead, so the chip knows which list of numbers to use.'),
          choice('The numbers tell us where the pieces sit in a sentence.', 'A spot in a sentence changes when you move a word. Its ID stays the same because it names the piece, not its spot.'),
        ],
        correctIndex: 0,
      },
      {
        prompt: 'After training, the same words lead to a better guess. What changed inside the model?',
        choices: [
          choice('It sorted word IDs by meaning.', 'Sorting would move labels around. Training changes the numbers behind those labels instead, so useful clues can have more sway.'),
          choice('It saved a reply for each possible sentence.', 'A reply list would miss new sentences. Instead, the model learns how strongly to use clues that show up in many sentences.'),
          choice('It changed how strongly clues affect the guess.', 'Right. Training tunes numbers called weights, so the same clues can now steer the guess toward a better answer.'),
        ],
        correctIndex: 2,
      },
    ],
  },
  'foundations-f02': {
    takeaway: 'Attention weighs clues from other words, and RoPE helps it tell where those words sit relative to one another.',
    questions: [
      {
        prompt: 'In “We paddled to the bank,” how can “paddled” help the model picture a river?',
        choices: [
          choice('It replaces “bank” in the dictionary.', 'Changing the dictionary would affect a money bank too. Instead, the chip blends in clues just for this use of “bank.”'),
          choice('It counts twice because it is longer.', 'Length alone would give any long word more say. Instead, the chip scores how well each clue fits what “bank” needs.'),
          choice('It gets more say than a weak clue like “the.”', 'Yes. A strong match gets a bigger share of the mix, so the idea of paddling helps shape the meaning of “bank.”'),
        ],
        correctIndex: 2,
      },
      {
        prompt: 'Swap “dog” and “man” in “dog bites man.” Why can RoPE change how well the words match?',
        choices: [
          choice('It turns pairs of numbers based on each word’s spot.', 'Right. Moving a word changes its turn compared with “bites,” so the chip can tell which side it sits on.'),
          choice('It gives “dog” a new dictionary entry.', 'The entry for “dog” stays put. Instead, the chip turns numbers from that word based on where it sits.'),
          choice('It counts how many words are in the sentence.', 'The count is still three, so it cannot show the swap. The chip uses each word’s spot to change the angle between clues.'),
        ],
        correctIndex: 0,
      },
      {
        prompt: 'Most layers look only at nearby words. Why let a few layers look across the whole book?',
        choices: [
          choice('To make the book take up fewer words.', 'Looking farther keeps every word. It costs more comparisons, so the model does it only in some layers.'),
          choice('To connect distant clues without checking every pair in every layer.', 'Exactly. A name on page one can help explain the ending, while nearby checks keep most layers cheap.'),
          choice('To give every word the same say.', 'Seeing every word is different from trusting each one equally. The chip still scores each match, so a distant clue can stand out.'),
        ],
        correctIndex: 1,
      },
    ],
  },
  'foundations-f11': {
    takeaway: 'Each layer keeps numbers at a useful size, filters new clues and adds them to what the model already knows.',
    questions: [
      {
        prompt: 'Numbers can grow huge or shrink toward zero as they pass through layers. How does RMSNorm help?',
        choices: [
          choice('It sets every number to the same value.', 'Equal values would hide which clues are stronger. Instead, the chip adjusts the group’s scale while keeping differences between clues.'),
          choice('It measures the group’s size and scales the numbers together.', 'Yes. The chip divides by a shared measure of size, so the next step gets numbers in a steadier range.'),
          choice('It drops the biggest number each time.', 'The biggest number might carry a useful clue. Instead of losing it, the chip scales the whole group.'),
        ],
        correctIndex: 1,
      },
      {
        prompt: 'A clue is a little useful, but not much. Why use a smooth gate like SwiGLU instead of an on or off switch?',
        choices: [
          choice('It sends the clue to every other word.', 'Sharing clues across words is the job of attention. The gate works on one word instead, so it can tune parts of that word’s signal.'),
          choice('It keeps the strongest clue and deletes the rest.', 'Picking one winner would lose weaker clues. Instead, the gate can adjust many clues by different amounts.'),
          choice('It can turn a clue down without losing it.', 'Right. One path supplies a number that multiplies a clue on the other path, so a clue can pass through at half strength.'),
        ],
        correctIndex: 2,
      },
      {
        prompt: 'A layer has nothing new to add, so its update is zero. Why can earlier clues still get through?',
        choices: [
          choice('The chip adds zero to the earlier numbers.', 'Exactly. Adding zero leaves the old numbers in place, so the next layer still has those clues.'),
          choice('The chip replaces the earlier numbers with zero.', 'Replacing them with zero would erase the clues. The chip adds the update instead, so the old numbers survive.'),
          choice('The chip reads the whole sentence again.', 'Reading again would repeat work. Instead, the earlier numbers have a direct path to the sum, so they never need to be rebuilt.'),
        ],
        correctIndex: 0,
      },
    ],
  },
  'foundations-f03': {
    takeaway: 'The model turns raw scores into chances, and training gives a bigger penalty when the true next word gets a smaller chance.',
    questions: [
      {
        prompt: 'Every next word gets a negative score. How can one still have a good chance of coming next?',
        choices: [
          choice('The chip ignores all negative scores.', 'Ignoring them would leave no choices. Instead, the chip turns every score into a positive amount and finds its share of the total.'),
          choice('The chip treats a minus sign as a plus sign.', 'That would make the lowest score look strongest. Instead, the chip keeps the order as it turns scores into shares.'),
          choice('The best score can still be far ahead of the rest.', 'Yes. The gap matters because the chip turns scores into shares of one total, even when all the scores start below zero.'),
        ],
        correctIndex: 2,
      },
      {
        prompt: 'Two models both guess wrong. One gave the true word a 40% chance and one gave it 1%. Which gets the bigger penalty?',
        choices: [
          choice('Both get the same penalty.', 'A pass or fail grade would give a tie. Training measures surprise instead, so almost ruling out the true word costs more.'),
          choice('The one that gave it 1%.', 'Right. The true word was a much bigger surprise at 1%, so training gives that guess a larger penalty.'),
          choice('The one that gave it 40%.', 'At 40% the model was closer to backing the true word. That makes the result less surprising, so the penalty is smaller.'),
        ],
        correctIndex: 1,
      },
      {
        prompt: 'A book produces billions of word scores. How can the chip grade them without storing them all at once?',
        choices: [
          choice('Work in small groups and keep a running total.', 'Exactly. Each group adds to the total, so the chip can reuse the same space for the next group.'),
          choice('Keep only the winning word at each spot.', 'A winner alone cannot tell you the true word’s share. The chip needs the other scores too, so it counts them in groups.'),
          choice('Skip the last half of the book.', 'Skipping saves space but leaves half the guesses ungraded. Instead, the chip finishes one group before loading the next.'),
        ],
        correctIndex: 0,
      },
    ],
  },
  'foundations-f04': {
    takeaway: 'Training uses saved work to trace errors backward, then uses patterns across many examples to make steadier changes.',
    questions: [
      {
        prompt: 'Why save notes from each layer before the model even knows if its guess is wrong?',
        choices: [
          choice('To see what each step did when tracing the error back.', 'Yes. The notes show what went into each step, so training can work out how a small change there would affect the final error.'),
          choice('To copy the correct answer into each layer.', 'The notes record the model’s own work, not the answer. Training compares the guess with the answer later so it can trace the error back.'),
          choice('To keep the same guess for the next example.', 'The next example needs fresh work because its clues may differ. The notes help explain the current guess instead.'),
        ],
        correctIndex: 0,
      },
      {
        prompt: 'A guess was wrong. Why isn’t the size of the error enough to tell us which way to turn a weight knob?',
        choices: [
          choice('A bigger error means every knob must go up.', 'Turning one knob up might make the error worse. Training checks each knob’s effect instead, because their jobs differ.'),
          choice('Only the last knob can change a guess.', 'Earlier knobs shape what reaches the last one. So training works backward to see how each knob affects the error.'),
          choice('The size tells us how far off we are, not which change helps.', 'Right. Training checks how the error would change if a knob moved a little, so it can find a helpful direction.'),
        ],
        correctIndex: 2,
      },
      {
        prompt: 'One example points a knob up and the next points it down. Why does AdamW track past steps?',
        choices: [
          choice('To pick the example with the longest text.', 'Longer text need not give better advice. Instead, the rule tracks how large the nudges are and which way they tend to go.'),
          choice('To keep one odd example from swinging the knob too far.', 'Exactly. Past nudges help set the size and direction of the next step, so a single sharp turn has less sway.'),
          choice('To stop changing the knob after any disagreement.', 'A disagreement can be temporary. Instead of stopping, the rule uses recent nudges to make a steadier change.'),
        ],
        correctIndex: 1,
      },
    ],
  },
  'foundations-f05': {
    takeaway: 'A chip needs space for both the model and its working notes, so rebuilding some notes can make room for longer texts.',
    questions: [
      {
        prompt: 'The model fits in GPU memory. Why might training on a whole book still run out of room?',
        choices: [
          choice('The model grows a new layer for every page.', 'The same layers handle every page. Each layer saves notes for more word pieces, so the notes grow even when the model stays the same.'),
          choice('Training also saves work for each word piece.', 'Yes. More word pieces mean more notes for the return trip, so the notes and the model together can fill the chip’s memory.'),
          choice('The memory gets smaller when the chip speeds up.', 'Speed does not shrink the space. A long book fills it because training saves more results along the way.'),
        ],
        correctIndex: 1,
      },
      {
        prompt: 'A GPU has plenty of free memory. Why might its math units still sit idle?',
        choices: [
          choice('The numbers cannot reach them fast enough.', 'Right. Free space tells you how much fits, but numbers can only travel so fast from storage to the math units.'),
          choice('Each unit has to wait for all the others to finish before it starts.', 'Many units can work at once. That creates a rush for data, so some units may wait for numbers rather than for other sums.'),
          choice('The chip must fill all its memory before doing math.', 'Partly full memory works fine. The chip can start as soon as its numbers arrive, so slow deliveries can leave it waiting.'),
        ],
        correctIndex: 0,
      },
      {
        prompt: 'Which notes should the chip leave out to save space without spending much time rebuilding them?',
        choices: [
          choice('The results that took longest to get.', 'Those would cost the most time to repeat. Instead, the chip keeps slow results and repeats quick steps.'),
          choice('Any result with a small number in it.', 'A small value can take a long time to find. So the chip looks at the work needed to get it back, not its size as a number.'),
          choice('The results of quick sums it can do again.', 'Exactly. Repeating a quick sum costs little time, so the chip can free up space for results that take longer to get.'),
        ],
        correctIndex: 2,
      },
    ],
  },
  'foundations-f06': {
    takeaway: 'A GPU can finish sooner by sharing work across many workers, keeping results close and replaying a set of tasks in one go.',
    questions: [
      {
        prompt: 'A chip needs to fill a huge grid of answers. Why give thousands of workers the same short program?',
        choices: [
          choice('So each worker can check the same answer.', 'Repeating one answer would leave the rest of the grid empty. Instead, each worker follows the same steps on a different part.'),
          choice('So the workers can take turns using one calculator.', 'Taking turns would slow the job down. The chip has many calculators, so workers can run the same steps side by side.'),
          choice('So they can work on different parts at once.', 'Yes. The steps repeat across the grid, so many workers can follow one plan on different numbers at the same time.'),
        ],
        correctIndex: 2,
      },
      {
        prompt: 'Three steps use each other’s results. Why can joining them into one job save time even if the math stays the same?',
        choices: [
          choice('The chip no longer needs the middle result.', 'The next step still needs that result. Joining the steps saves time because the chip can pass it along nearby.'),
          choice('The chip can keep each result close for the next step.', 'Right. The next step reads the result on the chip, so it skips a trip out to main memory and back.'),
          choice('Joining the steps makes main memory faster.', 'Main memory runs at the same speed. Instead, the chip saves time by making fewer trips there.'),
        ],
        correctIndex: 1,
      },
      {
        prompt: 'A GPU pauses between the same short jobs every time. How can recording the job list help?',
        choices: [
          choice('The chip can replay the list without waiting for each new order.', 'Exactly. One order starts the whole list, so the chip spends less time waiting between jobs.'),
          choice('The chip can reuse yesterday’s answers.', 'Old answers would be wrong for new numbers. Instead, the chip reuses the steps and works out fresh answers.'),
          choice('The chip can run the last step first.', 'The last step may need earlier results. The list keeps the order but cuts the waits because the next job is already lined up.'),
        ],
        correctIndex: 0,
      },
    ],
  },
  'foundations-f07': {
    takeaway: 'A small add-on can learn changes to a large model, and a few chosen experts can handle each word piece.',
    questions: [
      {
        prompt: 'How can a model learn a new writing style if LoRA keeps its original weights fixed?',
        choices: [
          choice('It trains a small add-on that changes the result.', 'Yes. The add-on learns what to add to the original result, so training tracks changes to far fewer numbers.'),
          choice('It makes a full copy and trains every weight in it.', 'A full copy could learn, but it would still need room to track every edit. LoRA trains two small sets of numbers instead.'),
          choice('It gives every word a new ID.', 'New IDs would change which rows the chip looks up. Instead, a small add-on changes how the model uses those rows.'),
        ],
        correctIndex: 0,
      },
      {
        prompt: 'A model doubles its number of expert teams. Why might the work for each word piece barely change?',
        choices: [
          choice('Each expert now works twice as fast.', 'Adding teams does not speed up each one. Instead, the model picks just a few teams for each piece.'),
          choice('The model asks every expert but ignores most replies.', 'Ignoring a reply still costs the work of making it. Instead, the model chooses teams before they start.'),
          choice('It still sends each piece to just a few experts.', 'Right. More teams give the model more choices, but only the chosen teams do the main work for that piece.'),
        ],
        correctIndex: 2,
      },
      {
        prompt: 'Two experts nearly tie for the last open spot. Why can rounding a score change the final reply?',
        choices: [
          choice('Rounding makes the word piece shorter.', 'The piece stays the same. The scores decide who handles it, so a tiny change can switch the winning team.'),
          choice('A different expert may win and send back a different result.', 'Exactly. The experts have learned different skills, so a tiny shift in who wins can change what the next layer sees.'),
          choice('Rounding adds another spot for an expert.', 'The number of spots stays fixed. Instead, a small change can move one team ahead of another for the last spot.'),
        ],
        correctIndex: 1,
      },
    ],
  },
  'foundations-f08': {
    takeaway: 'Splitting experts across chips saves space on each chip, but speed also depends on moving work between them and keeping them busy.',
    questions: [
      {
        prompt: 'All the expert teams cannot fit on one chip. How does adding a second chip help?',
        choices: [
          choice('Both chips keep a full copy of every team.', 'A full copy still needs the same space on each chip. Instead, each chip keeps only part of the team list.'),
          choice('Each chip keeps some teams and sends work to the others.', 'Yes. Each chip stores fewer teams, so a word piece can travel to the right team without every team having to fit on one chip.'),
          choice('Each team’s numbers take up half as much space.', 'The numbers stay the same size. The space needed on each chip falls because the teams split up.'),
        ],
        correctIndex: 1,
      },
      {
        prompt: 'Why can a faster link between chips speed up a layer even when its math runs at the same speed?',
        choices: [
          choice('It makes the chip do fewer sums for each word.', 'The sums stay the same. A faster link cuts the time spent sending work out and bringing results back instead.'),
          choice('It lets the model skip the trip back.', 'The home chip still needs the results to mix them together. So a faster link helps on the way back too.'),
          choice('It moves word data out and results back in less time.', 'Right. Both trips take time, so a link that carries more data each second can shorten the wait.'),
        ],
        correctIndex: 2,
      },
      {
        prompt: 'A chip is waiting for another chip’s reply. Which plan uses that time well?',
        choices: [
          choice('Do other math that does not need the reply yet.', 'Exactly. The message can travel while the chip works, so less of the trip turns into idle time.'),
          choice('Start adding up results that have not arrived.', 'That sum depends on the missing numbers. Instead, the chip can start a different sum that already has all its numbers.'),
          choice('Send the same request again.', 'A second copy adds traffic to the link. Instead, the chip can do work that needs no reply while the first request travels.'),
        ],
        correctIndex: 0,
      },
    ],
  },
  'foundations-f09': {
    takeaway: 'Smaller number formats move less data, but wider gaps between nearby values can make rounding change a close result.',
    questions: [
      {
        prompt: 'A chip uses fewer bits to store each number. Why might two close scores now look equal?',
        choices: [
          choice('The chip averages scores that travel together.', 'Traveling together does not mix the scores. Instead, each score rounds to the nearest value the chip can store.'),
          choice('A shorter number always rounds down to zero.', 'A short format can still hold large numbers. It has fewer marks between them, so nearby scores can land on one mark.'),
          choice('Both scores can round to the same mark on a coarser scale.', 'Yes. Fewer bits leave fewer marks in that range, so the gap between scores can disappear.'),
        ],
        correctIndex: 2,
      },
      {
        prompt: 'A chip multiplies two numbers and then adds a third. Why might doing both in one step change the last digit?',
        choices: [
          choice('It waits until after the addition to round.', 'Right. The sum uses the full product instead of a rounded one, so the answer can cross the halfway point between two marks.'),
          choice('It adds first and multiplies second.', 'Changing the order would be a different calculation. Instead, the chip keeps the order but skips rounding in the middle.'),
          choice('It stores the final answer without any rounding.', 'The final answer still has to fit the scale. The chip rounds once at the end instead of twice.'),
        ],
        correctIndex: 0,
      },
      {
        prompt: 'A step divides zero by zero. Why can adding its result to a good score spoil that score too?',
        choices: [
          choice('The result is just a very large number.', 'A large number would still have a place on a wide enough scale. Zero divided by zero has no single answer, so the chip marks it invalid.'),
          choice('The result is marked “not a number,” and the sum gets that mark too.', 'Exactly. The chip has no number to add, so the sum carries the same warning into later steps.'),
          choice('The chip rounds the result to zero.', 'Adding zero would leave the score alone. Instead, the chip marks the result invalid because there is no single value to round.'),
        ],
        correctIndex: 1,
      },
    ],
  },
  'foundations-f10': {
    takeaway: 'Tests check examples, proofs can cover whole sets of cases, and a digital fingerprint ties the checks to the code you run.',
    questions: [
      {
        prompt: 'A faster program passes a million random tests. Why might it still give a wrong answer?',
        choices: [
          choice('One unusual grid size might never have come up.', 'Yes. A rare size can trigger a mistake, so even a long run of good examples leaves some cases open.'),
          choice('Random tests never check real answers.', 'A test can compare real answers. The gap is which inputs it tries, because a rare case might not appear.'),
          choice('Running more tests changes the rounding rules.', 'More tests leave the rules alone. Instead, a new input might expose a rounding difference the earlier tests missed.'),
        ],
        correctIndex: 0,
      },
      {
        prompt: 'A search finds no mistake within its limits. Why also check a proof about every allowed grid size?',
        choices: [
          choice('A proof runs the program on a faster chip.', 'A faster chip could try more examples. A proof checks the reasoning instead, so one argument can cover many sizes.'),
          choice('A proof can show why the rule holds even for sizes outside the search.', 'Right. Each step must follow from the last, so a proof about any allowed size can cover sizes nobody tried.'),
          choice('A proof picks the most common sizes to test again.', 'Common sizes are useful examples, but they leave gaps. Instead, a proof can start with any size that fits the rule.'),
        ],
        correctIndex: 1,
      },
      {
        prompt: 'Someone changes one instruction after the checks pass. Why compare the code’s digital fingerprint before running it?',
        choices: [
          choice('To find the exact line that changed.', 'The fingerprint can flag a difference but cannot point to a line. So a mismatch tells you to check the changed code again.'),
          choice('To prove the new version is faster.', 'Speed needs a timed run. The fingerprint checks identity instead, so it tells you whether the old checks apply to this copy.'),
          choice('To spot that this is no longer the copy that passed.', 'Exactly. A tiny edit changes the fingerprint, so the old checks no longer vouch for this copy.'),
        ],
        correctIndex: 2,
      },
    ],
  },
};
