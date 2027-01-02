import type { Talk } from './types';

export const ships: Talk = {
  slug: 'ships',
  turns: [
    {
      ask: 'Why does a steel ship float?',
      say: 'Because the sea pushes back. Tap the box on the crane to load it, and watch how deep the ship sits. Keep going until something gives.',
      scene: 'ship',
      sceneTitle: 'Load the ship',
      lesson: {
        title: 'The sea pushes back',
        content: `# The sea pushes back

Press a football under water and it shoves your hand up again. Water does that to everything that gets in. Ships too.

## It pushes with the weight of the water you moved

To sit in the sea, a ship has to shove some water out of the way. The sea pushes up with exactly the weight of the water that got shoved.

Say the ship weighs 3,000 tonnes empty. It sinks until it has moved 3,000 tonnes of sea, and there it stops. Load 1,000 tonnes more and it settles lower, moves another 1,000 tonnes, and stops again.

> This upward push is called buoyancy.

## Until it runs out of hull

This hull can move 12,500 tonnes of sea before water comes over the side. Nine boxes bring it to 12,000. The tenth takes it to 13,000, and there’s no more push to be had.

**Try this:** push an empty bowl down into a sink of water. Feel it push harder the deeper you go.`,
      },
    },
    {
      ask: 'But steel sinks. What if it was just a lump?',
      lead: 'When you’ve sunk it, think about this. Steel on its own goes straight to the bottom.',
      say: 'Same steel, same 3,000 tonnes, squashed solid. Let it go and see how much sea it manages to move.',
      scene: 'lump',
      sceneTitle: 'Drop the lump',
      lesson: {
        title: 'Shape does the work',
        content: `# Shape does the work

A solid lump of 3,000 tonnes of steel is small. It can only ever move about 390 tonnes of sea, however deep it goes. So the sea pushes with 390 tonnes, the steel pulls with 3,000, and down it goes.

Spread the same steel into a wide, hollow hull and it can move thousands of tonnes. Most of what’s below the waterline is air.

People often say ships float because steel is strong, or because they’re big. Neither is the reason. What counts is how much water it can push aside compared with what it weighs.

**Try this:** drop a tight ball of foil into water. Then fold the same foil into a boat.`,
      },
    },
  ],
  quiz: {
    ask: 'Quiz me on this',
    lead: 'So shape does the work. Want to see if it stuck?',
    say: 'A loaded ship sails from the salty sea into a fresh river. Fresh water is lighter. What happens to the ship?',
    options: [
      { text: 'It rides higher', say: 'Lighter water sounds easier to float on, so that’s a fair guess. But the ship still needs the same push. How much of the lighter water must it move to get it?' },
      { text: 'It sits lower', say: 'Yes. Lighter water gives less push for every bucket moved, so the ship sinks a little and moves more buckets. Real ships have marks painted on the side for exactly this.', correct: true },
      { text: 'Nothing changes', say: 'The ship weighs the same, true. But the water doesn’t. What is the push made of?' },
    ],
  },
};
