import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { Flame, Zap } from 'lucide-react';
import { useStreakXP } from '@/lib/hooks/useStreakXP';

interface XPStreakDisplayProps {
    userId?: string;
    skillGraphId?: string;
    showCompact?: boolean;
}

export function XPStreakDisplay({ showCompact = false }: XPStreakDisplayProps) {
    const { streak, xp, loading, checkIn } = useStreakXP();

    useEffect(() => {
        checkIn();
    }, [checkIn]);

    if (loading) {
        return (
            <div className="flex items-center gap-2 sm:gap-3 text-muted-foreground animate-pulse">
                <div className="h-8 w-20 sm:w-24 bg-muted rounded-xl border border-border"></div>
            </div>
        );
    }

    if (showCompact) {
        return (
            <div className="flex items-center gap-1.5 sm:gap-2 bg-muted border border-border px-3 py-1.5 sm:px-4 sm:py-2 rounded-2xl shadow-2xl">
                {/* XP Section */}
                <div className="flex items-center gap-2 sm:gap-2.5">
                    <div className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center bg-primary/20 rounded-lg sm:rounded-xl border border-primary/30">
                        <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-primary fill-indigo-400/20" />
                    </div>
                    <div className="flex flex-col">
                        <span className="text-[7px] sm:text-xs font-bold text-primary sm: leading-none mb-0.5 sm:mb-1">XP</span>
                        <span className="text-xs sm:text-sm font-bold text-foreground leading-none tracking-tight">{xp.total.toLocaleString()}</span>
                    </div>
                </div>

                <div className="w-[1px] h-6 sm:h-8 bg-muted mx-0.5 sm:mx-1" />

                {/* Streak Section */}
                <div className="flex items-center gap-2 sm:gap-2.5">
                    <div className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center bg-orange-500/20 rounded-lg sm:rounded-xl border border-orange-500/30">
                        <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-orange-700 fill-orange-400/20" />
                    </div>
                    <div className="flex flex-col">
                        <span className="text-[7px] sm:text-xs font-bold text-orange-700 sm: leading-none mb-0.5 sm:mb-1">Streak</span>
                        <span className="text-xs sm:text-sm font-bold text-foreground leading-none tracking-tight">{streak.current}d</span>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-card p-4 sm:p-6 rounded-2xl sm:rounded-[2rem] border border-border shadow-2xl max-w-[90vw]"
        >
            <div className="flex flex-col items-center gap-4 sm:gap-6">
                <div className="flex items-center gap-4 sm:gap-8">
                    <div className="flex flex-col items-center gap-1.5 sm:gap-2">
                        <div className="w-10 h-10 sm:w-14 sm:h-14 flex items-center justify-center bg-primary/10 rounded-xl sm:rounded-2xl border border-primary/20">
                            <Zap className="w-5 h-5 sm:w-7 sm:h-7 text-primary" />
                        </div>
                        <div className="text-center">
                            <div className="text-xs sm:text-xs font-bold text-primary mb-0.5 sm:mb-1">Total XP</div>
                            <div className="text-xl sm:text-3xl font-bold text-foreground tracking-tighter">{xp.total.toLocaleString()}</div>
                        </div>
                    </div>

                    <div className="w-[1px] h-12 sm:h-16 bg-muted" />

                    <div className="flex flex-col items-center gap-1.5 sm:gap-2">
                        <div className="w-10 h-10 sm:w-14 sm:h-14 flex items-center justify-center bg-orange-500/10 rounded-xl sm:rounded-2xl border border-orange-500/20">
                            <Flame className="w-5 h-5 sm:w-7 sm:h-7 text-orange-700" />
                        </div>
                        <div className="text-center">
                            <div className="text-xs sm:text-xs font-bold text-orange-700 mb-0.5 sm:mb-1">Day Streak</div>
                            <div className="text-xl sm:text-3xl font-bold text-foreground tracking-tighter">{streak.current}</div>
                        </div>
                    </div>
                </div>

                <div className="w-full h-1.5 sm:h-2 bg-muted rounded-full overflow-hidden border border-border">
                    <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${(xp.progress / (xp.xpForNextLevel - xp.xpForCurrentLevel)) * 100}%` }}
                        className="h-full bg-primary "
                    />
                </div>
                <div className="text-xs sm:text-xs font-bold text-foreground text-center">
                    Level {xp.level} &bull; {xp.xpForNextLevel - xp.progress} XP to Level {xp.level + 1}
                </div>
            </div>
        </motion.div>
    );
}
