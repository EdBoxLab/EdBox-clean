export interface LessonProgress {
  title?: string;
  headings?: string[];
  marks?: number;
}

export class SignedOut extends Error {}

type JobEvent<T> = { type: 'progress'; progress: LessonProgress } | { type: 'error'; error: string } | ({ type: 'done' } & T);

const LOST = 'The connection dropped. Try again.';

export const runJob = async <T>(url: string, body: object, onProgress?: (progress: LessonProgress) => void): Promise<T> => {
  const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    .catch(() => { throw new Error('You seem to be offline. Try again when you’re back.'); });
  if (response.status === 401) throw new SignedOut();
  if (!response.ok || !response.body) {
    const { error } = await response.json().catch(() => ({ error: '' }));
    throw new Error(error || 'Genie is having a rest. Try again in a moment.');
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let waiting = '';
  while (true) {
    const { done, value } = await reader.read().catch(() => { throw new Error(LOST); });
    if (done) throw new Error(LOST);
    const lines = (waiting + value).split('\n');
    waiting = lines.pop() ?? '';
    for (const line of lines.filter(Boolean)) {
      const event = JSON.parse(line) as JobEvent<T>;
      if (event.type === 'progress') onProgress?.(event.progress);
      if (event.type === 'error') throw new Error((event as { error: string }).error);
      if (event.type === 'done') return event as T;
    }
  }
};
