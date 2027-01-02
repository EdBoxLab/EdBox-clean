'use client';

import { useState } from 'react';
import { Back, Figure, Hint, Touch } from './parts';
import { World } from './World';

const BEAT = 3;
const NIGHT = 29;
const LAST = 42;

const measure = (fold: number): [number, string] => {
  const metres = 0.0001 * 2 ** fold;
  if (metres < 0.01) return [metres * 1000, 'mm'];
  if (metres < 1) return [metres * 100, 'cm'];
  if (metres < 1000) return [metres, 'metres'];
  return [metres / 1000, 'km'];
};

const compare = (fold: number) => {
  if (fold === 0) return 'Tap to fold it';
  if (fold < 7) return 'Nothing much yet';
  if (fold < 10) return 'Real paper gives up about here';
  if (fold < 14) return 'Taller than a cup of tea';
  if (fold < 15) return 'About as tall as you';
  if (fold < 18) return 'Through the ceiling';
  if (fold < 21) return 'Over the palm trees';
  if (fold < 27) return 'Above the city';
  if (fold < 30) return 'Higher than Everest';
  if (fold < LAST) return 'Out in space';
  return 'You just passed the Moon';
};

export const Folds = () => {
  const [fold, setFold] = useState(0);
  const [height, unit] = measure(fold);
  const isDone = fold === LAST;

  return (
    <World name="folds" count={LAST * BEAT + 1} frame={fold * BEAT} pace={11} nightFrom={NIGHT * BEAT} label={`Paper folded ${fold} times`}>
      <Touch label={isDone ? 'Start again' : 'Fold it again'} onTouch={() => setFold(isDone ? 0 : fold + 1)} />
      <Figure side="left" value={fold} unit={fold === 1 ? 'fold' : 'folds'} name="you’ve made" />
      <Figure side="right" value={height < 10 ? Number(height.toFixed(1)) : Math.round(height)} unit={unit} name="how tall" />
      <Hint>{compare(fold)}</Hint>
      {fold > 0 && !isDone && <Back onBack={() => setFold(Math.min(LAST, fold + 5))}>Fold five times</Back>}
    </World>
  );
};
