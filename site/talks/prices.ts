import type { Talk } from './types';

export const prices: Talk = {
  slug: 'prices',
  turns: [
    {
      ask: 'Who decides what tomatoes cost?',
      say: 'Nobody, and everybody. Here are ten people. The higher they stand, the more they’d pay. Tap to take a bowl away, and watch who goes home without.',
      scene: 'stairs',
      sceneTitle: 'Ten people, ten bowls',
      lesson: {
        title: 'Where a price comes from',
        content: `# Where a price comes from

Every buyer has a most they would pay. With ten bowls and ten people, the price has to be low enough for the last person to say yes.

Now heavy rain spoils the crop and only four bowls arrive. At the old price all ten still want one, so the seller can ask for more. They keep asking until only four people say yes.

| Bowls | Price that leaves no one waiting |
| --- | --- |
| 10 | 400 naira |
| 7 | 1,000 naira |
| 4 | 1,600 naira |
| 1 | 2,250 naira |

> This is supply and demand. Supply is the bowls. Demand is the staircase.

People often say the seller sets the price. They can ask for anything. But ask too much and the bowls go soft on the table.

These prices are made up so the sums are easy.`,
      },
    },
    {
      ask: 'What if everybody has more money?',
      lead: 'Seen who goes home without? Now keep the bowls the same and change the people.',
      say: 'Then everybody climbs. But there are still only four bowls. Tap to pay them all half as much again, and watch the price.',
      scene: 'feast',
      sceneTitle: 'Payday',
      lesson: {
        title: 'More money, same tomatoes',
        content: `# More money, same tomatoes

Give all ten people half as much again to spend. Everyone can offer more, so everyone does. The same four people end up with the same four bowls. They only paid more for them.

That’s why prices jump in a festive week, and it’s one way a whole country’s prices can rise: more money chasing the same amount of stuff.

**Think about this:** what would have to change for a fifth person to get a bowl?`,
      },
    },
  ],
  quiz: {
    ask: 'Quiz me on this',
    lead: 'Same bowls, higher price. Ready for a tricky one?',
    say: 'Tomatoes are scarce and dear, so the town bans any price above the old one. What happens next?',
    options: [
      { text: 'Everyone gets some again', say: 'That’s the hope. But count the bowls. Did the ban put any more of them on the table?' },
      { text: 'They sell out early in the day', say: 'Yes. At the old price more people want them than there are bowls, so the front of the queue gets them all. The shortage is still there. It moved from the price to the queue.', correct: true },
      { text: 'Farmers rush to plant more', say: 'They would if the price told them to. What is the price telling them now?' },
    ],
  },
};
