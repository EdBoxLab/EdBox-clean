import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { TALKS } from '../../../talks';
import { TalkRoom } from './TalkRoom';

interface TopicPageProps {
  params: Promise<{ topic: string }>;
}

const find = async (params: TopicPageProps['params']) => {
  const { topic } = await params;
  return TALKS.find(({ slug }) => slug === topic) ?? notFound();
};

export const dynamicParams = false;
export const generateStaticParams = () => TALKS.map(({ slug }) => ({ topic: slug }));

export const generateMetadata = async ({ params }: TopicPageProps): Promise<Metadata> => {
  const { slug, turns: [{ ask, say }] } = await find(params);
  const url = `/learn/${slug}/`;
  return {
    title: `${ask} · EdBox`,
    description: say,
    alternates: { canonical: url },
    openGraph: { type: 'article', siteName: 'EdBox', url, title: ask, description: say },
  };
};

export default async function TopicPage({ params }: TopicPageProps) {
  return <TalkRoom slug={(await find(params)).slug} />;
}
