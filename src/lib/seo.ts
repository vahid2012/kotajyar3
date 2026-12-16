export interface SeoProps {
  title: string;
  description: string;
  pathname: string;
  /** Optional relative path like 'knowledge/export-declaration' (no leading slash) */
  ogImage?: string;
  noindex?: boolean;
}

export function buildSeo({ title, pathname, ogImage, noindex }: SeoProps) {
  const canonical = new URL(pathname, 'https://kotajyar.com').href.replace(/\/$/, '');
  const image = new URL(ogImage ?? '/og-image.svg', 'https://kotajyar.com').href;
  return {
    canonical,
    image,
    fullTitle: title.includes('کوتاژیار') ? title : `${title} | کوتاژیار`,
    noindex: noindex ?? false,
  };
}
