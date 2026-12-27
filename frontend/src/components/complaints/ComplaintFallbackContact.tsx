import { MessageCircle, Phone } from 'lucide-react';
import { useEffect, useState } from 'react';
import { INITIAL_WEBSITE_CONTACT } from '../../data/adminRestaurantOps';
import { restaurantConfig } from '../../data/config';
import { apiUrl } from '../../lib/apiClient';

interface ContactNumbers {
  phone: string;
  whatsapp: string;
}

function cleanPhoneValue(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/to be provided|to be confirmed|sample|demo|placeholder/i.test(trimmed)) {
    return null;
  }
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 7) return null;
  return trimmed;
}

function toTelHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}

function toWhatsAppHref(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  const international = digits.startsWith('0') && digits.length === 11
    ? `92${digits.slice(1)}`
    : digits;
  return `https://wa.me/${international}`;
}

function getDefaultNumbers(): ContactNumbers {
  return {
    phone:
      cleanPhoneValue(restaurantConfig.phone) ??
      cleanPhoneValue(INITIAL_WEBSITE_CONTACT.phone) ??
      '',
    whatsapp:
      cleanPhoneValue(restaurantConfig.whatsapp) ??
      cleanPhoneValue(INITIAL_WEBSITE_CONTACT.whatsapp) ??
      '',
  };
}

export function ComplaintFallbackContact() {
  const [numbers, setNumbers] = useState<ContactNumbers>(getDefaultNumbers);

  useEffect(() => {
    let active = true;
    void fetch(apiUrl('/api/catalog/content'))
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { data?: { contact?: { phone?: string; whatsapp?: string } } } | null) => {
        if (!active || !json?.data?.contact) return;
        const livePhone = cleanPhoneValue(json.data.contact.phone);
        const liveWhatsapp = cleanPhoneValue(json.data.contact.whatsapp);
        setNumbers((prev) => ({
          phone: livePhone ?? prev.phone,
          whatsapp: liveWhatsapp ?? prev.whatsapp,
        }));
      })
      .catch(() => {
        // Keep configured/default website contact numbers
      });

    return () => {
      active = false;
    };
  }, []);

  if (!numbers.phone && !numbers.whatsapp) {
    return null;
  }

  return (
    <div className="mt-3 rounded-input border border-border bg-cream/75 p-3.5 text-left space-y-2">
      <p className="text-xs font-bold uppercase tracking-wide text-ink">
        Contact Sha G Directly
      </p>
      <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2">
        {numbers.phone && (
          <a
            href={toTelHref(numbers.phone)}
            className="inline-flex items-center justify-center gap-2 min-h-[40px] px-3.5 py-2 rounded-pill border border-border bg-surface hover:border-primary text-xs sm:text-sm font-bold text-ink hover:text-primary transition-colors tabular-nums"
          >
            <Phone className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
            <span>Phone: {numbers.phone}</span>
          </a>
        )}
        {numbers.whatsapp && (
          <a
            href={toWhatsAppHref(numbers.whatsapp)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 min-h-[40px] px-3.5 py-2 rounded-pill border border-success/35 bg-emerald-50 hover:bg-emerald-100 text-xs sm:text-sm font-bold text-success transition-colors tabular-nums"
          >
            <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>WhatsApp: {numbers.whatsapp}</span>
          </a>
        )}
      </div>
    </div>
  );
}
