'use client';

import { useState } from 'react';
import { Back, Figure, Hint, Touch } from './parts';
import { World } from './World';

const LOOP = 20;
const PACE = [20, 14, 8, 1];
const SHARE = [100, 67, 33, 0];

export const Cables = () => {
  const [cut, setCut] = useState(0);
  const isDead = cut === 3;

  return (
    <World name="cables" count={LOOP * 3 + 1} frame={cut * LOOP} loop={isDead ? undefined : [cut * LOOP, LOOP]} pace={PACE[cut]} label={`Pieces of a message crossing the sea on ${3 - cut} cables`}>
      <Touch label={isDead ? 'Mend them all' : 'Cut a cable'} onTouch={() => setCut(isDead ? 0 : cut + 1)} />
      <Figure side="left" value={3 - cut} unit={cut === 2 ? 'cable left' : 'cables left'} name="Lagos to London" />
      <Figure side="right" value={SHARE[cut]} unit="%" name="room left" isWrong={isDead} />
      <Hint>{isDead ? 'Nothing gets across. Tap to mend' : cut === 0 ? 'Tap to cut a cable' : cut === 2 ? 'Still getting there, slowly' : 'They go round'}</Hint>
      {cut > 0 && !isDead && <Back onBack={() => setCut(cut - 1)}>Mend one</Back>}
    </World>
  );
};
