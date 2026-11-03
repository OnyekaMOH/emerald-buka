// ---- Business rules (from the project brief) ----
export const PICKUP_FEE_NGN = 0;
export const RIDER_DELIVERY_FEE_NGN = 2000;
/** 1 loyalty point per ₦200 spent, delivery fee excluded */
export const LOYALTY_NAIRA_PER_POINT = 200;

// ---- Site details ----
export const SITE = {
  name: 'Emerald Buka',
  tagline: 'Fresh buka meals, ordered in minutes.',
  // REPLACE: real restaurant details before deployment
  address: 'REPLACE: restaurant address',
  phone: 'REPLACE: phone number',
  email: 'REPLACE: contact email',
  hours: 'REPLACE: opening hours',
} as const;
