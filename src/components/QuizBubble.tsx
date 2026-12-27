'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, X, Info } from 'lucide-react';
import { GenieMark } from '@/components/brand/icons';

interface QuizBubbleProps {
    question: string;
    options: string[];
    correctAnswer: string;
    explanation: string;
    onAnswer: (answer: string, isCorrect: boolean) => void;
    answered?: string;
    isCorrect?: boolean;
}

export default function QuizBubble({
    question,
    options,
    correctAnswer,
    explanation,
    onAnswer,
    answered: initialAnswered,
    isCorrect: initialIsCorrect
}: QuizBubbleProps) {
    const [selected, setSelected] = useState<string | null>(initialAnswered || null);
    const [showExplanation, setShowExplanation] = useState(!!initialAnswered);

    const handleSelect = (option: string) => {
        if (selected) return;

        // Robust check: Compare full string OR check if option starts with "A) " where A is correct
        const optionLetter = option.split(')')[0].trim();
        const isCorrect = option === correctAnswer ||
            option.startsWith(correctAnswer + ')') ||
            option.startsWith(correctAnswer + '.') ||
            optionLetter === correctAnswer;

        setSelected(option);
        setShowExplanation(true);
        onAnswer(option, isCorrect);
    };

    return (
        <div className="w-full max-w-2xl mt-4 space-y-4">
            <div className="p-5 bg-muted border border-border rounded-2xl shadow-xl">
                <div className="flex items-center gap-2 mb-4">
                    <div className="p-1.5 bg-primary/20 rounded-lg">
                        <GenieMark className="w-4 h-4 text-primary" />
                    </div>
                    <span className="text-xs font-bold text-muted-foreground ">Quick Check</span>
                </div>

                <h3 className="text-foreground font-semibold mb-6 leading-relaxed">
                    {question}
                </h3>

                <div className="space-y-2">
                    {options?.map((option) => {
                        const isSelected = selected === option;
                        // Robust check for correct option visual state
                        const optionLetter = option.split(')')[0].trim();
                        const isCorrectOption = option === correctAnswer ||
                            option.startsWith(correctAnswer + ')') ||
                            option.startsWith(correctAnswer + '.') ||
                            optionLetter === correctAnswer;

                        const showCorrect = selected && isCorrectOption;
                        const showWrong = selected && isSelected && !isCorrectOption;

                        return (
                            <button
                                key={option}
                                onClick={() => handleSelect(option)}
                                disabled={!!selected}
                                className={`
                  w-full p-3.5 rounded-xl text-left text-sm font-medium transition-all duration-300 flex items-center justify-between group
                  ${!selected
                                        ? 'bg-muted border border-border hover:bg-accent hover:border-border hover:translate-x-1'
                                        : isSelected
                                            ? isCorrectOption
                                                ? 'bg-green-500/20 border border-green-500/40 text-green-700'
                                                : 'bg-red-500/20 border border-red-500/40 text-red-700'
                                            : isCorrectOption
                                                ? 'bg-green-500/20 border border-green-500/40 text-green-700'
                                                : 'bg-muted border border-border text-muted-foreground opacity-60'
                                    }
                `}
                            >
                                <span>{option}</span>
                                {showCorrect && <Check className="w-4 h-4 text-green-700" />}
                                {showWrong && <X className="w-4 h-4 text-red-700" />}
                            </button>
                        );
                    })}
                </div>

                <AnimatePresence>
                    {showExplanation && (
                        <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            className="mt-6 pt-6 border-t border-border"
                        >
                            <div className="flex gap-3">
                                <div className={`p-1 mt-0.5 rounded-md ${selected === correctAnswer ? 'bg-green-500' : 'bg-primary'}`}>
                                    <Info className="w-3.5 h-3.5 text-foreground" />
                                </div>
                                <div className="flex-1">
                                    <h4 className={`text-xs font-bold mb-1 ${selected === correctAnswer ? 'text-green-700' : 'text-primary'}`}>
                                        {selected === correctAnswer ? "Genie's Confirmation" : "Learning Moment"}
                                    </h4>
                                    <p className="text-foreground text-sm leading-relaxed">
                                        {explanation}
                                    </p>
                                </div>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
}
