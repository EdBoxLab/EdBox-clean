'use client';

import { useState, type FormEvent } from 'react';

export const AskGenie = ({ lessonId, step }: { lessonId: string; step: number }) => {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [isThinking, setIsThinking] = useState(false);

  const ask = async (event: FormEvent) => {
    event.preventDefault();
    if (!question.trim() || isThinking) return;
    setIsThinking(true);
    setAnswer('');
    const response = await fetch(`/api/lessons/${lessonId}/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, step }),
    }).then((reply) => reply.json()).catch(() => ({ error: 'You seem to be offline. Try again when you’re back.' }));
    setAnswer(response.answer ?? response.error);
    if (response.answer) setQuestion('');
    setIsThinking(false);
  };

  return (
    <div>
      <div role="status">
        {isThinking && <div className="pen mb-3">Hmm, let me think</div>}
        {answer && <p className="mb-3 max-h-40 overflow-y-auto rounded-[22px_18px_24px_19px] bg-secondary px-4 py-3">{answer}</p>}
      </div>
      <form onSubmit={ask} className="askbox">
        <input value={question} onChange={(event) => setQuestion(event.target.value)} aria-label="Ask about this lesson" placeholder="Ask about any part" />
        <button className="btn btn-fill min-h-11 px-5 py-2" disabled={isThinking}>Ask</button>
      </form>
    </div>
  );
};
