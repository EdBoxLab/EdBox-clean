import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import { runJob, SignedOut } from '@/lib/jobs';
import { WIDGET_CONFIGS } from './constants';
import { liveGenieService } from './services/live';
import { upsertSessionProgress } from './services/widget-persistence';
import { type ChatMessage, type PulseWindow, WindowType } from './types';

type WidgetData = NonNullable<PulseWindow['data']>;
type ToolArgs = Record<string, any>;

const REAL_BOARDS = new Set([WindowType.BLACKBOARD, WindowType.SMART_BOARD, WindowType.CODE_EDITOR, WindowType.NOTE_WRITER, WindowType.NEURON_VISUALIZER, WindowType.SKILL_GRAPH, WindowType.SKILL_SESSION, WindowType.STUDY_KIT]);
const STORAGE_KEY = 'pulse_session_v2';
const LEARNING_LINKS: Record<string, (params: URLSearchParams) => [WindowType, WidgetData]> = {
  STUDY_KIT: (params) => [WindowType.STUDY_KIT, { kitId: params.get('id') }],
  SKILL_SESSION: (params) => [WindowType.SKILL_SESSION, { skillId: params.get('skillId'), graphId: params.get('graphId') }],
  COURSE: (params) => [WindowType.SKILL_GRAPH, { graphId: params.get('id') }],
  SKILL_GRAPH: (params) => [WindowType.SKILL_GRAPH, { graphId: params.get('id') }],
  NOTE: (params) => [WindowType.NOTE_WRITER, { noteId: params.get('id') }],
};

const createMessage = (role: ChatMessage['role'], text: string): ChatMessage =>
  ({ id: crypto.randomUUID(), role, text, timestamp: Date.now() });

const createBoard = (type: WindowType, data: WidgetData = {}, title?: string): PulseWindow => ({
  id: crypto.randomUUID(),
  type,
  title: title || WIDGET_CONFIGS[type]?.defaultTitle || 'Activity',
  x: 0, y: 0, width: 0, height: 0, zIndex: 0,
  data,
});

const parseData = (value: unknown): WidgetData => {
  if (value && typeof value === 'object') return value as WidgetData;
  try { return JSON.parse(String(value || '{}')); } catch { return {}; }
};

const toLesson = (data: WidgetData): WidgetData => {
  const content = data.content ?? data.text ?? data.markdown;
  return content ? { ...data, content } : data;
};

interface Part {
  kind: 'say' | 'lesson' | 'edit' | 'code' | 'output' | 'activity' | 'learned';
  title?: string;
  text: string;
  done: boolean;
}

export interface SavedChat {
  id: string;
  title: string;
  updated_at: string;
}

const CHATS = '/api/genie-chats';

const saveChat = (id: string, messages: ChatMessage[], boards: PulseWindow[]) => fetch(`${CHATS}/${id}`, {
  method: 'PUT',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ messages, boards }),
}).then((response) => response.ok).catch(() => false);

const isLessonBoard = (type: WindowType) => type === WindowType.BLACKBOARD || type === WindowType.SMART_BOARD;

export const usePulse = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [boards, setBoards] = useState<PulseWindow[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [isThinking, setIsThinking] = useState(false);
  const [isDrawing, setIsDrawing] = useState(false);
  const [live, setLive] = useState<'off' | 'on' | 'paused'>('off');
  const [isRestored, setIsRestored] = useState(false);
  const [chats, setChats] = useState<SavedChat[] | null>(null);
  const [historyError, setHistoryError] = useState('');
  const messagesRef = useRef(messages);
  const sessionId = useRef('');
  const userId = useRef<string | null>(null);
  const boardsRef = useRef(boards);
  const activeRef = useRef(activeId);
  const hasStarted = useRef(false);
  const asking = useRef<AbortController | null>(null);

  const commit = useCallback((next: PulseWindow[], nextActive = activeRef.current) => {
    boardsRef.current = next;
    activeRef.current = next.some(({ id }) => id === nextActive) ? nextActive : next.at(-1)?.id ?? null;
    setBoards(next);
    setActiveId(activeRef.current);
  }, []);

  const openBoard = useCallback((type: WindowType, data?: WidgetData, title?: string, isBehind = false) => {
    const board = createBoard(type, data, title);
    commit([...boardsRef.current, board], isBehind ? activeRef.current : board.id);
    return board.id;
  }, [commit]);

  const closeBoard = useCallback((id: string) => commit(boardsRef.current.filter((board) => board.id !== id)), [commit]);
  const selectBoard = useCallback((id: string) => commit(boardsRef.current, id), [commit]);
  const updateBoard = useCallback((id: string, data: WidgetData) => {
    commit(boardsRef.current.map((board) => board.id === id ? { ...board, data: { ...board.data, ...data } } : board));
  }, [commit]);

  const findBoard = (type?: string) => {
    const matches = (board: PulseWindow) => !type || type === 'ANY' || board.type === type
      || (isLessonBoard(type as WindowType) && isLessonBoard(board.type));
    const active = boardsRef.current.find(({ id }) => id === activeRef.current);
    return active && matches(active) ? active : boardsRef.current.findLast(matches);
  };

  const saveProgress = ({ action, topic, next_stage, signal, confidence, summary }: ToolArgs) => {
    const { skillId, graphId } = findBoard(WindowType.SKILL_SESSION)?.data ?? {};
    if (!userId.current || !skillId || !graphId) return;
    upsertSessionProgress({
      user_id: userId.current,
      skill_id: skillId,
      graph_id: graphId,
      conversation_summary: summary || '',
      ...(action === 'topic_covered' && topic && { topics_covered: [topic] }),
      ...(action === 'advance_stage' && next_stage && { current_stage: next_stage }),
      ...(action === 'mastery_signal' && { mastery_signals: { [signal || 'general']: confidence || 0.5 } }),
    });
  };

  const runTool = (name: string, args: ToolArgs) => {
    switch (name) {
      case 'create_custom_widget':
        return openBoard(WindowType.CUSTOM_GENERATED, { code: args.react_code }, args.title);
      case 'deploy_widget': {
        const type = args.widget_type as WindowType;
        if (!REAL_BOARDS.has(type)) return;
        const data = isLessonBoard(type) ? toLesson(parseData(args.data_json)) : parseData(args.data_json);
        return openBoard(type, data, data.title);
      }
      case 'update_widget': {
        const board = findBoard(args.target_type);
        const data = parseData(args.data_json);
        const isLesson = board ? isLessonBoard(board.type) : isLessonBoard(args.target_type) || !!toLesson(data).content;
        if (board) return updateBoard(board.id, isLesson ? toLesson(data) : data);
        return isLesson ? openBoard(WindowType.BLACKBOARD, toLesson(data)) : undefined;
      }
      case 'close_widget': {
        const target = String(args.target ?? '').toLowerCase();
        const board = boardsRef.current.findLast(({ id, type, title }) =>
          id === args.target || type.toLowerCase().includes(target) || title.toLowerCase().includes(target));
        return board && closeBoard(board.id);
      }
      case 'write_code':
      case 'update_code': {
        const board = findBoard(WindowType.CODE_EDITOR);
        const data = { code: args.code, files: undefined, language: args.language };
        return board ? updateBoard(board.id, data) : openBoard(WindowType.CODE_EDITOR, data);
      }
      case 'run_code': {
        const board = findBoard(WindowType.CODE_EDITOR);
        return board && updateBoard(board.id, { executionTrigger: (board.data?.executionTrigger || 0) + 1 });
      }
      case 'update_skill_progress':
        return saveProgress(args);
    }
  };

  const createReply = () => {
    const replyId = crypto.randomUUID();
    const opened = new Map<number, string>();
    const finished = new Set<number>();
    const before = new Map<string, WidgetData | undefined>();
    let hasActivity = false;

    const write = (index: number, part: Part) => {
      const known = opened.get(index);
      if (known) return updateBoard(known, { content: part.text });
      const current = part.kind === 'edit' ? findBoard(WindowType.BLACKBOARD) : undefined;
      if (current) {
        before.set(current.id, current.data);
        updateBoard(current.id, { content: part.text });
        selectBoard(current.id);
        opened.set(index, current.id);
      } else {
        opened.set(index, openBoard(WindowType.BLACKBOARD, { content: part.text }, part.title, hasActivity));
      }
    };

    const finish = ({ kind, title, text }: Part) => {
      if (kind === 'code') {
        const language = title?.toLowerCase();
        const editor = findBoard(WindowType.CODE_EDITOR);
        const data = { code: text, files: undefined, language, logs: undefined };
        if (editor) updateBoard(editor.id, data);
        else openBoard(WindowType.CODE_EDITOR, data);
      }
      if (kind === 'output') {
        const editor = findBoard(WindowType.CODE_EDITOR);
        if (editor) updateBoard(editor.id, { logs: text.split('\n') });
      }
      if (kind === 'activity') {
        hasActivity = true;
        openBoard(WindowType.CUSTOM_GENERATED, { code: text }, title);
      }
      if (kind === 'learned') {
        try { saveProgress(JSON.parse(text)); } catch { return; }
      }
    };

    return {
      show: (parts: Part[]) => parts.forEach((part, index) => {
        if (!part.text) return;
        if (part.kind === 'say') {
          setMessages((list) => list.some(({ id }) => id === replyId)
            ? list.map((message) => message.id === replyId ? { ...message, text: part.text } : message)
            : [...list, { ...createMessage('model', part.text), id: replyId }]);
        } else if (part.kind === 'lesson' || part.kind === 'edit') {
          write(index, part);
        } else if (part.done && !finished.has(index)) {
          finished.add(index);
          finish(part);
        }
      }),
      undo: () => before.forEach((data, id) => updateBoard(id, { content: data?.content })),
    };
  };

  const stopAsking = () => {
    asking.current?.abort();
    asking.current = null;
    setIsThinking(false);
    setIsDrawing(false);
  };

  const ask = async (text: string, visibleText = text, run?: { code: string; language: string }) => {
    if (!text.trim() || isThinking) return;
    const earlier = messagesRef.current.map(({ role, text: said }) => ({ role, text: said }));
    const pages = boardsRef.current.map(({ id, type, title, data }) => ({ type, title, active: id === activeRef.current, data: { ...data, imageData: undefined } }));
    const controller = new AbortController();
    asking.current = controller;
    setMessages((list) => [...list, createMessage('user', visibleText)]);
    setIsThinking(true);

    const reply = createReply();
    const isCurrent = () => asking.current === controller;
    const show = ({ parts }: { parts: Part[] }) => {
      if (!isCurrent()) return;
      setIsDrawing(parts.some(({ kind, done }) => kind === 'activity' && !done));
      reply.show(parts);
    };
    try {
      show(await runJob<{ parts: Part[] }, { parts: Part[] }>('/api/genie', { message: text, earlier, pages, run }, show, controller.signal));
    } catch (error) {
      if (!isCurrent()) return;
      reply.undo();
      const reason = error instanceof SignedOut ? 'You’ve been signed out. Sign in again to carry on.' : (error as Error).message;
      setMessages((list) => [...list, createMessage('system', reason)]);
    } finally {
      if (isCurrent()) {
        setIsThinking(false);
        setIsDrawing(false);
      }
    }
  };

  const runCode = (code: string, language: string) => ask('Run my code', 'Run my code', { code, language });

  const toggleLive = async () => {
    if (live !== 'off') {
      liveGenieService.disconnect();
      setLive('off');
      return;
    }
    setLive('on');
    await liveGenieService.connect({
      onToolCall: runTool,
      onAudioActivity: () => undefined,
      onTranscription: (text, role) => setMessages((list) => {
        const last = list.at(-1);
        return last?.role === role && last.text === text ? list : [...list, createMessage(role, text)];
      }),
      onError: () => {
        setLive('off');
        setMessages((list) => [...list, createMessage('system', 'Voice isn’t available right now. You can keep typing.')]);
      },
    });
  };

  const keepCurrent = async () => {
    if (messagesRef.current.length || boardsRef.current.length) await saveChat(sessionId.current, messagesRef.current, boardsRef.current);
  };

  const loadChats = useCallback(async () => {
    setHistoryError('');
    try {
      const response = await fetch(CHATS);
      if (!response.ok) throw new Error();
      setChats((await response.json()).chats);
    } catch {
      setHistoryError('We couldn’t load your chats. Try again in a moment.');
    }
  }, []);

  const startOver = async () => {
    if (live !== 'off') toggleLive();
    stopAsking();
    const saving = keepCurrent();
    sessionId.current = crypto.randomUUID();
    setMessages([]);
    commit([]);
    await saving;
    loadChats();
  };

  const openChat = async (id: string) => {
    if (id === sessionId.current) return true;
    setHistoryError('');
    if (live !== 'off') toggleLive();
    stopAsking();
    await keepCurrent();
    const chat = await fetch(`${CHATS}/${id}`).then(async (response) => response.ok ? (await response.json()).chat : null).catch(() => null);
    if (!chat) {
      setHistoryError('We couldn’t open that chat. Try again.');
      return false;
    }
    sessionId.current = id;
    setMessages(chat.messages ?? []);
    commit(chat.boards ?? []);
    return true;
  };

  const deleteChat = async (id: string) => {
    const response = await fetch(`${CHATS}/${id}`, { method: 'DELETE' }).catch(() => null);
    if (!response?.ok && response?.status !== 404) return setHistoryError('That chat wasn’t deleted. Try again.');
    setChats((list) => list?.filter((chat) => chat.id !== id) ?? null);
    if (id !== sessionId.current) return;
    stopAsking();
    sessionId.current = crypto.randomUUID();
    setMessages([]);
    commit([]);
  };

  useEffect(() => {
    if (hasStarted.current) return;
    hasStarted.current = true;
    supabase.auth.getUser().then(({ data }: { data: { user: { id: string } | null } }) => { userId.current = data.user?.id ?? null; });

    const params = new URLSearchParams(window.location.search);
    const question = params.get('ask');
    const link = LEARNING_LINKS[params.get('type') ?? '']?.(params);
    sessionId.current = crypto.randomUUID();
    if (question || link) window.history.replaceState({}, '', window.location.pathname);

    if (question) {
      ask(question);
    } else if (link) {
      openBoard(...link, params.get('skillTitle') ?? undefined);
    } else {
      try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
        if (saved.sessionId) sessionId.current = saved.sessionId;
        const restored: ChatMessage[] = saved.messages ?? [];
        setMessages(restored.at(-1)?.role === 'user'
          ? [...restored, createMessage('system', 'That answer was interrupted. Ask again to continue.')]
          : restored);
        commit(saved.boards ?? [], saved.activeId);
      } catch {
        localStorage.removeItem(STORAGE_KEY);
      }
    }
    setIsRestored(true);
  }, []);

  useEffect(() => {
    if (!isRestored) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ sessionId: sessionId.current, messages, boards, activeId }));
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, [isRestored, messages, boards, activeId]);

  useEffect(() => { messagesRef.current = messages; }, [messages]);

  useEffect(() => {
    if (!isRestored || isThinking || !(messages.length || boards.length)) return;
    const id = sessionId.current;
    const timer = setTimeout(() => saveChat(id, messages, boards), 1200);
    return () => clearTimeout(timer);
  }, [isRestored, isThinking, messages, boards]);

  useEffect(() => { loadChats(); }, [loadChats]);

  useEffect(() => () => {
    asking.current?.abort();
    liveGenieService.disconnect();
  }, []);

  return { messages, boards, activeId, isThinking, isDrawing, live, ask, runCode, openBoard, closeBoard, selectBoard, updateBoard, toggleLive, startOver, chats, historyError, currentChat: sessionId.current, loadChats, openChat, deleteChat };
};
