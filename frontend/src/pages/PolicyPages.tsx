import { ArrowLeft, FileText, Lock, RefreshCw, ShieldCheck } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../components/ui';
import { restaurantConfig } from '../data/config';

function PolicyBrandBadge() {
  const [logoFailed, setLogoFailed] = useState(false);

  if (!logoFailed) {
    return (
      <picture>
        <source
          type="image/webp"
          srcSet="/images/sha-g-logo-200w.webp 200w, /images/sha-g-logo-400w.webp 400w"
          sizes="80px"
        />
        <img
          src="/images/sha-g-logo.png"
          alt="Sha G Fast Food logo"
          width={394}
          height={240}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setLogoFailed(true)}
          className="h-9 sm:h-11 w-auto object-contain block"
        />
      </picture>
    );
  }

  return (
    <span className="font-display text-2xl tracking-tight uppercase text-[#1A1A1A] leading-none">
      <span className="text-[#D9232D]">Sha</span> G
    </span>
  );
}

interface PolicySection {
  title: string;
  body: string[];
}

interface PolicyLayoutProps {
  docTitle: string;
  eyebrow: string;
  headingPrefix: string;
  headingAccent: string;
  subtitle: string;
  icon: ReactNode;
  lastUpdated: string;
  sections: PolicySection[];
  activePath: '/privacy' | '/terms' | '/cancellation-policy';
}

function PolicyLayout({
  docTitle,
  eyebrow,
  headingPrefix,
  headingAccent,
  subtitle,
  icon,
  lastUpdated,
  sections,
  activePath,
}: PolicyLayoutProps) {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    document.title = `${docTitle} | Sha G Fast Food`;
  }, [docTitle]);

  return (
    <div className="w-full max-w-[960px] mx-auto space-y-8 -mt-2 sm:-mt-6 md:-mt-10 -mb-2 sm:-mb-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/menu"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-[#D9232D] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Menu</span>
        </Link>
        <span className="text-xs font-medium text-muted">Last updated: {lastUpdated}</span>
      </div>

      <section className="rounded-[24px] bg-[#1A1A1A] text-white p-6 sm:p-10 shadow-[0_14px_34px_rgba(26,26,26,0.16)] space-y-4">
        <div className="flex flex-wrap items-center gap-3.5">
          <div className="inline-flex items-center justify-center rounded-[14px] bg-[#FFF6EE] px-3 py-1.5 shadow-sm">
            <PolicyBrandBadge />
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-bold uppercase tracking-[0.18em] text-[#F6B800]">
            {icon}
            <span>{eyebrow}</span>
          </span>
        </div>

        <h1 className="font-display text-[36px] sm:text-[48px] leading-[1.02] text-white uppercase tracking-tight">
          {headingPrefix} <span className="text-[#D9232D]">{headingAccent}</span>
        </h1>
        <p className="text-sm sm:text-base text-white/85 leading-relaxed max-w-2xl">
          {subtitle}
        </p>
      </section>

      <div className="space-y-4 sm:space-y-5">
        {sections.map((section, idx) => (
          <Card key={section.title} className="p-5 sm:p-7 space-y-2.5">
            <h2 className="font-display text-xl sm:text-2xl text-ink tracking-tight">
              <span className="text-[#D9232D] mr-2 tabular-nums">
                {String(idx + 1).padStart(2, '0')}.
              </span>
              {section.title}
            </h2>
            <div className="space-y-2 text-sm sm:text-[15px] text-body leading-relaxed">
              {section.body.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
          </Card>
        ))}
      </div>

      <Card className="p-5 sm:p-7 bg-[#FFF6EE] border-[#EADFCF] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h3 className="font-display text-xl text-ink tracking-tight">
            Need Help With an Order?
          </h3>
          <p className="text-sm text-body">
            Review our related policies or reach out directly to our customer care team.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {activePath !== '/privacy' && (
            <Link
              to="/privacy"
              className="inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-pill border border-border bg-white hover:border-[#D9232D] text-xs sm:text-sm font-bold text-ink hover:text-[#D9232D] transition-colors"
            >
              Privacy Policy
            </Link>
          )}
          {activePath !== '/terms' && (
            <Link
              to="/terms"
              className="inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-pill border border-border bg-white hover:border-[#D9232D] text-xs sm:text-sm font-bold text-ink hover:text-[#D9232D] transition-colors"
            >
              Terms &amp; Conditions
            </Link>
          )}
          {activePath !== '/cancellation-policy' && (
            <Link
              to="/cancellation-policy"
              className="inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-pill border border-border bg-white hover:border-[#D9232D] text-xs sm:text-sm font-bold text-ink hover:text-[#D9232D] transition-colors"
            >
              Cancellation Policy
            </Link>
          )}
          <Link
            to="/submit-complaint"
            className="inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-pill bg-[#D9232D] hover:bg-[#B81C24] text-xs sm:text-sm font-bold text-white transition-colors"
          >
            Submit Complaint
          </Link>
        </div>
      </Card>
    </div>
  );
}

export function PrivacyPolicyPage() {
  return (
    <PolicyLayout
      docTitle="Privacy Policy"
      eyebrow="Your Data & Privacy"
      headingPrefix="Privacy"
      headingAccent="Policy"
      subtitle={`Learn how ${restaurantConfig.brandName} Fast Food handles the contact, location, and order information you share while browsing our menu or placing an order.`}
      icon={<Lock className="w-4 h-4" aria-hidden="true" />}
      lastUpdated="2026"
      activePath="/privacy"
      sections={[
        {
          title: 'Information You Provide',
          body: [
            'When you place an order, contact us, or submit a complaint on Sha G Fast Food, we collect the details you enter—such as your full name, phone numbers, email address, delivery address, landmarks, and order instructions.',
            'We collect only the information needed to prepare your food accurately, coordinate delivery or pick-up, verify order status, and follow up on customer support inquiries.',
          ],
        },
        {
          title: 'How We Use Order & Location Details',
          body: [
            'Your selected city, area, branch preference, and street address are used to show relevant menu availability, calculate applicable delivery charges, and route your order to the nearest Sha G kitchen.',
            'Your phone number and email address may be used to confirm order readiness, clarify special instructions, or respond to a support request or complaint you submitted.',
          ],
        },
        {
          title: 'Browser Storage & Preferences',
          body: [
            'To keep your shopping bag, saved delivery area, and recent order tracking history accessible across page refreshes, this storefront stores your preferences and order records locally in your browser storage.',
            'You can clear your saved location, cart items, or browser storage at any time directly from your browser settings.',
          ],
        },
        {
          title: 'Data Protection & Sharing',
          body: [
            'Sha G Fast Food does not sell or rent customer contact information to third-party marketers. Order details are shared solely with the staff and delivery personnel responsible for fulfilling your order.',
          ],
        },
        {
          title: 'Questions & Privacy Requests',
          body: [
            'If you have questions about how your details are handled or would like to update information submitted with a recent request, please reach out through our Contact Us or Submit a Complaint page.',
          ],
        },
      ]}
    />
  );
}

export function TermsConditionsPage() {
  return (
    <PolicyLayout
      docTitle="Terms & Conditions"
      eyebrow="Ordering Guidelines"
      headingPrefix="Terms &"
      headingAccent="Conditions"
      subtitle={`Please read these terms carefully before placing an order or using the ${restaurantConfig.brandName} Fast Food online ordering storefront.`}
      icon={<ShieldCheck className="w-4 h-4" aria-hidden="true" />}
      lastUpdated="2026"
      activePath="/terms"
      sections={[
        {
          title: 'Menu Availability & Pricing',
          body: [
            'All menu items, portion sizes, add-ons, and prices shown on the Sha G Fast Food storefront are in Pakistani Rupees (PKR) and are subject to branch availability.',
            'While we work to keep product photos, descriptions, and prices accurate, preparation styles and garnish may vary slightly based on seasonal availability.',
          ],
        },
        {
          title: 'Order Accuracy & Customer Details',
          body: [
            'When checking out, customers are responsible for providing accurate contact details, active mobile numbers, complete delivery addresses or pick-up branch notes, and payment preferences.',
            'Incomplete or unreachable contact numbers may delay order preparation or rider dispatch.',
          ],
        },
        {
          title: 'Delivery & Pick-Up Estimates',
          body: [
            'Estimated delivery and pick-up times depend on kitchen volume, order size, traffic, and weather conditions. Every order receives a unique Order ID upon confirmation so you can monitor its status on our Track Order page.',
          ],
        },
        {
          title: 'Payment Terms',
          body: [
            'Accepted payment methods shown at checkout—including Cash on Delivery / Pick-Up, Card on Delivery, and Bank / Mobile Wallet Transfer—must be settled in full upon order handover or as instructed at confirmation.',
          ],
        },
        {
          title: 'Feedback & Issue Resolution',
          body: [
            'If there is an issue with your order, packaging, or delivery experience, please submit a report via our Submit a Complaint page with your Order ID so our team can assist you promptly.',
          ],
        },
      ]}
    />
  );
}

export function CancellationPolicyPage() {
  return (
    <PolicyLayout
      docTitle="Cancellation & Refund Policy"
      eyebrow="Orders & Refunds"
      headingPrefix="Cancellation &"
      headingAccent="Refund Policy"
      subtitle={`How order changes, cancellations, and issue resolutions are handled at ${restaurantConfig.brandName} Fast Food.`}
      icon={<RefreshCw className="w-4 h-4" aria-hidden="true" />}
      lastUpdated="2026"
      activePath="/cancellation-policy"
      sections={[
        {
          title: 'Cancelling an Order Before Preparation',
          body: [
            'Because food at Sha G Fast Food is cooked fresh to order, cancellation requests can only be accommodated immediately after checkout before the kitchen begins preparing your items.',
          ],
        },
        {
          title: 'Missing, Incorrect, or Quality Issues',
          body: [
            'If you receive an incorrect item, missing dish, or food quality concern, please notify us right away through our Submit a Complaint form and include your unique Order ID and phone number.',
          ],
        },
        {
          title: 'Resolution & Refunds',
          body: [
            'Verified order issues are reviewed by branch management to arrange an appropriate replacement, adjustment, or refund depending on the payment method used and the nature of the issue.',
          ],
        },
        {
          title: 'Need Immediate Help?',
          body: [
            'Keep your Order ID handy when tracking an order or reporting an issue so our customer care team can look up your order right away.',
          ],
        },
      ]}
    />
  );
}
