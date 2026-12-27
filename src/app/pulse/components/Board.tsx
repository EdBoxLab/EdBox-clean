'use client';

import dynamic from 'next/dynamic';
import { X } from 'lucide-react';
import { type PulseWindow, WindowType } from '../types';
import SmartBoard from './Widgets/SmartBoard';

const Loading = () => <div className="m-6 h-40 animate-pulse rounded-2xl bg-muted" />;
const CodeEditor = dynamic(() => import('./Widgets/CodeEditor'), { loading: Loading });
const DynamicWidget = dynamic(() => import('./Widgets/DynamicWidget').then((file) => file.DynamicWidget), { loading: Loading });
const NeuronVisualizer = dynamic(() => import('./Widgets/NeuronVisualizer'), { loading: Loading });
const NoteWriter = dynamic(() => import('./Widgets/NoteWriter'), { loading: Loading });
const PulseStudyKit = dynamic(() => import('./Widgets/PulseStudyKit'), { loading: Loading });
const SkillGraphWidget = dynamic(() => import('./Widgets/SkillGraphWidget'), { loading: Loading });
const SkillSessionWidget = dynamic(() => import('./Widgets/SkillSessionWidget'), { loading: Loading });
const UniversalWidget = dynamic(() => import('./Widgets/UniversalWidget'), { loading: Loading });

interface BoardProps {
  boards: PulseWindow[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onClose: (id: string) => void;
  onUpdate: (id: string, data: Record<string, any>) => void;
  onRunCode: (code: string, language: string, id: string) => void;
  onAsk: (text: string) => void;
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
      return <DynamicWidget code={data.code ?? ''} data={data} onUpdate={update} />;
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
      return <UniversalWidget type={board.type} data={data} />;
  }
};

export const Board = ({ boards, activeId, onSelect, onClose, ...actions }: BoardProps) => {
  const active = boards.find(({ id }) => id === activeId);

  return (
    <div className="flex h-full flex-col bg-card">
      <div role="tablist" aria-label="Lesson boards" className="flex shrink-0 gap-1 overflow-x-auto border-b border-border px-3 no-scrollbar">
        {boards.map(({ id, title }) => {
          const isActive = id === activeId;
          return (
            <div key={id} className={`flex shrink-0 items-center border-b-2 ${isActive ? 'border-foreground' : 'border-transparent text-muted-foreground'}`}>
              <button role="tab" aria-selected={isActive} onClick={() => onSelect(id)} className="h-12 max-w-48 truncate pl-3 pr-1 text-[15px] font-medium">{title}</button>
              <button onClick={() => onClose(id)} aria-label={`Close ${title}`} className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground">
                <X size={15} aria-hidden />
              </button>
            </div>
          );
        })}
      </div>
      <div role="tabpanel" className="min-h-0 flex-1 overflow-auto">
        {active && <Content key={active.id} board={active} {...actions} />}
      </div>
    </div>
  );
};
