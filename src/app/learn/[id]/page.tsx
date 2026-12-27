import { LessonView } from './LessonView';

export default async function LessonPage({ params }: { params: Promise<{ id: string }> }) {
  return <LessonView id={(await params).id} />;
}
