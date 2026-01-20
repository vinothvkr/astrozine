import type { IconMap, SocialLink, Site } from '@/types'

export const SITE: Site = {
  title: 'astrozine',
  description:
    'A magazine theme featuring dynamic collections—the first Astro theme with comprehensive collection support. Built with Astro, Tailwind, and shadcn/ui.',
  href: 'https://astrozine.pages.dev',
  author: 'jktrn',
  locale: 'en-US',
  featuredPostCount: 2,
  postsPerPage: 3,
}

export const ANALYTICS = {
  google: import.meta.env.PUBLIC_GOOGLE_ANALYTICS_ID || '',
};

export const CAROUSEL_ITEMS = [
  {
    image: '/images/carousel/welcome-intro.svg',
    link: '/',
    alt: 'Welcome Intro',
  },
  {
    image: '/images/carousel/about.svg',
    link: '/about',
    alt: 'About',
  },
];

export const NAV_LINKS: SocialLink[] = [
  {
    href: '/about',
    label: 'about',
  },
]

export const SOCIAL_LINKS: SocialLink[] = [
  {
    href: 'https://github.com/vinothvkr',
    label: 'GitHub',
  },
  {
    href: 'https://twitter.com/_vinothvkr',
    label: 'Twitter',
  },
  {
    href: 'mailto:vinothvkr@hotmail.com',
    label: 'Email',
  },
  {
    href: '/rss.xml',
    label: 'RSS',
  },
]

export const ICON_MAP: IconMap = {
  Website: 'lucide:globe',
  GitHub: 'lucide:github',
  LinkedIn: 'lucide:linkedin',
  Twitter: 'lucide:twitter',
  Email: 'lucide:mail',
  RSS: 'lucide:rss',
}
