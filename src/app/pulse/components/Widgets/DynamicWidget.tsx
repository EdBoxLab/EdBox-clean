import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { interactionTracker } from '../../services/interaction-tracker';
import { WIDGET_DOCUMENT, loadWidgetRuntime, type WidgetMessage } from './widget-sandbox';

interface DynamicWidgetProps {
  code: string;
  data?: Record<string, unknown>;
  onUpdate?: (newData: Record<string, unknown>) => void;
}

export const DynamicWidget: React.FC<DynamicWidgetProps> = ({ code, data, onUpdate }) => {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const onUpdateRef = useRef(onUpdate);
  const [isReady, setIsReady] = useState(false);
  const [isRendered, setIsRendered] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    onUpdateRef.current = onUpdate;
  }, [onUpdate]);

  const handleMessage = useCallback((event: MessageEvent<WidgetMessage>) => {
    if (!frameRef.current || event.source !== frameRef.current.contentWindow) return;

    switch (event.data?.type) {
      case 'waiting':
        loadWidgetRuntime()
          .then((runtime) => frameRef.current?.contentWindow?.postMessage({ type: 'boot', runtime }, '*'))
          .catch((loadError: Error) => setError(loadError.message));
        break;
      case 'ready':
        setIsReady(true);
        break;
      case 'rendered':
        setIsRendered(true);
        setError(null);
        break;
      case 'error':
        setError(String(event.data.message));
        break;
      case 'update': {
        const { code: _code, ...changes } = event.data.data ?? {};
        onUpdateRef.current?.(changes);
        interactionTracker.log({
          type: 'click',
          widgetType: 'CUSTOM_GENERATED',
          details: `User interacted with custom widget. Keys: ${Object.keys(changes).join(', ')}`,
        });
        break;
      }
    }
  }, []);

  useEffect(() => {
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [handleMessage]);

  useEffect(() => {
    if (!isReady || !code) return;
    const timer = setTimeout(() => {
      const safeData = JSON.parse(JSON.stringify(data ?? {}));
      frameRef.current?.contentWindow?.postMessage({ type: 'render', code, data: safeData }, '*');
    }, 150);
    return () => clearTimeout(timer);
  }, [isReady, code, data]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-card">
      <iframe
        ref={frameRef}
        title="Interactive widget"
        sandbox="allow-scripts"
        referrerPolicy="no-referrer"
        srcDoc={WIDGET_DOCUMENT}
        className="h-full w-full border-0"
      />
      {!isRendered && !error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-card text-muted-foreground">
          <Loader2 size={32} className="animate-spin" />
          <span className="text-[15px]">Building your widget...</span>
        </div>
      )}
      {error && (
        <div className="absolute inset-0 overflow-auto bg-card p-6 text-[15px]">
          <div className="mb-3 flex items-center gap-2 text-destructive">
            <AlertCircle size={18} />
            <span className="font-semibold">This activity didn&apos;t load</span>
          </div>
          <p className="whitespace-pre-wrap rounded-lg bg-muted p-4 font-mono text-sm">{error}</p>
        </div>
      )}
    </div>
  );
};
