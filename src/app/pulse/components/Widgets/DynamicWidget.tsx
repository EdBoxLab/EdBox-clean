import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Genie } from '@/components/brand/Genie';
import { interactionTracker } from '../../services/interaction-tracker';
import { WIDGET_DOCUMENT, loadWidgetRuntime, type WidgetMessage } from './widget-sandbox';

interface DynamicWidgetProps {
  code: string;
  data?: Record<string, unknown>;
  onUpdate?: (newData: Record<string, unknown>) => void;
  onFix?: (error: string) => void;
}

export const DynamicWidget: React.FC<DynamicWidgetProps> = ({ code, data, onUpdate, onFix }) => {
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
        console.error('Activity failed:', event.data.message);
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
    <div className="relative h-full w-full overflow-hidden bg-white">
      <iframe
        ref={frameRef}
        title="Interactive widget"
        sandbox="allow-scripts"
        referrerPolicy="no-referrer"
        srcDoc={WIDGET_DOCUMENT}
        className="h-full w-full border-0"
      />
      {!isRendered && !error && (
        <div role="status" className="absolute inset-0 grid place-items-center bg-white"><Genie className="h-20 w-20" isThinking /></div>
      )}
      {error && (
        <div role="alert" className="absolute inset-0 grid place-items-center bg-white p-6 text-center">
          <div>
            <p className="text-lg font-semibold">This one didn’t come out right.</p>
            {onFix && <button onClick={() => onFix(error)} className="btn btn-fill mt-4">Have another go</button>}
          </div>
        </div>
      )}
    </div>
  );
};
