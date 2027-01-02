interface ChoicesProps {
  options: string[];
  onPick: (text: string) => void;
  className?: string;
}

export const Choices = ({ options, onPick, className = '' }: ChoicesProps) => (
  <div role="group" aria-label="Tap a reply" className={`flex flex-wrap gap-2 ${className}`}>
    {options.map((option) => (
      <button key={option} onClick={() => onPick(option)} className="min-h-12 rounded-[22px_18px_24px_19px] bg-[#c3dacf] px-5 py-2.5 text-left font-semibold leading-snug text-foreground transition-colors hover:bg-foreground hover:text-white">{option}</button>
    ))}
  </div>
);
