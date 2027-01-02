import type { Talk } from './types';

export const messages: Talk = {
  slug: 'messages',
  turns: [
    {
      ask: 'How does a message cross the sea?',
      say: 'In pieces, along cables on the sea floor. Tap to cut one, and see whether your message still gets there.',
      scene: 'cables',
      sceneTitle: 'Cut a cable',
      lesson: {
        title: 'Chopped up and sent',
        content: `# Chopped up and sent

Send a photo from Lagos to London and your phone turns it into numbers, then cuts it into a thousand or more small pieces called packets.

## Each piece finds its own way

Every piece carries the address it’s going to and its number in the line. Machines called routers pass it along, one hop at a time. To cross the sea it rides as light, inside a glass thread thinner than a hair.

If a cable snaps, the routers send the pieces along another one. That’s slower, because everybody is squeezing into fewer cables.

## The far phone tidies up

Pieces can arrive late, out of order or not at all. The phone sorts them by number and asks again for any that are missing.

> People often picture satellites. Nearly everything between continents goes through cables.`,
      },
    },
    {
      ask: 'What if a piece gets lost?',
      lead: 'Did it still get there? Now think smaller. One single piece goes missing.',
      say: 'The far phone notices the gap in the numbers and asks for that one again. You almost never see it happen, because the whole round trip takes a fraction of a second.',
    },
  ],
  quiz: {
    ask: 'Quiz me on this',
    lead: 'That’s the whole journey. Shall I test you?',
    say: 'An anchor snaps a big sea cable. Messages still arrive, but the internet feels slow for weeks. Why slow?',
    options: [
      { text: 'The same traffic is in fewer cables', say: 'Yes. The pieces take other routes, but everybody else’s pieces are on those routes too. It’s a closed road on a Friday evening.', correct: true },
      { text: 'Messages now go by satellite', say: 'Some might, but satellites carry only a sliver of what cables do. Where does the rest go?' },
      { text: 'Phones send bigger pieces', say: 'The pieces stay the same size. Think about how many roads are left, and who is using them.' },
    ],
  },
};
