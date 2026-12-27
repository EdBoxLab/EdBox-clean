import { cleanJsonResponse, generateWithFallback } from '@/lib/ai-providers';
import { ASK_SYSTEM, askPrompt, LESSON_SYSTEM, lessonPrompt, PLAY_SYSTEM, playPrompt, type Learner } from './prompts';
import { lessonSchema, type Lesson, type LessonContent } from './schema';

const parse = (text: string): unknown => JSON.parse(cleanJsonResponse(text));

const attempt = async <T>(make: () => Promise<T>): Promise<T> => {
  try {
    return await make();
  } catch (error) {
    console.error('Lesson attempt failed, trying once more:', error instanceof Error ? error.message.slice(0, 400) : error);
    return make();
  }
};

export const createLesson = (topic: string, learner: Learner): Promise<LessonContent> => attempt(async () => {
  const { text } = await generateWithFallback({
    prompt: lessonPrompt(topic, learner),
    systemPrompt: LESSON_SYSTEM,
    schema: true,
    maxTokens: 12000,
  });
  return lessonSchema.parse(parse(text));
});

export const answerQuestion = async (lesson: Lesson, question: string) => {
  const { text } = await generateWithFallback({ prompt: askPrompt(lesson, question), systemPrompt: ASK_SYSTEM, maxTokens: 1000 });
  return text.trim();
};

export const createPlay = (lesson: Lesson): Promise<string> => attempt(async () => {
  const { text } = await generateWithFallback({ prompt: playPrompt(lesson), systemPrompt: PLAY_SYSTEM, schema: true, maxTokens: 9000 });
  const { code } = parse(text) as { code?: unknown };
  if (typeof code !== 'string' || !code.includes('=>')) throw new Error('The activity had no code');
  return code;
});
