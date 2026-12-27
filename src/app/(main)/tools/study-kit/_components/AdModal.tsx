'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Crown } from 'lucide-react';

interface AdModalProps {
    showAdModal: boolean;
    setShowAdModal: (v: boolean) => void;
    adContentType: 'quizzes' | 'flashcards' | 'notes' | null;
    isWatchingAd: boolean;
    adCountdown: number;
    handleAdComplete: () => void;
    onNavigatePricing: () => void;
}

export function AdModal({
    showAdModal,
    setShowAdModal,
    adContentType,
    isWatchingAd,
    adCountdown,
    handleAdComplete,
    onNavigatePricing,
}: AdModalProps) {
    return (
        <AnimatePresence>
            {showAdModal && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
                    onClick={() => !isWatchingAd && setShowAdModal(false)}
                >
                    <motion.div
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.9, opacity: 0 }}
                        onClick={(e) => e.stopPropagation()}
                        className="bg-card border border-border rounded-3xl p-8 max-w-md w-full text-center"
                    >
                        <div className="w-16 h-16 bg-amber-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
                            <Plus className="w-8 h-8 text-amber-700" />
                        </div>
                        <h3 className="text-2xl font-bold mb-2">Unlock More Content</h3>
                        <p className="text-muted-foreground mb-6">
                            Watch a short ad to generate more {adContentType === 'notes' ? 'custom notes' : adContentType}
                        </p>

                        <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7134321558578802"
                            crossOrigin="anonymous"></script>

                        <div className="bg-primary-soft border border-primary/30 rounded-2xl p-6 mb-6">
                            <div className="text-xs text-primary mb-3">Sponsored</div>
                            <div className="bg-muted rounded-xl p-4 mb-4">
                                <Crown className="w-10 h-10 text-amber-700 mx-auto mb-2" />
                                <p className="text-sm font-bold text-foreground">Upgrade to Premium</p>
                                <p className="text-xs text-muted-foreground mt-1">Remove ads & get unlimited generations</p>
                            </div>
                            <button
                                onClick={onNavigatePricing}
                                className="text-xs text-primary hover:text-primary transition"
                            >
                                Learn More →
                            </button>
                        </div>

                        <div className="flex gap-3">
                            <button
                                onClick={() => setShowAdModal(false)}
                                disabled={isWatchingAd}
                                className="flex-1 py-3 border border-border text-muted-foreground hover:text-foreground hover:border-border rounded-xl transition disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleAdComplete}
                                disabled={isWatchingAd}
                                className="flex-1 py-3 bg-primary rounded-xl font-bold transition disabled:opacity-50 text-white"
                            >
                                {isWatchingAd ? `Wait ${adCountdown}s...` : 'Continue'}
                            </button>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
