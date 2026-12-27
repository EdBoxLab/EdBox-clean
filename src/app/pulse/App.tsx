'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Code, GraduationCap, NotebookPen, Pencil, Plus, SquarePen } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Board } from './components/Board';
import { Conversation } from './components/Conversation';
import SkillPickerModal from './components/Widgets/SkillPickerModal';
import { WindowType } from './types';
import { usePulse } from './usePulse';

const TOOLS = [
  { label: 'Whiteboard', icon: Pencil, type: WindowType.SMART_BOARD },
  { label: 'Notes', icon: NotebookPen, type: WindowType.NOTE_WRITER },
  { label: 'Code editor', icon: Code, type: WindowType.CODE_EDITOR },
];

const App = () => {
  const pulse = usePulse();
  const [view, setView] = useState<'chat' | 'board'>('chat');
  const [isPicking, setIsPicking] = useState(false);
  const hasBoard = pulse.boards.length > 0;

  useEffect(() => {
    setView(pulse.boards.length ? 'board' : 'chat');
  }, [pulse.boards.length]);

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border bg-card px-2 sm:px-4">
        <Link href="/dashboard" className="flex h-10 items-center gap-2 rounded-lg px-2.5 text-[15px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
          <ArrowLeft size={18} aria-hidden /> Home
        </Link>

        {hasBoard && (
          <div className="mx-auto flex rounded-xl bg-muted p-1 md:hidden">
            {(['chat', 'board'] as const).map((option) => (
              <button
                key={option}
                onClick={() => setView(option)}
                aria-pressed={view === option}
                className={`h-9 rounded-lg px-4 text-sm font-semibold ${view === option ? 'bg-card shadow-sm' : 'text-muted-foreground'}`}
              >
                {option === 'chat' ? 'Chat' : 'Lesson'}
              </button>
            ))}
          </div>
        )}

        <div className={`${hasBoard ? 'md:ml-auto' : 'ml-auto'} flex gap-1`}>
          <DropdownMenu>
            <DropdownMenuTrigger className="flex h-10 items-center gap-2 rounded-lg px-2.5 text-[15px] font-medium transition-colors hover:bg-muted" aria-label="Open a tool">
              <Plus size={18} aria-hidden /> <span className="hidden sm:inline">Open a tool</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52 rounded-xl p-1.5">
              {TOOLS.map(({ label, icon: Icon, type }) => (
                <DropdownMenuItem key={type} onClick={() => pulse.openBoard(type, {}, label)} className="h-10 gap-3 rounded-lg text-[15px]">
                  <Icon size={18} aria-hidden /> {label}
                </DropdownMenuItem>
              ))}
              <DropdownMenuItem onClick={() => setIsPicking(true)} className="h-10 gap-3 rounded-lg text-[15px]">
                <GraduationCap size={18} aria-hidden /> My courses
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          {(hasBoard || pulse.messages.length > 0) && (
            <button onClick={pulse.startOver} aria-label="New lesson" className="flex h-10 items-center gap-2 rounded-lg px-2.5 text-[15px] font-medium transition-colors hover:bg-muted">
              <SquarePen size={18} aria-hidden /> <span className="hidden sm:inline">New lesson</span>
            </button>
          )}
        </div>
      </header>

      <main className="flex min-h-0 flex-1">
        <section aria-label="Chat with Genie" className={`min-w-0 ${hasBoard ? `w-full border-r border-border md:block md:w-[380px] md:shrink-0 xl:w-[430px] ${view === 'chat' ? '' : 'hidden'}` : 'flex-1'}`}>
          <Conversation
            messages={pulse.messages}
            isThinking={pulse.isThinking}
            live={pulse.live}
            hasBoard={hasBoard}
            onAsk={pulse.ask}
            onToggleLive={pulse.toggleLive}
          />
        </section>
        {hasBoard && (
          <section aria-label="Lesson" className={`min-w-0 flex-1 animate-in fade-in duration-300 md:block ${view === 'board' ? '' : 'hidden'}`}>
            <Board
              boards={pulse.boards}
              activeId={pulse.activeId}
              onSelect={pulse.selectBoard}
              onClose={pulse.closeBoard}
              onUpdate={pulse.updateBoard}
              onRunCode={pulse.runCode}
              onAsk={pulse.ask}
            />
          </section>
        )}
      </main>

      {isPicking && (
        <SkillPickerModal
          onClose={() => setIsPicking(false)}
          onOpenWidget={(type, data) => { pulse.openBoard(type, data); setIsPicking(false); }}
        />
      )}
    </div>
  );
};

export default App;
