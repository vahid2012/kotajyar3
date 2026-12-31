
export interface SeoProps {
  title: string;
  description: string;
  pathname: string;
  /** Optional relative path for social sharing image */
  ogImage?: string;
  noindex?: boolean;
  ogType?: 'website' | 'article';
}

const SITE_URL = 'https://kotajyar.ir';

export function buildSeo({
  title,
  pathname,
  ogImage,
  noindex,
  ogType,
}: SeoProps) {
  const canonical = new URL(
    pathname,
    SITE_URL
  ).href.replace(/\/$/, '');

  const image = new URL(
    ogImage ?? '/og-image.svg',
    SITE_URL
  ).href;

  return {
    canonical,
    image,
    fullTitle: title.includes('کوتاژیار')
      ? title
      : `${title} | کوتاژیار`,
    noindex: noindex ?? false,
    ogType: ogType ?? 'website',
  };
}
