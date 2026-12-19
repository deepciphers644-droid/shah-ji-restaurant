import type { RestaurantConfig } from '../types/index.ts';

/*
 * Central restaurant configuration for Sha G (Lahore).
 * Placeholder values marked "to be provided" / "to be confirmed with client"
 * must be replaced with client-approved details before production launch.
 */
export const restaurantConfig: RestaurantConfig = {
  brandName: 'Sha G',
  city: 'Lahore',
  country: 'Pakistan',
  phone: 'Phone to be provided',
  whatsapp: 'WhatsApp to be provided',
  email: 'Email to be provided',
  openingHours: 'Opening hours to be provided',
  socialLinks: [
    { label: 'Instagram', value: 'To be provided' },
    { label: 'Facebook', value: 'To be provided' },
    { label: 'TikTok', value: 'To be provided' },
  ],
  taxRate: 0,
  minimumOrder: null,
  paymentMethods: [
    {
      id: 'cod',
      label: 'Cash on Delivery / Pick-Up',
      note: 'Pay when you receive',
    },
    {
      id: 'card-on-delivery',
      label: 'Card on Delivery',
      note: 'Pay by card at your door',
    },
    {
      id: 'online-transfer',
      label: 'Bank / Mobile Wallet Transfer',
      note: 'Send via bank or wallet',
      isOnline: true,
    },
  ],
  paymentConfirmationNote:
    'Payment methods, tax rates, and minimum order rules are placeholders to be confirmed with client.',
};
