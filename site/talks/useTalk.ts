import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type ChatMessage, type PulseWindow, WindowType } from '@/app/pulse/types';
import { findClosest, isOnward, isUnsure } from './match';
import type { Talk } from './types';

const ASIDES = [
  'I don’t have that one here. This page only knows a few things. [Get EdBox](/#run) and you can ask me anything.',
  'That’s outside what I’ve got on this page too.',
  'Not that one either, sorry.',
];
const PAUSE = { think: 900, word: 28, draw: 1300 };

const wait = (time: number) => new Promise((resolve) => setTimeout(resolve, time));
type Links = NonNullable<ChatMessage['attachments']>;

const createId = () => crypto.randomUUID();
const opening = ({ turns }: Talk) => turns[0].ask;

export const useTalk = (talk: Talk, others: Talk[], onLeave: (talk: Talk) => void) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [boards, setBoards] = useState<PulseWindow[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [isThinking, setIsThinking] = useState(false);
  const [isDrawing, setIsDrawing] = useState(false);
  const [asked, setAsked] = useState<string[]>([]);
  const [missed, setMissed] = useState<string[]>([]);
  const [stage, setStage] = useState<'talk' | 'quiz' | 'done'>('talk');
  const everyBoard = useRef(new Map<string, PulseWindow>());
  const busy = useRef(false);
  const run = useRef(0);
  const strays = useRef(0);
  const linksFor = useRef(new Map<string, Links>());

  const { turns, quiz } = talk;
  const choices = useMemo(() => {
    if (stage === 'quiz') return quiz.options.map(({ text }) => text).filter((text) => !missed.includes(text));
    if (stage === 'done') return others.map(opening);
    return [...turns.map(({ ask }) => ask).filter((text) => !asked.includes(text)), quiz.ask];
  }, [stage, quiz, missed, others, turns, asked]);

  const lead = stage === 'quiz' ? quiz.say : stage === 'done' ? 'Pick another one.' : turns.find(({ ask }) => !asked.includes(ask))?.lead ?? quiz.lead;

  const say = useCallback(async (text: string, isStale: () => boolean) => {
    const id = createId();
    const words = text.split(/(?<=\s)/);
    setMessages((list) => [...list, { id, role: 'model', text: words[0], timestamp: Date.now() }]);
    for (let count = 2; count <= words.length; count++) {
      await wait(PAUSE.word);
      if (isStale()) return id;
      setMessages((list) => list.map((message) => message.id === id ? { ...message, text: words.slice(0, count).join('') } : message));
    }
    return id;
  }, []);

  const open = (type: WindowType, title: string, data: PulseWindow['data']) => {
    const board: PulseWindow = { id: createId(), type, title, data, x: 0, y: 0, width: 0, height: 0, zIndex: 0 };
    everyBoard.current.set(board.id, board);
    setBoards((list) => [...list, board]);
    return { type: 'widget-link' as const, widgetId: board.id, label: title };
  };

  const ask = async (typed: string) => {
    if (!typed.trim() || busy.current) return;
    const text = findClosest(typed, choices) ?? (isOnward(typed) && stage !== 'quiz' ? choices[0] : undefined) ?? findClosest(typed, [...asked, ...others.map(opening)]);
    const other = others.find((item) => opening(item) === text);
    if (other) return onLeave(other);

    busy.current = true;
    const mine = run.current;
    const isStale = () => run.current !== mine;
    const turn = turns.find((item) => item.ask === text);
    const option = quiz.options.find((item) => item.text === text);
    const following = turns.filter((item) => item.ask !== text && !asked.includes(item.ask))[0]?.lead ?? quiz.lead;

    setMessages((list) => [...list, { id: createId(), role: 'user', text: typed.trim(), timestamp: Date.now() }]);
    setIsThinking(true);
    await wait(PAUSE.think);
    if (isStale()) return;

    if (turn && asked.includes(turn.ask)) {
      const id = await say('We’ve done that one. Have another look if you like.', isStale);
      if (isStale()) return;
      const links = linksFor.current.get(turn.ask);
      setMessages((list) => list.map((message) => message.id === id ? { ...message, attachments: links } : message));
    } else if (turn) {
      const id = await say(turn.say, isStale);
      if (isStale()) return;
      const links: Links = [];
      if (turn.scene) {
        setIsDrawing(true);
        await wait(PAUSE.draw);
        if (isStale()) return;
        const link = open(WindowType.CUSTOM_GENERATED, turn.sceneTitle ?? 'Activity', { scene: turn.scene });
        setActiveId(link.widgetId);
        links.push(link);
        setIsDrawing(false);
      }
      if (turn.lesson) {
        const link = open(WindowType.BLACKBOARD, turn.lesson.title, { content: turn.lesson.content });
        if (!turn.scene) setActiveId(link.widgetId);
        links.push(link);
      }
      if (links.length) linksFor.current.set(turn.ask, links);
      if (links.length) setMessages((list) => list.map((message) => message.id === id ? { ...message, attachments: links } : message));
      setAsked((list) => [...list, turn.ask]);
      await wait(PAUSE.think);
      if (isStale()) return;
      await say(following, isStale);
    } else if (option) {
      await say(option.correct ? `${option.say}\n\nWhat next?` : option.say, isStale);
      if (isStale()) return;
      if (option.correct) setStage('done');
      else setMissed((list) => [...list, option.text]);
    } else if (text === quiz.ask) {
      await say(quiz.say, isStale);
      if (isStale()) return;
      setStage('quiz');
    } else {
      const aside = isUnsure(typed) && stage === 'quiz' ? 'That’s fine, have a guess. A wrong one gets you a hint.' : ASIDES[Math.min(strays.current++, ASIDES.length - 1)];
      await say(`${aside}\n\n${stage === 'done' ? '' : 'Back to where we were. '}${lead}`, isStale);
    }
    if (isStale()) return;
    setIsThinking(false);
    busy.current = false;
  };

  const askRef = useRef(ask);
  useEffect(() => { askRef.current = ask; });

  useEffect(() => {
    askRef.current(opening(talk));
    return () => {
      run.current += 1;
      busy.current = false;
      setMessages([]);
      setBoards([]);
    };
  }, [talk]);

  const close = (id: string) => {
    const next = boards.filter((board) => board.id !== id);
    setBoards(next);
    if (id === activeId) setActiveId(next.at(-1)?.id ?? null);
  };

  const select = (id: string) => {
    const board = everyBoard.current.get(id);
    if (board && !boards.some((item) => item.id === id)) setBoards((list) => [...list, board]);
    setActiveId(id);
  };

  return {
    messages, boards, activeId, isThinking, isDrawing, choices, ask, close, select,
    update: (id: string, data: Record<string, unknown>) => setBoards((list) => list.map((board) => board.id === id ? { ...board, data: { ...board.data, ...data } } : board)),
  };
};
