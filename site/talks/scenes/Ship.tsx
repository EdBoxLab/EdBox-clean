'use client';

import { useState } from 'react';
import { Back, Figure, Hint, Touch } from './parts';
import { World } from './World';

const BOXES = 10;
const BEAT = 5;
const SUNK = BOXES * BEAT + 18;
const EMPTY = 3000;
const MOST = 12_500;

export const Ship = () => {
  const [boxes, setBoxes] = useState(0);
  const weight = EMPTY + boxes * 1000;
  const isSunk = boxes === BOXES;

  return (
    <World name="ship" count={SUNK + 1} frame={isSunk ? SUNK : boxes * BEAT} label={isSunk ? 'The ship has sunk to the sea floor' : `A cargo ship floating with ${boxes} boxes aboard`}>
      <Touch label={isSunk ? 'Start again' : 'Load the next box'} onTouch={() => setBoxes(isSunk ? 0 : boxes + 1)} />
      <Figure side="left" value={weight} unit="tonnes" name="the ship weighs" />
      <Figure side="right" value={Math.min(weight, MOST)} unit="tonnes" name={isSunk ? 'hull can move' : 'sea it has moved'} isWrong={isSunk} />
      <Hint>{isSunk ? 'Tap to raise it' : boxes === 0 ? 'Tap to load a box' : boxes === BOXES - 1 ? 'One more?' : ''}</Hint>
      {boxes > 0 && !isSunk && <Back onBack={() => setBoxes(boxes - 1)}>Take one off</Back>}
    </World>
  );
};
