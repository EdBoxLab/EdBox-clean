'use client';

import { motion, AnimatePresence } from 'framer-motion';
import {
    ArrowLeft,
    Loader2,
    Plus,
    X,
    Info,
    FileText,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { contentTypes } from '../constants';
import { NoteSubTab } from '../constants';
import { QuizzesView } from './QuizzesView';
import { FlashcardsView } from './FlashcardsView';
import { NotesView } from './NotesView';
import { MindmapView } from './MindmapView';

interface ResultsViewProps {
    generatedContent: any;
    selectedTypes: string[];
    activeTab: string | null;
    setActiveTab: (tab: string | null) => void;
    id: string | null;
    setGeneratedContent: (v: any) => void;
    setMultiSelectedTypes: (v: string[]) => void;
    setCurrentStep: (step: 'menu' | 'options' | 'confirm' | 'generating' | 'result') => void;

    hasChapters: boolean;
    chapterContent: any[];
    activeChapter: number;
    setActiveChapter: (v: number) => void;
    viewMode: 'chapters' | 'flat';
    setViewMode: (v: 'chapters' | 'flat') => void;
    getDisplayContent: () => any;

    isPremium: boolean;
    router: any;

    studyKit: any;
    isGeneratingMore: boolean;
    handleGenerateMore: (type: 'quizzes' | 'flashcards' | 'notes', notesSpec?: string, isAdReward?: boolean) => void;
    handleWatchAd: (type: 'quizzes' | 'flashcards' | 'notes') => void;

    currentQuizStates: any[];
    setCurrentQuizStates: (v: any[]) => void;
    score: { correct: number; total: number } | null;
    setScore: (v: { correct: number; total: number } | null) => void;

    activeNoteType: NoteSubTab;
    setActiveNoteType: (v: NoteSubTab) => void;
    handleAskGenie: (text: string) => void;
    isGenieOpen: boolean;
    setIsGenieOpen: (v: boolean) => void;
    genieContext: string;
    showNotesModal: boolean;
    setShowNotesModal: (v: boolean) => void;
    notesSpecification: string;
    setNotesSpecification: (v: string) => void;
    notesAdRewarded: boolean;
    setNotesAdRewarded: (v: boolean) => void;

    mindmapDragPosition: { x: number; y: number };
    setMindmapDragPosition: (v: { x: number; y: number }) => void;
    selectedNodeData: any;
    setSelectedNodeData: (v: any) => void;
    windowSize: { width: number; height: number };
}

export function ResultsView({
    generatedContent,
    selectedTypes,
    activeTab,
    setActiveTab,
    id,
    setGeneratedContent,
    setMultiSelectedTypes,
    setCurrentStep,
    hasChapters,
    chapterContent,
    activeChapter,
    setActiveChapter,
    viewMode,
    setViewMode,
    getDisplayContent,
    isPremium,
    router,
    studyKit,
    isGeneratingMore,
    handleGenerateMore,
    handleWatchAd,
    currentQuizStates,
    setCurrentQuizStates,
    score,
    setScore,
    activeNoteType,
    setActiveNoteType,
    handleAskGenie,
    isGenieOpen,
    setIsGenieOpen,
    genieContext,
    showNotesModal,
    setShowNotesModal,
    notesSpecification,
    setNotesSpecification,
    notesAdRewarded,
    setNotesAdRewarded,
    mindmapDragPosition,
    setMindmapDragPosition,
    selectedNodeData,
    setSelectedNodeData,
    windowSize,
}: ResultsViewProps) {
    return (
        <div className="space-y-6">
            {(() => {
                const requestedCount = selectedTypes.length;
                const actualCount = Object.keys(generatedContent).filter(k => {
                    const data = generatedContent[k];
                    if (!data) return false;
                    if (Array.isArray(data)) return data.length > 0;
                    return true;
                }).length;

                if (actualCount > 0 && actualCount < requestedCount) {
                    return (
                        <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-4 text-yellow-700 text-sm mb-4">
                            Note: Some content types couldn&apos;t be generated perfectly and were skipped.
                        </div>
                    );
                }
                return null;
            })()}

            {hasChapters && chapterContent.length > 0 && (
                <div className="mb-6 space-y-4">
                    <div className="flex items-center justify-between">
                        <h3 className="text-lg font-semibold text-foreground">Study by Chapters</h3>
                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => setViewMode('chapters')}
                                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${viewMode === 'chapters'
                                    ? 'bg-primary text-white'
                                    : 'bg-muted text-muted-foreground hover:bg-accent'
                                    }`}
                            >
                                By Chapter
                            </button>
                            <button
                                onClick={() => setViewMode('flat')}
                                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${viewMode === 'flat'
                                    ? 'bg-primary text-white'
                                    : 'bg-muted text-muted-foreground hover:bg-accent'
                                    }`}
                            >
                                All Content
                            </button>
                        </div>
                    </div>

                    {viewMode === 'chapters' && (
                        <div className="bg-card rounded-xl p-4 border border-border">
                            <div className="flex items-center justify-between mb-4">
                                <button
                                    onClick={() => setActiveChapter(Math.max(0, activeChapter - 1))}
                                    disabled={activeChapter === 0}
                                    className="flex items-center gap-1 px-3 py-1.5 text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                                >
                                    <ArrowLeft className="w-4 h-4" />
                                    Previous
                                </button>

                                <div className="text-sm text-muted-foreground">
                                    Chapter {activeChapter + 1} of {chapterContent.length}
                                </div>

                                <button
                                    onClick={() => setActiveChapter(Math.min(chapterContent.length - 1, activeChapter + 1))}
                                    disabled={activeChapter === chapterContent.length - 1}
                                    className="flex items-center gap-1 px-3 py-1.5 text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                                >
                                    Next
                                    <ArrowLeft className="w-4 h-4 rotate-180" />
                                </button>
                            </div>

                            <div className="flex gap-2 overflow-x-auto pb-2">
                                {chapterContent.map((chapter, index) => (
                                    <button
                                        key={chapter.id || index}
                                        onClick={() => setActiveChapter(index)}
                                        className={`flex-shrink-0 px-4 py-2 rounded-lg text-sm font-medium transition ${index === activeChapter
                                            ? 'bg-primary text-white'
                                            : 'bg-muted text-muted-foreground hover:bg-accent'
                                            }`}
                                    >
                                        {index + 1}. {chapter.title?.replace(/^(Chapter \d+:?\s*)?/i, '').slice(0, 20) || `Chapter ${index + 1}`}
                                    </button>
                                ))}
                            </div>

                            <div className="mt-4 bg-muted rounded-lg p-3">
                                <h4 className="font-semibold text-foreground mb-1">
                                    {chapterContent[activeChapter]?.title || `Chapter ${activeChapter + 1}`}
                                </h4>
                                <p className="text-sm text-muted-foreground">
                                    {chapterContent[activeChapter]?.summary || 'No summary available'}
                                </p>
                            </div>
                        </div>
                    )}
                </div>
            )}

            <div className="flex overflow-x-auto pb-2 gap-2 border-b border-border">
                {selectedTypes.map(typeId => {
                    const type = contentTypes.find(t => t.id === typeId);
                    const Icon = type?.icon || FileText;
                    return (
                        <button
                            key={typeId}
                            onClick={() => setActiveTab(typeId)}
                            className={`px-4 py-2 rounded-t-lg flex items-center gap-2 border-b-2 transition ${activeTab === typeId
                                ? 'border-primary text-primary bg-primary/10'
                                : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted'
                                }`}
                        >
                            <Icon className="w-4 h-4" />
                            {type?.label}
                        </button>
                    );
                })}
                {!id && (
                    <button
                        onClick={() => {
                            setGeneratedContent(null);
                            setMultiSelectedTypes([]);
                            setCurrentStep('menu');
                        }}
                        className="ml-auto px-4 py-2 text-muted-foreground hover:text-foreground transition flex items-center gap-2"
                    >
                        <X className="w-4 h-4" /> Create New
                    </button>
                )}
            </div>

            <div className="min-h-[400px]">
                {!isPremium && (
                    <div className="mb-6 p-4 bg-muted border border-border rounded-xl flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-primary/20 rounded-lg">
                                <Info className="w-5 h-5 text-primary" />
                            </div>
                            <div>
                                <p className="text-sm font-medium text-foreground">You’re on the Free plan</p>
                                <p className="text-xs text-muted-foreground">Upgrade to Premium to remove all ads and unlock unlimited kits.</p>
                            </div>
                        </div>
                        <Button
                            onClick={() => router.push('/pricing')}
                            variant="outline"
                            size="sm"
                            className="border-primary text-primary hover:bg-primary hover:text-white"
                        >
                            Remove Ads
                        </Button>
                    </div>
                )}

                {studyKit && (
                    <div className="mb-6 p-4 bg-card border border-border rounded-2xl">
                        <div className="flex flex-wrap items-center justify-center gap-3">
                            <span className="text-sm text-muted-foreground mr-2">Watch an ad to add:</span>
                            {isPremium ? (
                                <>
                                    <button
                                        onClick={() => handleGenerateMore('quizzes')}
                                        disabled={isGeneratingMore}
                                        className="flex items-center gap-2 px-4 py-2 bg-primary rounded-xl font-bold text-xs transition-all text-white"
                                    >
                                        {isGeneratingMore ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />}
                                        10 Quizzes
                                    </button>
                                    <button
                                        onClick={() => handleGenerateMore('flashcards')}
                                        disabled={isGeneratingMore}
                                        className="flex items-center gap-2 px-4 py-2 bg-primary rounded-xl font-bold text-xs transition-all text-white"
                                    >
                                        {isGeneratingMore ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />}
                                        10 Flashcards
                                    </button>
                                    <button
                                        onClick={() => setShowNotesModal(true)}
                                        className="flex items-center gap-2 px-4 py-2 bg-primary rounded-xl font-bold text-xs transition-all text-white"
                                    >
                                        <Plus className="w-3 h-3" />
                                        Custom Notes
                                    </button>
                                </>
                            ) : (
                                <>
                                    <button
                                        onClick={() => handleWatchAd('quizzes')}
                                        disabled={isGeneratingMore}
                                        className="flex items-center gap-2 px-4 py-2 bg-primary rounded-xl font-bold text-xs transition-all text-white"
                                    >
                                        {isGeneratingMore ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />}
                                        10 more questions
                                    </button>
                                    <button
                                        onClick={() => handleWatchAd('flashcards')}
                                        disabled={isGeneratingMore}
                                        className="flex items-center gap-2 px-4 py-2 bg-primary rounded-xl font-bold text-xs transition-all text-white"
                                    >
                                        {isGeneratingMore ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />}
                                        10 more flashcards
                                    </button>
                                    <button
                                        onClick={() => handleWatchAd('notes')}
                                        className="flex items-center gap-2 px-4 py-2 bg-primary rounded-xl font-bold text-xs transition-all text-white"
                                    >
                                        <Plus className="w-3 h-3" />
                                        Custom notes
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                )}

                <AnimatePresence mode="wait">
                    <motion.div
                        key={`${activeTab}-${viewMode}-${activeChapter}`}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.2 }}
                    >
                        {(() => {
                            const displayContent = getDisplayContent();
                            if (!displayContent) return null;

                            return (
                                <>
                                    {activeTab === 'quizzes' && displayContent.quizzes && (
                                        <QuizzesView
                                            displayContent={displayContent}
                                            currentQuizStates={currentQuizStates}
                                            setCurrentQuizStates={setCurrentQuizStates}
                                            score={score}
                                            setScore={setScore}
                                            studyKit={studyKit}
                                            isPremium={isPremium}
                                            isGeneratingMore={isGeneratingMore}
                                            handleGenerateMore={handleGenerateMore}
                                            handleWatchAd={handleWatchAd}
                                        />
                                    )}

                                    {activeTab === 'flashcards' && displayContent.flashcards && (
                                        <FlashcardsView
                                            displayContent={displayContent}
                                            studyKit={studyKit}
                                            isPremium={isPremium}
                                            isGeneratingMore={isGeneratingMore}
                                            handleGenerateMore={handleGenerateMore}
                                            handleWatchAd={handleWatchAd}
                                        />
                                    )}

                                    {activeTab === 'notes' && displayContent.notes && (
                                        <NotesView
                                            displayContent={displayContent}
                                            activeNoteType={activeNoteType}
                                            setActiveNoteType={setActiveNoteType}
                                            handleAskGenie={handleAskGenie}
                                            isGenieOpen={isGenieOpen}
                                            setIsGenieOpen={setIsGenieOpen}
                                            genieContext={genieContext}
                                            showNotesModal={showNotesModal}
                                            setShowNotesModal={setShowNotesModal}
                                            notesSpecification={notesSpecification}
                                            setNotesSpecification={setNotesSpecification}
                                            notesAdRewarded={notesAdRewarded}
                                            setNotesAdRewarded={setNotesAdRewarded}
                                            studyKit={studyKit}
                                            isPremium={isPremium}
                                            isGeneratingMore={isGeneratingMore}
                                            handleGenerateMore={handleGenerateMore}
                                            handleWatchAd={handleWatchAd}
                                        />
                                    )}

                                    {activeTab === 'mindmaps' && displayContent.mindmaps && (
                                        <MindmapView
                                            displayContent={displayContent}
                                            mindmapDragPosition={mindmapDragPosition}
                                            setMindmapDragPosition={setMindmapDragPosition}
                                            selectedNodeData={selectedNodeData}
                                            setSelectedNodeData={setSelectedNodeData}
                                            windowSize={windowSize}
                                        />
                                    )}
                                </>
                            );
                        })()}
                    </motion.div>
                </AnimatePresence>
            </div>
        </div>
    );
}
