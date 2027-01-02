'use client';

import { useState } from 'react';
import { Figure, Hint, Touch } from './parts';
import { World } from './World';

const LAST = 25;

export const Lump = () => {
  const [isDropped, setIsDropped] = useState(false);

  return (
    <World name="lump" count={LAST + 1} frame={isDropped ? LAST : 0} pace={13} label={isDropped ? 'A lump of steel on the sea floor' : 'A lump of steel hanging above the sea'}>
      <Touch label={isDropped ? 'Lift it out' : 'Let it go'} onTouch={() => setIsDropped(!isDropped)} />
      <Figure side="left" value={3000} unit="tonnes" name="the lump weighs" />
      <Figure side="right" value={isDropped ? 390 : 0} unit="tonnes" name="sea it has moved" isWrong={isDropped} />
      <Hint>{isDropped ? 'Tap to lift it out' : 'Tap to let go'}</Hint>
    </World>
  );
};
