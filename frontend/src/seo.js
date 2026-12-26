/*
 * Every public page's title and description: the browser tab, search engines,
 * and the preview when a link is shared. The build writes them to seo.json
 * (scripts/write-seo.mjs), where Laravel reads them (the kit's PageTags),
 * since WhatsApp and the others don't run the app. Plain JavaScript only: the
 * build reads this file without Vite.
 */
export const seo = {
  origin: 'https://najenga.okjtech.co.ke',
  siteName: 'Najenga',
  locale: 'en_KE',
  defaultTitle: 'Najenga | Construction project management',
  defaultDescription: 'What was spent and on what, how the site is coming along, the plans and permits, and who is doing what — for every construction project.',
  // Made from the home page's photo and words: 1200 by 630, JPG, under 300 KB.
  image: { src: '/share.jpg', width: 1200, height: 630, alt: 'The timber frame of a roof going up, with the words: Build it right. Keep every shilling in sight.' },
  pages: {
    '/': { title: 'Najenga | Construction project management', description: 'Construction project management: every shilling, the site week by week, the paperwork and the people, in one calm place.' },
    '/for-homeowners': { title: 'For homeowners | Najenga', description: 'Follow your build from anywhere, and know where every shilling went.' },
    '/for-contractors': { title: 'For contractors | Najenga', description: 'Every site, crew and client under one sign-in.' },
    '/privacy': { title: 'Privacy Policy | Najenga', description: 'How Najenga handles your account and project data.' },
    '/terms': { title: 'Terms of Service | Najenga', description: 'The terms for using Najenga.' },
  },
  resolve: () => undefined,
};

/** Pages people can open but search engines leave out. */
const UNLISTED = {
  '/login': { title: 'Sign in | Najenga', description: 'Sign in to see your projects.', indexable: false },
  '/register': { title: 'Get started | Najenga', description: 'Create your account and start your first project.', indexable: false },
};

/** What the build writes for the server. */
export const forServer = () => ({ ...seo, pages: { ...seo.pages, ...UNLISTED } });
