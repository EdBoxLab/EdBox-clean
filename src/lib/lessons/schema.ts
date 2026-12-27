export const CANVAS = { width: 1000, height: 760 };

export type Way = 'show' | 'tell' | 'try';

export interface LessonMark {
  step: number;
  kind: 'line' | 'shape' | 'ellipse' | 'arrow';
  points?: [number, number][];
  x?: number;
  y?: number;
  rx?: number;
  ry?: number;
  fill?: string;
  sharp?: boolean;
  bold?: boolean;
}

export interface LessonContent {
  subject: string;
  title: string;
  steps: { heading: string; body: string; simpler: string }[];
  quiz: { question: string; options: { text: string; reply: string; correct: boolean }[] };
  story: { title: string; paragraphs: string[] };
  drawing: { marks: LessonMark[]; labels: { step: number; text: string; x: number; y: number }[] };
  play?: string;
}

export interface LessonProgress {
  title?: string;
  headings?: string[];
  marks?: number;
}

export interface LessonSummary {
  id: string;
  title: string;
  subject: string;
  step: number;
  finished_at: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface Lesson extends LessonSummary {
  topic: string;
  way: Way;
  content: LessonContent;
}
