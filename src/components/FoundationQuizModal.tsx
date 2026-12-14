import { useLayoutEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { foundations } from '../data/episodes';
import type { FoundationQuiz } from '../data/foundationQuizzes';

interface Props {
  id: string;
  quiz: FoundationQuiz;
  onClose: () => void;
  onReplay: () => void;
}

export function FoundationQuizModal({ id, quiz, onClose, onReplay }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [index, setIndex] = useState(0);
  const [selected, select] = useState<number>();
  const [revealed, reveal] = useState(false);
  const [score, setScore] = useState(0);
  const film = foundations.findIndex((item) => item.id === id);
  const next = foundations[film + 1];
  const question = quiz.questions[index];
  const correct = question && selected === question.correctIndex;
  const locked = correct || revealed;
  const last = index === quiz.questions.length - 1;

  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  useLayoutEffect(() => {
    heading.current?.focus({ preventScroll: true });
    body.current!.scrollTop = 0;
  }, [index]);

  function advance() {
    if (!locked) {
      reveal(true);
      return;
    }
    if (correct) setScore(score + 1);
    select(undefined);
    reveal(false);
    setIndex(index + 1);
  }

  return (
    <dialog
      ref={dialog}
      className="quiz"
      aria-labelledby="quiz-title"
      aria-describedby="quiz-heading"
      onCancel={onClose}
    >
      <div className="quiz-top">
        <span>
          Quick Check ·{' '}
          {question ? (
            <span className="number">
              {index + 1} of {quiz.questions.length}
            </span>
          ) : (
            'Results'
          )}
        </span>
        <button onClick={onClose}>
          Close quiz <X />
        </button>
      </div>
      <div className="quiz-body" ref={body}>
        <div id="quiz-title">{foundations[film].title}</div>
        <h2 id="quiz-heading" ref={heading} tabIndex={-1}>
          {question ? (
            question.prompt
          ) : (
            <>
              <span className="number">
                {score} of {quiz.questions.length}
              </span>{' '}
              correct
            </>
          )}
        </h2>
        {question ? (
          <>
            {question.choices.map(({ text }, i) => {
              const right = locked && i === question.correctIndex;
              const wrong = selected === i && !correct;
              return (
                <button
                  key={i}
                  className={'quiz-choice' + (right ? ' right' : wrong ? ' wrong' : '')}
                  aria-pressed={selected === i}
                  disabled={locked}
                  onClick={() => select(i)}
                >
                  <b>{String.fromCharCode(65 + i)}</b>
                  {text}
                  {right ? <Check /> : wrong ? <X /> : null}
                </button>
              );
            })}
            <div role="status" aria-atomic="true">
              {selected !== undefined && (
                <p className={'quiz-feedback ' + (locked ? 'right' : 'wrong')}>
                  <strong>
                    {revealed
                      ? 'Answer: ' + question.choices[question.correctIndex].text
                      : correct
                        ? null
                        : 'Try again.'}
                  </strong>{' '}
                  {question.choices[revealed ? question.correctIndex : selected].feedback}
                </p>
              )}
            </div>
          </>
        ) : (
          <p className="quiz-takeaway">{quiz.takeaway}</p>
        )}
      </div>
      {question ? (
        selected !== undefined && (
          <div className="quiz-actions">
            <button className="quiz-primary" onClick={advance}>
              {!locked ? 'Show Answer' : last ? 'See Results →' : 'Next Question →'}
            </button>
          </div>
        )
      ) : (
        <div className="quiz-actions">
          <button onClick={onReplay}>Replay primer</button>
          <a className="quiz-primary" href={next ? '#' + next.id : '#opt-mistral'}>
            {next ? 'Next primer' : 'Watch episode 1: Mistral'} →
          </a>
        </div>
      )}
    </dialog>
  );
}
