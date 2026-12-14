import { expect, it } from 'vitest';
import { foundationQuizzes } from '../foundationQuizzes';

const ids = Array.from({ length: 11 }, (_, i) => 'foundations-f' + String(i + 1).padStart(2, '0'));

it('covers exactly the eleven Foundations films', () => {
  expect(Object.keys(foundationQuizzes).sort()).toEqual(ids);
});

it.each(ids)('%s has three questions with clear feedback for every choice', (id) => {
  const quiz = foundationQuizzes[id];
  expect(JSON.stringify(quiz)).not.toMatch(
    /[\u2013\u2014]|\b(?:secrets?|secrecy|confidential|private|redacted|embargoed|nda|undisclosed|internal)\b|do not share/i,
  );
  expect(quiz.takeaway.trim()).toBeTruthy();
  expect(quiz.questions).toHaveLength(3);
  for (const { prompt, choices, correctIndex } of quiz.questions) {
    expect(prompt.trim()).toBeTruthy();
    expect([3, 4]).toContain(choices.length);
    expect(Number.isInteger(correctIndex)).toBe(true);
    expect(choices[correctIndex]).toBeDefined();
    for (const { text, feedback } of choices) {
      expect(text.trim()).toBeTruthy();
      expect(feedback.trim()).toMatch(/[a-z]+ [a-z]+/i);
      expect(feedback.split(/\s+/).length).toBeLessThanOrEqual(40);
    }
  }
});
