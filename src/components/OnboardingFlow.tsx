'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, Brain, Target, Loader2, Rocket } from 'lucide-react';
import { GenieMark } from '@/components/brand/icons';
import { useRouter } from 'next/navigation';

export const OnboardingFlow = () => {
    const router = useRouter();
    const [step, setStep] = useState(1);
    const [goal, setGoal] = useState('');
    const [isGenerating, setIsGenerating] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async () => {
        if (!goal.trim()) return;

        setIsGenerating(true);
        setError(null);

        try {
            const response = await fetch('/api/skill-graph/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    goal,
                    context: "User wants to learn by doing"
                }),
            });

            const data = await response.json();

            if (!response.ok) throw new Error(data.error || 'Failed to generate path');

            // Redirect to the generated course page
            if (data.graph?.id) {
                router.push(`/pulse?type=COURSE&id=${data.graph.id}`);
            } else {
                throw new Error('No course ID returned');
            }

        } catch (err: any) {
            setError(err.message);
            setIsGenerating(false);
        }
    };

    return (
        <div className="w-full max-w-2xl mx-auto p-6 overflow-y-auto overscroll-contain">
            <AnimatePresence mode="wait">

                {/* STEP 1: WELCOME */}
                {step === 1 && (
                    <motion.div
                        key="step1"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        className="text-center space-y-8 py-12"
                    >
                        <div className="inline-flex p-4 rounded-full bg-primary/10 mb-4">
                            <Brain className="w-12 h-12 text-primary" />
                        </div>
                        <h1 className="text-4xl font-bold text-foreground">
                            Transform How You Learn
                        </h1>
                        <p className="text-xl text-muted-foreground max-w-lg mx-auto">
                            No more boring modules. Tell us what you want to satisfy, and we'll build a custom engine for you to master it.
                        </p>
                        <button
                            onClick={() => setStep(2)}
                            className="px-8 py-4 bg-primary hover:bg-primary text-white rounded-xl font-medium text-lg transition-all shadow-lg flex items-center gap-2 mx-auto"
                        >
                            Start My Journey <ArrowRight size={20} />
                        </button>
                    </motion.div>
                )}

                {/* STEP 2: GOAL INPUT */}
                {step === 2 && (
                    <motion.div
                        key="step2"
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        className="space-y-6"
                    >
                        <div className="text-center mb-8">
                            <Target className="w-10 h-10 text-primary mx-auto mb-4" />
                            <h2 className="text-2xl font-bold text-foreground">What's your mission?</h2>
                            <p className="text-muted-foreground mt-2">Be specific. "Build a chatbot" is better than "Learn Python".</p>
                        </div>

                        <div className="relative">
                            <textarea
                                value={goal}
                                onChange={(e) => setGoal(e.target.value)}
                                placeholder="I want to learn how to..."
                                className="w-full h-32 bg-card border border-border rounded-xl p-4 text-lg text-foreground focus:outline-none focus:border-primary transition-colors placeholder:text-muted-foreground resize-none"
                                disabled={isGenerating}
                            />
                            <GenieMark className="absolute bottom-4 right-4 text-muted-foreground pointer-events-none" size={20} />
                        </div>

                        {error && (
                            <div className="p-3 bg-red-900/20 border border-red-800 rounded-lg text-red-700 text-sm text-center">
                                {error}
                            </div>
                        )}

                        <button
                            onClick={handleSubmit}
                            disabled={!goal.trim() || isGenerating}
                            className="w-full py-4 bg-primary hover:bg-primary disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl font-medium text-lg transition-all shadow-lg flex items-center justify-center gap-2"
                        >
                            {isGenerating ? (
                                <>
                                    <Loader2 className="animate-spin" /> Analyzing Goal...
                                </>
                            ) : (
                                'Generate My Skill Graph'
                            )}
                        </button>
                    </motion.div>
                )}

                {/* STEP 3: SUCCESS (Temporary) */}
                {step === 3 && (
                    <motion.div
                        key="step3"
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="text-center py-12"
                    >
                        <div className="inline-flex p-4 rounded-full bg-green-500/10 mb-6">
                            <Rocket className="w-16 h-16 text-green-700" />
                        </div>
                        <h2 className="text-3xl font-bold text-foreground mb-4">Mission Accepted!</h2>
                        <p className="text-muted-foreground mb-8">
                            We've constructed a custom skill graph for you.
                            <br /> It contains 12 micro-skills and 3 projects.
                        </p>
                        <button
                            onClick={() => router.push('/dashboard')} // Placeholder
                            className="px-8 py-3 bg-green-600 hover:bg-green-500 text-white rounded-lg font-medium shadow-lg hover:shadow-green-500/25"
                        >
                            Launch Engine
                        </button>
                    </motion.div>
                )}

            </AnimatePresence>
        </div>
    );
};
