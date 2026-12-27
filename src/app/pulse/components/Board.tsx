'use client';

import dynamic from 'next/dynamic';
import { CloseIcon } from '@/components/brand/icons';
import { type PulseWindow, WindowType } from '../types';
import styles from '../pulse.module.css';
import SmartBoard from './Widgets/SmartBoard';

const Loading = () => <div className="m-6 h-40 animate-pulse rounded-2xl bg-muted" />;
const CodeEditor = dynamic(() => import('./Widgets/CodeEditor'), { loading: Loading });
const DynamicWidget = dynamic(() => import('./Widgets/DynamicWidget').then((file) => file.DynamicWidget), { loading: Loading });
const NeuronVisualizer = dynamic(() => import('./Widgets/NeuronVisualizer'), { loading: Loading });
const NoteWriter = dynamic(() => import('./Widgets/NoteWriter'), { loading: Loading });
const PulseStudyKit = dynamic(() => import('./Widgets/PulseStudyKit'), { loading: Loading });
const SkillGraphWidget = dynamic(() => import('./Widgets/SkillGraphWidget'), { loading: Loading });
const SkillSessionWidget = dynamic(() => import('./Widgets/SkillSessionWidget'), { loading: Loading });

interface BoardProps {
  boards: PulseWindow[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onClose: (id: string) => void;
  onUpdate: (id: string, data: Record<string, any>) => void;
  onRunCode: (code: string, language: string, id: string) => void;
  onAsk: (text: string, visibleText?: string) => void;
}

type ContentProps = Pick<BoardProps, 'onUpdate' | 'onRunCode' | 'onAsk'> & { board: PulseWindow };

const toFiles = ({ files, code, language = 'javascript' }: NonNullable<PulseWindow['data']>) =>
  files ?? (code ? [{ id: 'main', name: language === 'python' ? 'main.py' : 'script.js', language, content: code }] : undefined);

const Content = ({ board, onUpdate, onRunCode, onAsk }: ContentProps) => {
  const data = board.data ?? {};
  const update = (changes: Record<string, any>) => onUpdate(board.id, changes);

  switch (board.type) {
    case WindowType.BLACKBOARD:
    case WindowType.SMART_BOARD:
      return <SmartBoard data={data} onUpdate={update} />;
    case WindowType.CUSTOM_GENERATED:
      return <DynamicWidget code={data.code ?? ''} data={data} onUpdate={update} onFix={(error) => onAsk(`The activity "${board.title}" crashed with this error: ${error.slice(0, 300)}. Make it again so that it works.`, 'That didn’t load. Can you make it again?')} />;
    case WindowType.CODE_EDITOR:
      return (
        <CodeEditor
          files={toFiles(data)}
          activeFileId={data.activeFileId}
          logs={data.logs}
          onUpdate={update}
          executionTrigger={data.executionTrigger}
          onRun={(code, language) => onRunCode(code, language, board.id)}
        />
      );
    case WindowType.NOTE_WRITER:
      return <NoteWriter initialText={data.text} onUpdate={(text) => update({ text })} />;
    case WindowType.NEURON_VISUALIZER:
      return <NeuronVisualizer data={data} onUpdate={update} />;
    case WindowType.STUDY_KIT:
      return <PulseStudyKit window={board} />;
    case WindowType.SKILL_GRAPH:
      return <SkillGraphWidget window={board} />;
    case WindowType.SKILL_SESSION:
      return <SkillSessionWidget window={board} onSendGenieMessage={onAsk} />;
    default:
      return null;
  }
};

export const Board = ({ boards, activeId, onSelect, onClose, ...actions }: BoardProps) => {
  const active = boards.find(({ id }) => id === activeId);

  return (
    <section aria-label="Lesson" className={styles.stack}>
      <div role="tablist" aria-label="Pages" className={styles.tabs}>
        {boards.map(({ id, title }) => (
          <div key={id} className={`${styles.tab} ${id === activeId ? styles.on : ''}`}>
            <button role="tab" aria-selected={id === activeId} onClick={() => onSelect(id)} className="h-11 max-w-52 truncate pl-4 pr-1 font-semibold">{title}</button>
            <button onClick={() => onClose(id)} aria-label={`Close ${title}`} className="mr-1.5 grid h-8 w-8 place-items-center rounded-full hover:bg-accent"><CloseIcon size={15} aria-hidden /></button>
          </div>
        ))}
      </div>
      <div role="tabpanel" key={active?.id} className={styles.paper}>
        {active && <Content board={active} {...actions} />}
      </div>
    </section>
  );
};
