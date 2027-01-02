'use client';

import { useEffect, useState } from 'react';
import { Figure, Hint, Touch } from './parts';
import { World } from './World';

const FRAMES = 16;
const REST = 68;
const SPRINT = 186;

export const Heart = () => {
  const [effort, setEffort] = useState(0);
  const [isRunning, setIsRunning] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setEffort((now) => Math.max(0, Math.min(1, now + (isRunning ? 0.045 : -0.022)))), 100);
    return () => clearInterval(timer);
  }, [isRunning]);

  const beats = Math.round(REST + effort * (SPRINT - REST));
  const litres = 5 + effort * 15;

  return (
    <World name="heart" zoom={1.2} count={FRAMES} frame={0} loop={[0, FRAMES]} pace={beats / 60 * FRAMES} label={`A heart beating ${beats} times a minute, moving blood through the lungs and a muscle`}>
      <Touch label="Hold to run" onHold={setIsRunning} />
      <Figure side="left" value={beats} unit="beats a minute" name="your heart" />
      <Figure side="right" value={Math.round(litres)} unit="litres a minute" name="blood moved" />
      <Hint>{isRunning ? effort > 0.9 ? 'Flat out. Let go' : 'Running' : effort > 0.05 ? 'Catching your breath' : 'Press and hold to run'}</Hint>
    </World>
  );
};
