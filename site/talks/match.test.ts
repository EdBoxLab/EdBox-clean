import { TALKS } from './index';
import { findClosest, isOnward, isUnsure } from './match';

const openings = TALKS.map(({ turns }) => turns[0].ask);
const lilies = ['Day 15', 'Day 20', 'Day 29'];

it.each([
  ['ships', openings[0]],
  ['why do ships float', openings[0]],
  ['tell me about my heart', openings[1]],
  ['tomatoes', openings[2]],
  ['folding paper', openings[4]],
])('takes “%s” to the right topic', (typed, expected) => {
  expect(findClosest(typed, openings)).toBe(expected);
});

it.each(['what is gravity', 'who is the president', 'hello', 'asdf', '', 'how do I do my homework'])('doesn’t guess at “%s”', (typed) => {
  expect(findClosest(typed, openings)).toBeUndefined();
});

it('reads typed quiz answers, but not half of one', () => {
  expect(findClosest('29', lilies)).toBe('Day 29');
  expect(findClosest('i think day 29', lilies)).toBe('Day 29');
  expect(findClosest('day', lilies)).toBeUndefined();
  expect(findClosest('it goes lower', TALKS[0].quiz.options.map(({ text }) => text))).toBe('It sits lower');
});

it('knows “go on” and “I don’t know”', () => {
  expect(isOnward('ok next')).toBe(true);
  expect(isOnward('what is gravity')).toBe(false);
  expect(isUnsure('I don’t know')).toBe(true);
});
