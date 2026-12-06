// ---- Business rules (from the project brief) ----
export const PICKUP_FEE_NGN = 0;
export const RIDER_DELIVERY_FEE_NGN = 2000;
/** 1 loyalty point per ₦200 spent, delivery fee excluded */
export const LOYALTY_NAIRA_PER_POINT = 200;

// ---- Site details ----
export const SITE = {
  name: 'Emerald Buka',
  tagline: 'Fresh buka meals, ordered in minutes.',
  address: 'No. 21, Wire Road, Benin City, Edo State',
  phone: '091555222111',
  email: 'cohortemeraldgroup@gmail.com',
  hours: '8am to 6pm',
  /** Full TikTok address, for example https://www.tiktok.com/@yourname. Leave empty to hide the icon. */
  tiktokUrl: 'https://www.tiktok.com/@emerald.buka',
} as const;

/** Opens a new Gmail message to the restaurant (works when Gmail is signed in or asks to sign in) */
export const GMAIL_COMPOSE_URL = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(SITE.email)}`;
