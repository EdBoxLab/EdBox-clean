import type { Talk } from './types';

export const folds: Talk = {
  slug: 'folds',
  turns: [
    {
      ask: 'How many folds of paper reach the Moon?',
      say: 'Fewer than you’d guess. Make your guess, then tap to fold. Every fold doubles the height.',
      scene: 'folds',
      sceneTitle: 'Keep folding',
      lesson: {
        title: 'The power of doubling',
        content: `# Doubling starts out boring

A sheet of paper is about 0.1 mm thick. Fold it once and it’s two layers, then four, then eight. Seven folds is about as thick as your finger.

## Then it runs away

Each fold adds as much as everything already there.

- 10 folds: 10 cm, wider than your palm
- 20 folds: 105 metres, a 30-storey building
- 30 folds: 107 km, past the edge of space
- 42 folds: 439,805 km, past the Moon

The sum is $0.1 \\times 2^n$ millimetres, where $n$ is the number of folds.

> This is exponential growth. Ten doublings is about a thousand times.

Real paper gives up after a handful of folds. Debts, rumours and germs can double too, and they don’t stop when it gets silly.`,
      },
    },
    {
      ask: 'Why didn’t I see that coming?',
      lead: 'Count your folds as you go. It’s hard to believe until you’ve done it.',
      say: 'Because we picture growth as a straight line: a bit more, then the same bit again. Doubling hides for ages and then does nearly everything at the end. The very last fold adds about 220,000 km on its own, more than half the way to the Moon.',
    },
  ],
  quiz: {
    ask: 'Quiz me on this',
    lead: 'Doubling fools nearly everyone once. Want to see if it fools you twice?',
    say: 'Lilies on a pond double every day. On day 30 they cover it all. When was the pond half covered?',
    options: [
      { text: 'Day 15', say: 'That’s what everybody’s brain says first, because halfway feels like half. But they double every day. Start at day 30 and step back one.' },
      { text: 'Day 20', say: 'You’ve spotted that it’s late, good. Go later. On day 20 less than a thousandth of the pond is covered.' },
      { text: 'Day 29', say: 'Yes. One more doubling finishes the job. For most of the month the pond looked almost empty, which is what makes doubling so easy to miss.', correct: true },
    ],
  },
};
