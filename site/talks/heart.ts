import type { Talk } from './types';

export const heart: Talk = {
  slug: 'heart',
  turns: [
    {
      ask: 'Why does my heart race when I run?',
      say: 'Your legs are shouting for oxygen, and blood is how it gets there. Press and hold to run, then let go and watch it calm down.',
      scene: 'heart',
      sceneTitle: 'Hold to run',
      lesson: {
        title: 'Two pumps, one wall',
        content: `# Your heart is two pumps, side by side

It’s about the size of your fist, and a wall runs down the middle.

## One side fetches air

Blood comes back from your body with much of its oxygen used. The right side pushes it to your lungs, just next door, to fill up again. You’re looking at it face to face, so your right is on the left.

## The other side feeds everything

Full of oxygen, the blood drops into the left side, which squeezes hard enough to reach your toes.

Sitting down, your heart moves about 5 litres a minute, which is roughly all the blood you have. In a hard sprint it can move about 20. It does that by beating faster and squeezing out more each time.

> Blood is never blue. We paint it that way so you can see which half is tired. It’s really a darker red.

**Try this:** find your pulse, count for 30 seconds and double it. Then climb some stairs and count again.`,
      },
    },
    {
      ask: 'So what is the lub-dub sound?',
      lead: 'When you’ve got your breath back, put your ear to someone’s chest. You’ll hear it: lub, dub.',
      say: 'Doors shutting. Between the rooms of your heart are little one-way doors, called valves. They close in pairs, one pair and then the other: lub, dub.',
      lesson: {
        title: 'Lub, dub',
        content: `# Lub, dub

Each side of your heart has an upstairs room and a downstairs room. Blood drops from one to the other through a door that only opens one way.

1. The bottom rooms squeeze. Blood tries to go back up, and slams the doors between the rooms. **Lub.**
2. The bottom rooms relax. Blood tries to fall back in from outside, and slams the exit doors. **Dub.**

People often think the sound is the squeeze. Muscle is nearly silent. It’s the doors you hear.`,
      },
    },
  ],
  quiz: {
    ask: 'Quiz me on this',
    lead: 'That’s the whole machine. Shall I test you?',
    say: 'A doctor hears a soft whoosh between the lub and the dub. What could it be?',
    options: [
      { text: 'A door that isn’t shutting fully', say: 'Yes. A little blood slips back through the gap, and that makes the whoosh. Doctors call it a murmur, and many of them are harmless.', correct: true },
      { text: 'The heart beating too fast', say: 'A fast heart makes the same two sounds, only closer together. What could make a new sound between them?' },
      { text: 'Air getting into the blood', say: 'Oxygen crosses over in the lungs, but not as bubbles. Think about what makes the lub and the dub.' },
    ],
  },
};
