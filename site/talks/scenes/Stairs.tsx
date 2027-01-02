'use client';

import { useState } from 'react';
import { Back, Figure, Hint, Touch } from './parts';
import { World } from './World';

const BEAT = 5;
const PRICES = [2250, 2000, 1800, 1600, 1400, 1200, 1000, 800, 600, 400];

export const Stairs = () => {
  const [bowls, setBowls] = useState(10);
  const isLast = bowls === 1;

  return (
    <World name="stairs" zoom={1.14} count={9 * BEAT + 1} frame={(10 - bowls) * BEAT} label={`Ten people on a staircase. The ${bowls} highest have a bowl of tomatoes`}>
      <Touch label={isLast ? 'Start again' : 'Take a bowl away'} onTouch={() => setBowls(isLast ? 10 : bowls - 1)} />
      <Figure side="left" value={bowls} unit={isLast ? 'bowl' : 'bowls'} name="at the market" />
      <Figure side="right" value={PRICES[bowls - 1]} unit="naira" name="the price" />
      <Hint>{isLast ? 'Tap to start again' : bowls === 10 ? 'Tap to take a bowl away' : ''}</Hint>
      {bowls < 10 && !isLast && <Back onBack={() => setBowls(bowls + 1)}>Put one back</Back>}
    </World>
  );
};

export const Feast = () => {
  const [isRich, setIsRich] = useState(false);

  return (
    <World name="feast" zoom={1.18} count={14} frame={isRich ? 13 : 0} label={isRich ? 'Every step has grown taller. The same four people have the bowls' : 'Ten people on a staircase. The four highest have a bowl of tomatoes'}>
      <Touch label={isRich ? 'Take the money back' : 'Give everyone more money'} onTouch={() => setIsRich(!isRich)} />
      <Figure side="left" value={4} unit="bowls" name="still only" />
      <Figure side="right" value={isRich ? 2400 : 1600} unit="naira" name="the price" />
      <Hint>{isRich ? 'Tap to go back' : 'Tap to pay everyone'}</Hint>
    </World>
  );
};
