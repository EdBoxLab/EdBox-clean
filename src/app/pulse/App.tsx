'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BackIcon, ChatsIcon, CodeIcon, CourseIcon, NewIcon, NotesIcon, PencilIcon, PlusIcon } from '@/components/brand/icons';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Board } from './components/Board';
import { Conversation } from './components/Conversation';
import { History } from './components/History';
import { Welcome } from './components/Welcome';
import SkillPickerModal from './components/Widgets/SkillPickerModal';
import styles from './pulse.module.css';
import { WindowType } from './types';
import { usePulse } from './usePulse';

const TOOLS = [
  { label: 'Whiteboard', icon: PencilIcon, type: WindowType.SMART_BOARD },
  { label: 'Notes', icon: NotesIcon, type: WindowType.NOTE_WRITER },
  { label: 'Code editor', icon: CodeIcon, type: WindowType.CODE_EDITOR },
];

const App = () => {
  const pulse = usePulse();
  const [view, setView] = useState<'chat' | 'board'>('chat');
  const [isPicking, setIsPicking] = useState(false);
  const [isBrowsing, setIsBrowsing] = useState(false);
  const hasBoard = pulse.boards.length > 0;

  useEffect(() => {
    setView(pulse.boards.length ? 'board' : 'chat');
  }, [pulse.boards.length]);

  const history = isBrowsing && (
    <History
      chats={pulse.chats}
      error={pulse.historyError}
      current={pulse.currentChat}
      onLoad={pulse.loadChats}
      onOpen={pulse.openChat}
      onDelete={pulse.deleteChat}
      onClose={() => setIsBrowsing(false)}
    />
  );

  const picker = isPicking && (
    <SkillPickerModal
      onClose={() => setIsPicking(false)}
      onOpenWidget={(type, data) => { pulse.openBoard(type, data); setIsPicking(false); }}
    />
  );

  if (!hasBoard && !pulse.messages.length && !pulse.isThinking) {
    return (
      <>
        <Welcome
          isThinking={pulse.isThinking}
          live={pulse.live}
          onAsk={pulse.ask}
          onToggleLive={pulse.toggleLive}
          onOpenTool={(type, label) => pulse.openBoard(type, {}, label)}
          onPickCourse={() => setIsPicking(true)}
          chats={pulse.chats ?? []}
          onOpenChat={pulse.openChat}
          onBrowse={() => setIsBrowsing(true)}
        />
        {picker}
        {history}
      </>
    );
  }

  return (
    <div className={styles.room}>
      <header className="flex items-center justify-between gap-2 px-[clamp(8px,1.6vw,28px)] py-3">
        <Link href="/dashboard" className="flex h-11 items-center gap-2 rounded-full px-3 font-semibold transition-colors hover:bg-white">
          <BackIcon size={20} aria-hidden /> <span className="max-sm:sr-only">My island</span>
        </Link>

        {hasBoard && (
          <div role="group" aria-label="What to show" className="flex rounded-[28px_23px_30px_25px] bg-accent p-1 md:hidden">
            {(['chat', 'board'] as const).map((option) => (
              <button key={option} onClick={() => setView(option)} aria-pressed={view === option} className="h-9 rounded-[22px_18px_24px_19px] px-4 font-semibold aria-pressed:bg-foreground aria-pressed:text-white">
                {option === 'chat' ? 'Genie' : 'Lesson'}
              </button>
            ))}
          </div>
        )}

        <div className="flex">
          <button onClick={() => setIsBrowsing(true)} aria-label="Earlier chats" className="flex h-11 items-center gap-2 rounded-full px-3 font-semibold transition-colors hover:bg-white">
            <ChatsIcon size={18} aria-hidden /> <span className="hidden lg:inline">Earlier chats</span>
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger className="flex h-11 items-center gap-2 rounded-full px-3 font-semibold transition-colors hover:bg-white" aria-label="Open a tool">
              <PlusIcon size={18} aria-hidden /> <span className="hidden lg:inline">Open a tool</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52 rounded-xl p-1.5">
              {TOOLS.map(({ label, icon: Icon, type }) => (
                <DropdownMenuItem key={type} onClick={() => pulse.openBoard(type, {}, label)} className="h-10 gap-3 rounded-lg text-[15px]">
                  <Icon size={18} aria-hidden /> {label}
                </DropdownMenuItem>
              ))}
              <DropdownMenuItem onClick={() => setIsPicking(true)} className="h-10 gap-3 rounded-lg text-[15px]">
                <CourseIcon size={18} aria-hidden /> My courses
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <button onClick={pulse.startOver} aria-label="Start something new" className="flex h-11 items-center gap-2 rounded-full px-3 font-semibold transition-colors hover:bg-white">
            <NewIcon size={18} aria-hidden /> <span className="hidden lg:inline">Start something new</span>
          </button>
        </div>
      </header>

      <main className={`${styles.desk} ${hasBoard ? styles.split : ''} ${view === 'board' ? styles.reading : ''}`}>
        <section aria-label="Chat with Genie" className={styles.talk}>
          <Conversation messages={pulse.messages} isThinking={pulse.isThinking} isDrawing={pulse.isDrawing} live={pulse.live} onAsk={pulse.ask} onToggleLive={pulse.toggleLive} />
        </section>
        {hasBoard && (
          <Board
            boards={pulse.boards}
            activeId={pulse.activeId}
            onSelect={pulse.selectBoard}
            onClose={pulse.closeBoard}
            onUpdate={pulse.updateBoard}
            onRunCode={pulse.runCode}
            onAsk={pulse.ask}
          />
        )}
      </main>
      {picker}
      {history}
    </div>
  );
};

export default App;
