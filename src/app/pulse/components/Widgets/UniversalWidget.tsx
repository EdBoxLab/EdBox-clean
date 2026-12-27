import React from 'react';
import { WindowType } from '../../types';
import { Atom, Activity, Calculator, Code, BookOpen, Clock, Globe, Zap, Database, Music } from 'lucide-react';

interface UniversalWidgetProps {
  type: WindowType;
  data?: any;
}

const UniversalWidget: React.FC<UniversalWidgetProps> = ({ type, data }) => {
  
  const renderContent = () => {
    if (type.startsWith('STEM_PERIODIC')) {
        return (
            <div className="grid grid-cols-10 gap-1 p-4 overflow-y-auto h-full">
                {Array.from({length: 118}).map((_, i) => (
                    <div key={i} className="aspect-square bg-muted border border-border rounded flex flex-col items-center justify-center hover:bg-primary/50 cursor-pointer transition-colors">
                        <span className="text-xs opacity-50">{i+1}</span>
                        <span className="text-xs font-bold text-primary">El</span>
                    </div>
                ))}
            </div>
        );
    }
    
    if (type.startsWith('STEM_SOLAR')) {
        return (
            <div className="relative w-full h-full min-h-[300px] flex items-center justify-center bg-black overflow-hidden">
                <div className="w-16 h-16 bg-yellow-500 rounded-full animate-pulse" />
                <div className="absolute w-32 h-32 border border-border rounded-full animate-spin" style={{ animationDuration: '3s' }}>
                   <div className="absolute top-0 left-1/2 w-3 h-3 bg-blue-400 rounded-full -translate-x-1/2 -translate-y-1/2 " />
                </div>
                <div className="absolute w-52 h-52 border border-border rounded-full animate-spin" style={{ animationDuration: '5s' }}>
                   <div className="absolute top-0 left-1/2 w-4 h-4 bg-orange-400 rounded-full -translate-x-1/2 -translate-y-1/2" />
                </div>
            </div>
        );
    }

    if (type.startsWith('MATH_CALC')) {
        return (
             <div className="p-4 flex flex-col items-center justify-center h-full space-y-4 min-h-[400px]">
                <div className="text-4xl font-mono text-primary">f(x) = x² + 2x</div>
                <div className="w-full h-40 bg-muted rounded border border-border relative overflow-hidden">
                     <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                         <path d="M0,100 Q50,0 100,100" stroke="#22d3ee" strokeWidth="2" fill="none" />
                         <line x1="0" y1="50" x2="100" y2="50" stroke="white" strokeOpacity="0.1" />
                         <line x1="50" y1="0" x2="50" y2="100" stroke="white" strokeOpacity="0.1" />
                     </svg>
                </div>
                <div className="grid grid-cols-4 gap-2 w-full max-w-xs">
                    {['sin', 'cos', 'tan', 'log', '(', ')', '^', '√'].map(b => (
                        <button key={b} className="p-2 bg-accent rounded text-xs hover:bg-primary/50 transition-colors">{b}</button>
                    ))}
                </div>
             </div>
        );
    }
    
    if (type.startsWith('WRITING_POMODORO')) {
        return (
            <div className="flex flex-col items-center justify-center h-full min-h-[300px]">
                <div className="w-40 h-40 rounded-full border-4 border-primary/30 flex items-center justify-center text-4xl font-mono text-foreground relative">
                   25:00
                   <div className="absolute inset-0 rounded-full border-4 border-t-cyan-400 animate-spin" style={{ animationDuration: '1s' }}/>
                </div>
                <div className="mt-6 flex space-x-4">
                    <button className="px-6 py-2 bg-primary rounded-full font-bold hover:bg-primary text-white">Start</button>
                    <button className="px-6 py-2 bg-accent rounded-full hover:bg-accent">Reset</button>
                </div>
            </div>
        );
    }

    // Default Fallback
    let Icon = Activity;
    let label = "Widget";
    let color = "text-muted-foreground";
    
    if (type.startsWith('MATH')) { Icon = Calculator; label = "Math Tool"; color = "text-genie"; }
    else if (type.startsWith('CODE')) { Icon = Code; label = "Developer Tool"; color = "text-green-700"; }
    else if (type.startsWith('WRITING')) { Icon = BookOpen; label = "Writing Aid"; color = "text-yellow-700"; }
    else if (type.startsWith('STEM')) { Icon = Atom; label = "STEM Module"; color = "text-primary"; }

    return (
      <div className="flex flex-col items-center justify-center h-full text-center p-8 opacity-70 min-h-[300px]">
         <div className={`p-6 rounded-full bg-muted mb-4 ${color}`}>
            <Icon size={48} />
         </div>
         <h3 className="text-xl font-bold text-foreground mb-2">{type.replace(/_/g, ' ')}</h3>
         <p className="text-sm text-muted-foreground max-w-xs mx-auto">
            This high-performance {label} is ready for interaction. <br/>
            (Simulated Interface)
         </p>
         <div className="mt-6 w-full max-w-md h-2 bg-muted rounded-full overflow-hidden">
             <div className="h-full bg-primary/50 w-2/3 animate-pulse" />
         </div>
      </div>
    );
  };

  return (
    <div className="h-full w-full bg-card overflow-auto relative scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
        <div className="absolute inset-0 opacity-[0.02] pointer-events-none" 
             style={{ backgroundImage: 'radial-gradient(circle, #fff 1px, transparent 1px)', backgroundSize: '20px 20px' }} 
        />
        {renderContent()}
    </div>
  );
};

export default UniversalWidget;