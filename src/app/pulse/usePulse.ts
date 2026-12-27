import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import { WIDGET_CONFIGS } from './constants';
import { sendChatMessage } from './services/chat-client';
import { interactionTracker } from './services/interaction-tracker';
import { liveGenieService } from './services/live';
import { upsertSessionProgress } from './services/widget-persistence';
import { type ChatMessage, type PulseWindow, WindowType } from './types';

type WidgetData = NonNullable<PulseWindow['data']>;
type ToolArgs = Record<string, any>;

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

const isLessonBoard = (type: WindowType) => type === WindowType.BLACKBOARD || type === WindowType.SMART_BOARD;

export const usePulse = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [boards, setBoards] = useState<PulseWindow[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [isThinking, setIsThinking] = useState(false);
  const [live, setLive] = useState<'off' | 'on' | 'paused'>('off');
  const [isRestored, setIsRestored] = useState(false);
  const sessionId = useRef('');
  const userId = useRef<string | null>(null);
  const boardsRef = useRef(boards);
  const activeRef = useRef(activeId);
  const hasStarted = useRef(false);

  const commit = useCallback((next: PulseWindow[], nextActive = activeRef.current) => {
    boardsRef.current = next;
    activeRef.current = next.some(({ id }) => id === nextActive) ? nextActive : next.at(-1)?.id ?? null;
    setBoards(next);
    setActiveId(activeRef.current);
  }, []);

  const openBoard = useCallback((type: WindowType, data?: WidgetData, title?: string) => {
    const board = createBoard(type, data, title);
    commit([...boardsRef.current, board], board.id);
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
        if (!Object.values(WindowType).includes(type)) return;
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

  const ask = async (text: string, visibleText: string | null = text) => {
    if (!text.trim() || isThinking) return;
    if (visibleText) setMessages((list) => [...list, createMessage('user', visibleText)]);
    setIsThinking(true);
    interactionTracker.log({ type: 'type', details: `User sent message: ${text.slice(0, 50)}` });

    try {
      const { response, toolCalls = [] } = await sendChatMessage({
        message: text,
        sessionId: sessionId.current,
        currentWindows: boardsRef.current,
        activityContext: interactionTracker.getContextSummary(),
      });
      const known = new Set(boardsRef.current.map(({ id }) => id));
      toolCalls.forEach(({ name, args }) => runTool(name, args));
      const lesson = boardsRef.current.find(({ id, type }) => !known.has(id) && isLessonBoard(type));
      if (lesson) selectBoard(lesson.id);
      if (response) setMessages((list) => [...list, createMessage('model', response)]);
    } catch (error) {
      const reason = error instanceof Error ? error.message : '';
      const isKnown = /limit|too many|sign|unauthorized|used all/i.test(reason);
      setMessages((list) => [...list, createMessage('system', isKnown ? reason : 'Genie couldn’t answer that. Check your connection and ask again.')]);
    } finally {
      setIsThinking(false);
    }
  };

  const runCode = (code: string, language: string, boardId: string) => ask(
    `SYSTEM_COMMAND: Run code in Code Editor (ID: ${boardId}). Language: ${language}\nCode:\n\`\`\`${language}\n${code}\n\`\`\`\nTASK: Analyze, simulate, and update widget logs.`,
    'Run my code'
  );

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

  const startOver = () => {
    if (live !== 'off') toggleLive();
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

  useEffect(() => () => liveGenieService.disconnect(), []);

  return { messages, boards, activeId, isThinking, live, ask, runCode, openBoard, closeBoard, selectBoard, updateBoard, toggleLive, startOver };
};
