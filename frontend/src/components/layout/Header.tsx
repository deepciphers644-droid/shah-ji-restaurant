import {
  CheckCircle2,
  ChevronDown,
  FileText,
  MapPin,
  Menu,
  Phone,
  ShoppingBag,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { restaurantConfig } from '../../data/config';
import { useCart, useLocationState, useToast } from '../../hooks';
import {
  countPhoneDigits,
  submitComplaint,
  type ComplaintRecord,
} from '../../services/complaintService';
import { Button, Input, Modal, Textarea } from '../ui';
import { NavigationDrawer } from './NavigationDrawer';

function AwningStrip() {
  return (
    <div
      aria-hidden="true"
      className="w-full shrink-0 select-none overflow-hidden bg-transparent"
    >
      {/* Mobile awning (~16px tall) */}
      <svg
        className="md:hidden w-full h-4 block drop-shadow-[0_2px_3px_rgba(26,26,26,0.10)]"
        preserveAspectRatio="none"
      >
        <defs>
          <pattern
            id="shag-awning-mobile"
            width="36"
            height="16"
            patternUnits="userSpaceOnUse"
          >
            <path d="M0,0 L0,6 A9,9 0 0,0 18,6 L18,0 Z" fill="#D9232D" />
            <path d="M18,0 L18,6 A9,9 0 0,0 36,6 L36,0 Z" fill="#FFFFFF" />
          </pattern>
        </defs>
        <rect width="100%" height="16" fill="url(#shag-awning-mobile)" />
      </svg>

      {/* Desktop awning (~24px tall) */}
      <svg
        className="hidden md:block w-full h-6 drop-shadow-[0_2px_4px_rgba(26,26,26,0.10)]"
        preserveAspectRatio="none"
      >
        <defs>
          <pattern
            id="shag-awning-desktop"
            width="52"
            height="24"
            patternUnits="userSpaceOnUse"
          >
            <path d="M0,0 L0,10 A13,13 0 0,0 26,10 L26,0 Z" fill="#D9232D" />
            <path d="M26,0 L26,10 A13,13 0 0,0 52,10 L52,0 Z" fill="#FFFFFF" />
          </pattern>
        </defs>
        <rect width="100%" height="24" fill="url(#shag-awning-desktop)" />
      </svg>
    </div>
  );
}

function HeaderBrandLogo() {
  const [logoState, setLogoState] = useState<'png' | 'svg' | 'text'>('png');

  if (logoState === 'png') {
    return (
      <picture>
        <source
          type="image/webp"
          srcSet="/images/sha-g-logo-200w.webp 200w, /images/sha-g-logo-400w.webp 400w"
          sizes="(max-width: 767px) 104px, 128px"
        />
        <img
          src="/images/sha-g-logo.png"
          alt="Sha G Fast Food"
          width={394}
          height={240}
          decoding="async"
          onError={() => setLogoState('svg')}
          className="h-12 md:h-[64px] w-auto max-w-[104px] md:max-w-[128px] object-contain block drop-shadow-[0_3px_8px_rgba(26,26,26,0.14)]"
        />
      </picture>
    );
  }

  if (logoState === 'svg') {
    return (
      <img
        src="/images/sha-g-logo-placeholder.svg"
        alt="Sha G Fast Food"
        width={128}
        height={44}
        decoding="async"
        onError={() => setLogoState('text')}
        className="h-9 md:h-11 w-auto max-w-[128px] object-contain block"
      />
    );
  }

  return (
    <span className="font-display text-2xl md:text-3xl tracking-tight uppercase text-[#1A1A1A] leading-none whitespace-nowrap">
      <span className="text-[#D9232D]">Sha</span> G
    </span>
  );
}

export function Header() {
  const navigate = useNavigate();
  const { location } = useLocationState();
  const { itemCount, badgeBumpTick, openDrawer } = useCart();
  const { showToast } = useToast();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [complaintOpen, setComplaintOpen] = useState(false);

  // Complaint form state
  const [complaintName, setComplaintName] = useState('');
  const [complaintPhone, setComplaintPhone] = useState('');
  const [complaintOrderId, setComplaintOrderId] = useState('');
  const [complaintDetails, setComplaintDetails] = useState('');
  const [complaintError, setComplaintError] = useState<string | null>(null);
  const [complaintSubmitting, setComplaintSubmitting] = useState(false);
  const [complaintSubmitted, setComplaintSubmitted] = useState<ComplaintRecord | null>(null);

  const locationSummary = location
    ? location.orderType === 'pickup'
      ? location.branchName || location.areaName || 'Selected branch'
      : location.addressLabel || location.areaName || 'Selected area'
    : 'Select your location';

  const phoneDigits = restaurantConfig.phone.replace(/[^+\d]/g, '');
  const telHref = phoneDigits ? `tel:${phoneDigits}` : 'tel:+920000000000';

  const openComplaintModal = () => {
    setComplaintSubmitted(null);
    setComplaintError(null);
    setComplaintOpen(true);
  };

  const closeComplaintModal = () => {
    setComplaintOpen(false);
    setComplaintSubmitted(null);
    setComplaintError(null);
  };

  const handleComplaintSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!complaintName.trim()) {
      setComplaintError('Please enter your full name.');
      return;
    }
    if (!complaintPhone.trim() || countPhoneDigits(complaintPhone) < 7) {
      setComplaintError('Please enter a valid phone number (at least 7 digits).');
      return;
    }
    if (!complaintDetails.trim() || complaintDetails.trim().length < 10) {
      setComplaintError('Please describe your complaint (at least 10 characters).');
      return;
    }

    setComplaintError(null);
    setComplaintSubmitting(true);
    try {
      const record = await submitComplaint({
        name: complaintName,
        phone: complaintPhone,
        orderId: complaintOrderId,
        details: complaintDetails,
      });
      setComplaintSubmitted(record);
      setComplaintName('');
      setComplaintPhone('');
      setComplaintOrderId('');
      setComplaintDetails('');
      showToast('Your complaint has been submitted successfully.', 'success');
    } catch (err) {
      setComplaintError(
        err instanceof Error
          ? err.message
          : 'We could not submit your complaint right now. Please try again.',
      );
    } finally {
      setComplaintSubmitting(false);
    }
  };

  return (
    <>
      <AwningStrip />

      <header className="sticky top-1 md:top-2 z-40 w-full px-3 sm:px-4 pt-3 md:pt-4 pb-1 pointer-events-none">
        <div className="pointer-events-auto relative mx-auto max-w-[960px] w-full rounded-full bg-[#FFF6EE]/95 backdrop-blur-sm border border-[#EADFCF] shadow-[0_6px_22px_rgba(26,26,26,0.10)] px-2.5 md:px-3.5 h-[52px] md:h-[58px] grid grid-cols-[1fr_auto_1fr] items-center gap-1.5 md:gap-2">
          {/* LEFT GROUP */}
          <div className="flex items-center justify-start gap-2 md:gap-2.5 min-w-0">
            {/* Mobile Location Icon */}
            <button
              type="button"
              onClick={() => navigate('/location')}
              aria-label={`Change location, current: ${locationSummary}`}
              title={locationSummary}
              className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#D9232D]/10 text-[#D9232D] hover:bg-[#D9232D]/20 transition-all duration-200 active:scale-95 cursor-pointer shrink-0"
            >
              <MapPin className="w-4 h-4" aria-hidden="true" />
            </button>

            {/* Desktop Location Selector */}
            <button
              type="button"
              onClick={() => navigate('/location')}
              aria-label={`Change location, current: ${locationSummary}`}
              className="hidden md:inline-flex items-center gap-2 px-2 py-1 rounded-full bg-[#FFFFFF]/80 hover:bg-[#FFFFFF] border border-[#EADFCF]/80 hover:border-[#D9232D]/35 transition-all duration-200 cursor-pointer max-w-[175px] lg:max-w-[205px] min-w-0 group"
            >
              <span className="w-7 h-7 rounded-full bg-[#D9232D] text-[#FFFFFF] inline-flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform duration-200">
                <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              <span className="min-w-0 text-left leading-tight">
                <span className="block text-[11px] font-bold text-[#1A1A1A] whitespace-nowrap">
                  Change Location
                </span>
                <span className="block text-[10px] text-[#78716C] truncate">
                  {locationSummary}
                </span>
              </span>
              <ChevronDown
                className="w-3.5 h-3.5 text-[#78716C] shrink-0 group-hover:text-[#D9232D] transition-colors"
                aria-hidden="true"
              />
            </button>

            {/* Vertical Divider */}
            <span
              aria-hidden="true"
              className="hidden md:block h-7 w-px bg-[#EADFCF] shrink-0"
            />

            {/* Desktop Contact tel: Link */}
            <a
              href={telHref}
              aria-label={`Contact us at ${restaurantConfig.phone}`}
              className="hidden md:inline-flex items-center gap-2 px-1.5 py-1 rounded-lg hover:bg-[#D9232D]/5 transition-colors duration-200 min-w-0 max-w-[112px] lg:max-w-[155px] group"
            >
              <span className="w-7 h-7 rounded-[8px] bg-[#D9232D]/10 text-[#D9232D] inline-flex items-center justify-center shrink-0 group-hover:bg-[#D9232D] group-hover:text-[#FFFFFF] transition-colors duration-200">
                <Phone className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block text-[10px] font-medium text-[#78716C] whitespace-nowrap">
                  Contact us
                </span>
                <span className="block text-[11px] font-bold text-[#1A1A1A] truncate">
                  {restaurantConfig.phone}
                </span>
              </span>
            </a>
          </div>

          {/* CENTER LOGO (overflows slightly above pill) */}
          <div className="flex items-center justify-center shrink-0 px-1">
            <Link
              to="/menu"
              aria-label="Sha G Menu"
              className="relative -mt-3.5 md:-mt-5 inline-flex items-center justify-center transition-transform duration-200 hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9232D] rounded-lg"
            >
              <HeaderBrandLogo />
            </Link>
          </div>

          {/* RIGHT GROUP */}
          <div className="flex items-center justify-end gap-1.5 md:gap-2.5 min-w-0">
            {/* Desktop Complaint Button */}
            <button
              type="button"
              onClick={openComplaintModal}
              aria-label="Submit Your Complaint"
              className="hidden md:inline-flex items-center gap-2 bg-[#FFFFFF] hover:bg-[#FFFFFF] border border-[#EADFCF] hover:border-[#D9232D]/40 rounded-full px-2.5 lg:px-3 py-1 shadow-xs hover:shadow-sm transition-all duration-200 active:scale-[0.98] cursor-pointer shrink-0 group"
            >
              <span className="text-left leading-tight">
                <span className="block text-[11px] font-bold text-[#1A1A1A] whitespace-nowrap">
                  Submit Your Complaint
                </span>
                <span className="block text-[9.5px] text-[#78716C] whitespace-nowrap">
                  Share your feedback with us
                </span>
              </span>
              <span className="w-6 h-6 rounded-[7px] bg-[#D9232D]/10 text-[#D9232D] inline-flex items-center justify-center shrink-0 group-hover:bg-[#D9232D] group-hover:text-[#FFFFFF] transition-colors duration-200">
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            </button>

            {/* Vertical Divider */}
            <span
              aria-hidden="true"
              className="hidden md:block h-7 w-px bg-[#EADFCF] shrink-0"
            />

            {/* Cart Button with Small Red Count Badge */}
            <button
              type="button"
              data-cart-trigger="true"
              onClick={openDrawer}
              aria-label={`Open cart, ${itemCount} items`}
              className="relative inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#1A1A1A]/5 hover:bg-[#1A1A1A]/10 text-[#1A1A1A] transition-all duration-200 active:scale-95 shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 md:w-[18px] md:h-[18px]" aria-hidden="true" />
              {itemCount > 0 && (
                <span
                  key={badgeBumpTick}
                  className={`absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D9232D] text-[#FFFFFF] text-[10px] font-bold flex items-center justify-center tabular-nums shadow-xs ${
                    badgeBumpTick > 0 ? '[animation:cart-badge-bump_320ms_var(--ease-out)]' : ''
                  }`}
                >
                  {itemCount}
                </span>
              )}
            </button>

            {/* Hamburger Menu Button in Rounded Square */}
            <button
              type="button"
              data-menu-trigger="true"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              aria-controls="site-navigation-drawer"
              className="inline-flex items-center justify-center w-9 h-9 rounded-[10px] bg-[#D9232D]/10 hover:bg-[#D9232D] text-[#D9232D] hover:text-[#FFFFFF] transition-all duration-200 active:scale-95 shrink-0 cursor-pointer"
            >
              <Menu className="w-4 h-4 md:w-[18px] md:h-[18px]" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Navigation Drawer (Hamburger Menu) */}
      <NavigationDrawer
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        onOpenComplaint={openComplaintModal}
      />

      {/* Complaint Form Modal */}
      <Modal
        open={complaintOpen}
        onClose={closeComplaintModal}
        title="Submit Your Complaint"
        maxWidthClass="max-w-md"
      >
        {complaintSubmitted ? (
          <div className="py-3 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-success/15 text-success inline-flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-success">
                Reference: <span className="tabular-nums">{complaintSubmitted.id}</span>
              </p>
              <h3 className="font-display text-2xl text-ink tracking-tight leading-snug">
                Thank You! Your Complaint Has Been Submitted Successfully.
              </h3>
              <p className="text-sm text-[#78716C] leading-relaxed">
                Our team has received your complaint and will follow up with you promptly.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
              <Link
                to="/menu"
                onClick={closeComplaintModal}
                className="w-full sm:w-auto inline-flex items-center justify-center min-h-[42px] px-5 py-2 rounded-pill bg-[#D9232D] hover:bg-[#B81C24] text-white font-bold text-sm transition-colors"
              >
                Return to Menu
              </Link>
              <Button
                type="button"
                variant="secondary"
                onClick={closeComplaintModal}
                className="w-full sm:w-auto"
              >
                Done
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleComplaintSubmit} noValidate className="space-y-4">
            <p className="text-sm text-[#78716C]">
              Let us know about your order or experience and our team will follow up.
            </p>

            <Input
              label="Full Name"
              required
              value={complaintName}
              onChange={(e) => {
                setComplaintName(e.target.value);
                if (complaintError) setComplaintError(null);
              }}
              placeholder="Your name"
            />

            <Input
              label="Phone Number"
              type="tel"
              required
              value={complaintPhone}
              onChange={(e) => {
                setComplaintPhone(e.target.value);
                if (complaintError) setComplaintError(null);
              }}
              placeholder="03XX-XXXXXXX"
            />

            <Input
              label="Order Number (Optional)"
              value={complaintOrderId}
              onChange={(e) => setComplaintOrderId(e.target.value)}
              placeholder="e.g. SHAG-1024"
            />

            <Textarea
              label="Complaint Details"
              required
              rows={4}
              value={complaintDetails}
              onChange={(e) => {
                setComplaintDetails(e.target.value);
                if (complaintError) setComplaintError(null);
              }}
              placeholder="Tell us what happened..."
            />

            {complaintError && (
              <p role="alert" className="text-sm font-medium text-[#D9232D]">
                {complaintError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="ghost"
                onClick={closeComplaintModal}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={complaintSubmitting}>
                Submit Complaint
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
