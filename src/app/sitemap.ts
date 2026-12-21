import { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { getAllBlogSlugs } from '@/sanity/queries';
import { getPublicDesignerSlugs, getPublicGownSlugs } from '@/lib/catalogue';
import { comingSoonHostFromHeaders, isComingSoonHold } from '@/lib/coming-soon';
import { siteConfig } from '@/lib/config';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = siteConfig.url;
  const homepageEntry = {
    url: baseUrl,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: 1.0,
  };

  // During the Coming Soon hold, inner routes serve a duplicate holding page.
  // List only the indexable homepage until the same toggle turns the hold off.
  if (isComingSoonHold({ host: comingSoonHostFromHeaders(headers()) })) {
    return [homepageEntry];
  }

  const staticRoutes = [
    homepageEntry,
    { url: `${baseUrl}/designers`, lastModified: new Date(), changeFrequency: 'weekly' as const, priority: 0.9 },
    { url: `${baseUrl}/booking`, lastModified: new Date(), changeFrequency: 'monthly' as const, priority: 0.9 },
    { url: `${baseUrl}/about`, lastModified: new Date(), changeFrequency: 'monthly' as const, priority: 0.8 },
    { url: `${baseUrl}/experience`, lastModified: new Date(), changeFrequency: 'monthly' as const, priority: 0.8 },
    { url: `${baseUrl}/faq`, lastModified: new Date(), changeFrequency: 'monthly' as const, priority: 0.7 },
    { url: `${baseUrl}/contact`, lastModified: new Date(), changeFrequency: 'monthly' as const, priority: 0.7 },
    { url: `${baseUrl}/gowns`, lastModified: new Date(), changeFrequency: 'monthly' as const, priority: 0.5 },
    { url: `${baseUrl}/gallery`, lastModified: new Date(), changeFrequency: 'weekly' as const, priority: 0.5 },
  ];

  const [gownSlugs, designerSlugs, blogSlugs] = await Promise.all([
    getPublicGownSlugs(),
    getPublicDesignerSlugs(),
    getAllBlogSlugs(),
  ]);

  const gownRoutes = gownSlugs.map((slug) => ({
    url: `${baseUrl}/gowns/${slug}`,
    lastModified: new Date(),
    changeFrequency: 'monthly' as const,
    priority: 0.7,
  }));

  const designerRoutes = designerSlugs.map((slug) => ({
    url: `${baseUrl}/designers/${slug}`,
    lastModified: new Date(),
    changeFrequency: 'monthly' as const,
    priority: 0.6,
  }));

  const blogRoutes = blogSlugs.map((slug) => ({
    url: `${baseUrl}/blog/${slug}`,
    lastModified: new Date(),
    changeFrequency: 'monthly' as const,
    priority: 0.7,
  }));

  return [...staticRoutes, ...gownRoutes, ...designerRoutes, ...blogRoutes];
}
