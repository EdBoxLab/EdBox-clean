'use client';

import { useEffect, useRef, useState } from 'react';
import { Eraser, Pencil, Trash2 } from 'lucide-react';
import { Markdown } from '@/components/Markdown';
import styles from '../../pulse.module.css';

interface SmartBoardProps {
  data?: { content?: string; imageData?: string; action?: 'clear' | 'write'; [key: string]: any };
  onUpdate?: (data: Record<string, any>) => void;
}

const INKS = ['#123f3b', '#2f7f73', '#c24a33', '#3f7fae'];

const SmartBoard = ({ data = {}, onUpdate }: SmartBoardProps) => {
  const { content = '', imageData, action } = data;
  const pageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDown = useRef(false);
  const [tool, setTool] = useState<'read' | 'pen' | 'eraser'>(content ? 'read' : 'pen');
  const [ink, setInk] = useState(INKS[0]);

  useEffect(() => {
    const page = pageRef.current;
    const canvas = canvasRef.current;
    if (!page || !canvas) return;

    const fit = () => {
      const { offsetWidth, offsetHeight } = page;
      if (canvas.width === offsetWidth && canvas.height === offsetHeight) return;
      const saved = document.createElement('canvas');
      saved.width = canvas.width;
      saved.height = canvas.height;
      if (canvas.width && canvas.height) saved.getContext('2d')?.drawImage(canvas, 0, 0);
      canvas.width = offsetWidth;
      canvas.height = offsetHeight;
      if (saved.width && saved.height) canvas.getContext('2d')?.drawImage(saved, 0, 0);
    };

    fit();
    if (imageData) {
      const image = new Image();
      image.onload = () => canvas.getContext('2d')?.drawImage(image, 0, 0);
      image.src = imageData;
    }
    const observer = new ResizeObserver(fit);
    observer.observe(page);
    return () => observer.disconnect();
  }, []);

  const clearInk = () => {
    const canvas = canvasRef.current;
    canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    onUpdate?.({ imageData: undefined });
  };

  useEffect(() => {
    if (action === 'clear') clearInk();
  }, [action]);

  const draw = (event: React.PointerEvent<HTMLCanvasElement>, isStart = false) => {
    const context = canvasRef.current?.getContext('2d');
    if (!context || (!isStart && !isDown.current)) return;
    const { offsetX, offsetY } = event.nativeEvent;
    if (isStart) {
      isDown.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      context.beginPath();
      context.moveTo(offsetX, offsetY);
    }
    context.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over';
    context.lineWidth = tool === 'eraser' ? 28 : 3;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.strokeStyle = ink;
    context.lineTo(offsetX, offsetY);
    context.stroke();
  };

  const finish = () => {
    if (!isDown.current) return;
    isDown.current = false;
    onUpdate?.({ imageData: canvasRef.current?.toDataURL() });
  };

  const isDrawing = tool !== 'read';

  return (
    <div className="relative min-h-full">
      <div className="sticky top-3 z-20 flex h-0 justify-end pr-3">
        <div className="flex h-12 items-center gap-1 rounded-[28px_23px_30px_25px] bg-accent p-1">
          {isDrawing && (
            <>
              {INKS.map((color) => (
                <button key={color} onClick={() => { setInk(color); setTool('pen'); }} aria-label={`Ink ${color}`} aria-pressed={tool === 'pen' && ink === color} className="flex h-9 w-8 items-center justify-center rounded-lg aria-pressed:bg-muted">
                  <span className="h-4 w-4 rounded-full" style={{ backgroundColor: color }} />
                </button>
              ))}
              <button onClick={() => setTool('eraser')} aria-label="Eraser" aria-pressed={tool === 'eraser'} className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground aria-pressed:bg-muted aria-pressed:text-foreground"><Eraser size={18} aria-hidden /></button>
              <button onClick={clearInk} aria-label="Clear drawing" className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:text-destructive"><Trash2 size={18} aria-hidden /></button>
            </>
          )}
          <button onClick={() => setTool(isDrawing ? 'read' : 'pen')} className="flex h-9 items-center gap-2 rounded-[22px_18px_24px_19px] px-3 font-semibold hover:bg-accent">
            {isDrawing ? 'Done' : <><Pencil size={16} aria-hidden /> Draw</>}
          </button>
        </div>
      </div>

      <div ref={pageRef} className="relative min-h-[70vh] px-[clamp(20px,5vw,72px)] pb-20 pt-20 lg:pt-14">
        <div className={`max-w-[66ch] ${styles.sheet}`}><Markdown>{content}</Markdown></div>
        <canvas
          ref={canvasRef}
          onPointerDown={(event) => draw(event, true)}
          onPointerMove={draw}
          onPointerUp={finish}
          onPointerCancel={finish}
          className={`absolute inset-0 z-10 ${isDrawing ? 'cursor-crosshair touch-none' : 'pointer-events-none'}`}
        />
      </div>
    </div>
  );
};

export default SmartBoard;
