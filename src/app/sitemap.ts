import type { MetadataRoute } from 'next';
import { seoConfig } from '@/lib/seo/config';

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return [
    { url: seoConfig.siteUrl, lastModified, changeFrequency: 'weekly', priority: 1 },
    { url: `${seoConfig.siteUrl}/about`, lastModified, changeFrequency: 'monthly', priority: 0.6 },
  ];
}
