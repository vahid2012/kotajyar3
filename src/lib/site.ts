export const SITE = {
  name: 'کوتاژیار',
  nameLatin: 'Kotajyar',
  tagline: 'Akay Holding',
  slogan: 'شفافیت در ارتباط، اطمینان در مسیر همکاری',
  domain: 'kotajyar.ir',
  url: 'https://kotajyar.ir',
  description:
    'سامانه ثبت، بررسی اولیه و هماهنگی درخواست‌های صادراتی، وارداتی و مبادله کالا به کالا، همراه با خدمات منبع‌یابی محصولات و فرصت‌های تهاتر تجاری.',
  ogImage: '/og-image.svg',
} as const;

export const CONTACT = {
  organization: 'Akay Holding',
  mobile: '09143403431',
  office: '04433465524',
  email: 'sanat.abr@gmail.com',
  address: 'استان آذربایجان غربی، ارومیه، خیابان تیلا، پلاک ۹',
  whatsapp: 'https://wa.me/989143403431',
  whatsappIntl: '+98 914 340 34 31',
} as const;

export type NavItem = { label: string; href: string };

export const NAV_MAIN: NavItem[] = [
  { label: 'خانه', href: '/' },
  { label: 'بازار تهاتر', href: '/tahator-barter/' },
  { label: 'درخواست‌های کوتاژی', href: '/requests' },
  { label: 'خدمات و تعرفه‌ها', href: '/services' },
  { label: 'مراحل همکاری', href: '/how-it-works' },
  { label: 'مرکز دانش', href: '/knowledge/' },
  { label: 'درباره ما', href: '/about' },
  { label: 'تماس با ما', href: '/contact' },
];

export const NAV_FOOTER: NavItem[] = [
  ...NAV_MAIN,
  { label: 'درخواست کوتاژ صادراتی', href: '/request/export' },
  { label: 'درخواست کوتاژ وارداتی', href: '/request/import' },
  { label: 'تعرفه خدمات و کارمزدها', href: '/fees' },
  { label: 'راهنمای بررسی مدارک', href: '/document-review' },
  { label: 'قوانین و حریم خصوصی', href: '/terms' },
];

export const LEGAL_NOTE = `
ثبت درخواست در کوتاژیار به معنای تأیید اصالت مدارک، تضمین امکان‌پذیری معامله یا تضمین نتیجه تجاری نیست.
ثبت درخواست صرفاً آغاز فرایند بررسی اولیه و هماهنگی ارتباط تجاری است.
`.trim();

export const DISCLAIMER_SHORT =
  'ثبت درخواست به معنای تضمین نتیجه تجاری نیست و صرفاً آغاز فرایند بررسی اولیه و هماهنگی است.';
