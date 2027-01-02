import fs from 'fs';
import path from 'path';
import { TALKS } from './index';

const scenes = fs.readFileSync(path.join(__dirname, 'scenes/index.ts'), 'utf8');

describe.each(TALKS.map((talk) => [talk.slug, talk] as const))('%s', (_, { turns, quiz }) => {
  it('opens with something to play with and a lesson', () => {
    expect(turns[0].scene).toBeTruthy();
    expect(turns[0].lesson).toBeTruthy();
  });

  it('always leads into what to tap next', () => {
    turns.slice(1).forEach(({ lead }) => expect(lead).toBeTruthy());
    expect(quiz.lead).toBeTruthy();
  });

  it('only opens scenes that exist', () => {
    turns.forEach(({ scene, sceneTitle }) => {
      if (!scene) return;
      expect(scenes).toContain(`${scene}:`);
      expect(sceneTitle).toBeTruthy();
    });
  });

  it('has one right answer, and no two buttons the same', () => {
    expect(quiz.options.filter(({ correct }) => correct)).toHaveLength(1);
    const asks = [...turns.map(({ ask }) => ask), quiz.ask, ...quiz.options.map(({ text }) => text)];
    expect(new Set(asks).size).toBe(asks.length);
  });

  it('follows Genie’s writing rules', () => {
    const words = [...turns.flatMap(({ say, lesson }) => [say, lesson?.content ?? '']), quiz.say, ...quiz.options.map(({ say }) => say)].join(' ');
    expect(words).not.toMatch(/—|board|widget/i);
  });
});

it('gives every talk its own address', () => {
  expect(new Set(TALKS.map(({ slug }) => slug)).size).toBe(TALKS.length);
});
