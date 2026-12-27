import React, { useState } from 'react';
import { Scale, Users, MessageSquare, ShieldCheck } from 'lucide-react';
import { motion } from 'framer-motion';

interface DebateCardProps {
    item: {
        title: string;
        topic: string;
        viewpoint_a: string;
        viewpoint_b: string;
        question: string;
    };
    isActive: boolean;
}

export const DebateCard: React.FC<DebateCardProps> = ({ item, isActive }) => {
    const [selected, setSelected] = useState<'a' | 'b' | null>(null);

    return (
        <div className="w-full text-center flex flex-col justify-center items-center h-full px-6 relative overflow-hidden">
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="z-10 w-full max-w-sm"
            >
                <div className="flex justify-center mb-6">
                    <div className="p-4 bg-primary/20 rounded-full border border-primary/40 ">
                        <Scale className="w-8 h-8 text-primary" />
                    </div>
                </div>

                <span className="text-xs font-bold text-primary mb-2 block">Intellectual Debate</span>
                <h3 className="text-2xl font-bold text-foreground mb-8 leading-tight">{item.title}</h3>

                <div className="grid gap-4 mb-8">
                    <button 
                        onClick={() => setSelected('a')}
                        className={`p-5 rounded-2xl border transition-all text-left relative overflow-hidden group ${
                            selected === 'a' 
                                ? 'bg-primary/20 border-primary shadow-lg' 
                                : 'bg-muted border-border hover:bg-muted'
                        }`}
                    >
                        <span className="text-xs font-bold text-primary mb-1 block">PERSPECTIVE A</span>
                        <p className="text-sm text-foreground leading-relaxed font-medium">{item.viewpoint_a}</p>
                        {selected === 'a' && <ShieldCheck className="absolute top-4 right-4 w-4 h-4 text-primary" />}
                    </button>

                    <button 
                        onClick={() => setSelected('b')}
                        className={`p-5 rounded-2xl border transition-all text-left relative overflow-hidden group ${
                            selected === 'b' 
                                ? 'bg-purple-500/20 border-purple-500 shadow-lg' 
                                : 'bg-muted border-border hover:bg-muted'
                        }`}
                    >
                        <span className="text-xs font-bold text-genie mb-1 block">PERSPECTIVE B</span>
                        <p className="text-sm text-foreground leading-relaxed font-medium">{item.viewpoint_b}</p>
                        {selected === 'b' && <ShieldCheck className="absolute top-4 right-4 w-4 h-4 text-genie" />}
                    </button>
                </div>

                <div className="bg-muted p-4 rounded-2xl border border-border">
                    <div className="flex items-center gap-3 mb-1">
                        <MessageSquare className="w-3 h-3 text-foreground" />
                        <span className="text-xs font-bold text-foreground ">The Big Question</span>
                    </div>
                    <p className="text-xs text-foreground font-medium italic">"{item.question}"</p>
                </div>
            </motion.div>

            {/* Background Decor */}
            <div className="absolute top-1/2 left-0 w-1/2 h-[400px] bg-primary/5 rounded-full blur-[120px] pointer-events-none" />
            <div className="absolute top-1/2 right-0 w-1/2 h-[400px] bg-purple-500/5 rounded-full blur-[120px] pointer-events-none" />
        </div>
    );
};
