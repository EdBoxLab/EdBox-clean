'use client';

import { useState } from 'react';
import { ChatsIcon, CodeIcon, NewIcon, NotesIcon, PencilIcon, PlusIcon } from '@/components/brand/icons';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { TopBar } from '@/components/TopBar';
import { History } from './components/History';
import { Welcome } from './components/Welcome';
import { Room } from './Room';
import { WindowType } from './types';
import { usePulse } from './usePulse';

const TOOLS = [
  { label: 'Whiteboard', icon: PencilIcon, type: WindowType.SMART_BOARD },
  { label: 'Notes', icon: NotesIcon, type: WindowType.NOTE_WRITER },
  { label: 'Code editor', icon: CodeIcon, type: WindowType.CODE_EDITOR },
];

const App = () => {
  const pulse = usePulse();
  const [isBrowsing, setIsBrowsing] = useState(false);
  const hasBoard = pulse.boards.length > 0;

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

  if (!hasBoard && !pulse.messages.length && !pulse.isThinking) {
    return (
      <>
        <Welcome
          bar={<TopBar />}
          isThinking={pulse.isThinking}
          live={pulse.live}
          onAsk={pulse.ask}
          onToggleLive={pulse.toggleLive}
          onOpenTool={(type, label) => pulse.openBoard(type, {}, label)}
          chats={pulse.chats ?? []}
          onOpenChat={pulse.openChat}
          onBrowse={() => setIsBrowsing(true)}
        />
        {history}
      </>
    );
  }

  return (
    <>
      <Room
        messages={pulse.messages}
        boards={pulse.boards}
        activeId={pulse.activeId}
        isThinking={pulse.isThinking}
        isDrawing={pulse.isDrawing}
        live={pulse.live}
        home={{ href: '/dashboard', label: 'My island' }}
        onAsk={pulse.ask}
        onToggleLive={pulse.toggleLive}
        onSelect={pulse.selectBoard}
        onClose={pulse.closeBoard}
        onUpdate={pulse.updateBoard}
        onRunCode={pulse.runCode}
        tools={(
          <>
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
              </DropdownMenuContent>
            </DropdownMenu>
            <button onClick={pulse.startOver} aria-label="Start something new" className="flex h-11 items-center gap-2 rounded-full px-3 font-semibold transition-colors hover:bg-white">
              <NewIcon size={18} aria-hidden /> <span className="hidden lg:inline">Start something new</span>
            </button>
          </>
        )}
      />
      {history}
    </>
  );
};

export default App;
