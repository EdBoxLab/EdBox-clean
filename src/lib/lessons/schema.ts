import { z } from 'zod';

export const CANVAS = { width: 1000, height: 760 };
export const WAYS = ['show', 'tell', 'try'] as const;
export type Way = (typeof WAYS)[number];

const text = (max: number) => z.string().trim().min(1).transform((value) => value.slice(0, max));
const across = z.coerce.number().transform((value) => Math.max(-40, Math.min(CANVAS.width + 40, value)));
const down = z.coerce.number().transform((value) => Math.max(-40, Math.min(CANVAS.height + 40, value)));
const radius = z.coerce.number().transform((value) => Math.max(2, Math.min(600, value)));
const step = z.coerce.number().int().min(0).max(5).catch(0);
const point = z.tuple([across, down]);

const mark = z.object({
  step,
  kind: z.enum(['line', 'shape', 'ellipse', 'arrow']),
  points: z.array(point).max(60).optional(),
  x: across.optional(),
  y: down.optional(),
  rx: radius.optional(),
  ry: radius.optional(),
  fill: z.string().regex(/^#[0-9a-f]{6}$/i).optional().catch(undefined),
  sharp: z.boolean().optional(),
  bold: z.boolean().optional(),
}).refine(({ kind, points, x, y, rx }) => kind === 'ellipse'
  ? x !== undefined && y !== undefined && rx !== undefined
  : (points?.length ?? 0) >= (kind === 'shape' ? 3 : 2));

const label = z.object({ step, text: text(44), x: across, y: down });

const keepValid = <T extends z.ZodTypeAny>(item: T, max: number) => z.array(z.unknown())
  .transform((items) => items.flatMap((value) => {
    const result = item.safeParse(value);
    return result.success ? [result.data as z.output<T>] : [];
  }).slice(0, max));

const quiz = z.object({
  question: text(240),
  options: z.array(z.object({ text: text(120), reply: text(260), correct: z.boolean().catch(false) })).min(2).max(4),
}).refine(({ options }) => options.filter(({ correct }) => correct).length === 1);

export const lessonSchema = z.object({
  subject: text(24),
  title: text(80),
  steps: z.array(z.object({ heading: text(90), body: text(420), simpler: text(260) })).min(3).max(5),
  quiz,
  story: z.object({ title: text(90), paragraphs: z.array(text(500)).min(2).max(5) }),
  drawing: z.object({ marks: keepValid(mark, 90), labels: keepValid(label, 16) })
    .refine(({ marks }) => marks.length >= 6),
});

export type LessonContent = z.infer<typeof lessonSchema> & { play?: string };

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
