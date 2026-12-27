import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  FileText,
  Send,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ComplaintFallbackContact } from '../components/complaints/ComplaintFallbackContact';
import { Button, Card, Input, Textarea } from '../components/ui';
import { useToast } from '../hooks';
import {
  countPhoneDigits,
  submitComplaint,
  type ComplaintRecord,
} from '../services/complaintService';

const COMPLAINT_CATEGORIES = [
  'Food Quality & Taste',
  'Missing or Incorrect Item',
  'Delivery Delay / Rider Issue',
  'Packaging & Hygiene',
  'Billing or Other Issue',
] as const;

interface ComplaintFormErrors {
  name?: string;
  phone?: string;
  details?: string;
}

function ComplaintBrandBadge() {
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

export function SubmitComplaintPage() {
  const { showToast } = useToast();
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [orderId, setOrderId] = useState('');
  const [category, setCategory] = useState<string>(COMPLAINT_CATEGORIES[0]);
  const [details, setDetails] = useState('');
  const [errors, setErrors] = useState<ComplaintFormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedRecord, setSubmittedRecord] = useState<ComplaintRecord | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    document.title = 'Submit a Complaint | Sha G Fast Food';
    nameInputRef.current?.focus();
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const nextErrors: ComplaintFormErrors = {};
    if (!name.trim()) {
      nextErrors.name = 'Please enter your full name.';
    }
    if (!phone.trim()) {
      nextErrors.phone = 'Please enter your phone number.';
    } else if (countPhoneDigits(phone) < 7) {
      nextErrors.phone = 'Please enter a valid phone number (at least 7 digits).';
    }
    if (!details.trim() || details.trim().length < 10) {
      nextErrors.details = 'Please describe your complaint (at least 10 characters).';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      const record = await submitComplaint({
        name,
        phone,
        orderId,
        category,
        details,
      });
      setSubmittedRecord(record);
      setName('');
      setPhone('');
      setOrderId('');
      setCategory(COMPLAINT_CATEGORIES[0]);
      setDetails('');
      setErrors({});
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (record.storageMode === 'remote') {
        showToast('Your complaint has been submitted.', 'success');
      } else {
        showToast('Demo mode: complaint was not sent to the restaurant.', 'info');
      }
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'We could not submit your complaint right now. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setSubmittedRecord(null);
    setSubmitError(null);
    setErrors({});
    window.requestAnimationFrame(() => {
      nameInputRef.current?.focus();
    });
  };

  return (
    <div className="w-full max-w-[820px] mx-auto space-y-6 sm:space-y-8 -mt-2 sm:-mt-6 md:-mt-10 -mb-2 sm:-mb-4">
      {/* Back breadcrumb */}
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/menu"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-[#D9232D] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Menu</span>
        </Link>
        <Link
          to="/contact"
          className="text-sm font-semibold text-[#D9232D] hover:underline underline-offset-4"
        >
          Contact Support
        </Link>
      </div>

      {/* Compact Branded Hero */}
      <section
        aria-labelledby="submit-complaint-heading"
        className="rounded-[22px] bg-[#1A1A1A] text-white p-6 sm:p-8 shadow-[0_12px_30px_rgba(26,26,26,0.16)] space-y-3"
      >
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center justify-center rounded-[12px] bg-[#FFF6EE] px-2.5 py-1 shadow-sm">
            <ComplaintBrandBadge />
          </div>
          <span className="text-xs font-bold uppercase tracking-[0.18em] text-[#F6B800]">
            Customer Care &amp; Feedback
          </span>
        </div>

        <h1
          id="submit-complaint-heading"
          className="font-display text-[34px] sm:text-[44px] leading-[1.02] text-white uppercase tracking-tight"
        >
          Submit a <span className="text-[#D9232D]">Complaint</span>
        </h1>
        <p className="text-sm sm:text-base text-white/85 leading-relaxed max-w-xl">
          Share your order details and concern directly below so our restaurant team can review and resolve it promptly.
        </p>
      </section>

      {/* Main Content: Thank You Confirmation OR Direct Complaint Form */}
      {submittedRecord ? (
        <Card
          role="status"
          aria-live="polite"
          className={`p-6 sm:p-10 text-center space-y-5 ${
            submittedRecord.storageMode === 'remote'
              ? 'border-success/35'
              : 'border-warning/50'
          }`}
        >
          <div
            className={`w-16 h-16 rounded-full inline-flex items-center justify-center mx-auto ${
              submittedRecord.storageMode === 'remote'
                ? 'bg-success/15 text-success'
                : 'bg-warning/20 text-amber-800'
            }`}
          >
            {submittedRecord.storageMode === 'remote' ? (
              <CheckCircle2 className="w-9 h-9" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-9 h-9" aria-hidden="true" />
            )}
          </div>

          <div className="space-y-2 max-w-lg mx-auto">
            {submittedRecord.storageMode === 'remote' ? (
              <>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-success">
                  Reference: <span className="tabular-nums">{submittedRecord.id}</span>
                </p>
                <h2 className="font-display text-3xl sm:text-4xl text-ink tracking-tight leading-tight">
                  Thank You! Your Complaint Was Received.
                </h2>
                <p className="text-sm sm:text-base text-body leading-relaxed">
                  We have recorded your feedback for{' '}
                  <span className="font-semibold text-ink">{submittedRecord.name}</span>. Our
                  customer care team will follow up on{' '}
                  <span className="font-semibold text-ink tabular-nums">
                    {submittedRecord.phone}
                  </span>
                  .
                </p>
              </>
            ) : (
              <>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-800">
                  Demo Preview Only · Not Submitted
                </p>
                <h2 className="font-display text-3xl sm:text-4xl text-ink tracking-tight leading-tight">
                  Your Complaint Was Not Sent
                </h2>
                <p className="text-sm sm:text-base text-body leading-relaxed">
                  Online complaint submission is not connected yet, so this form did{' '}
                  <strong className="text-ink">not</strong> submit your complaint to the
                  restaurant team. Please contact Sha G directly by phone or WhatsApp to
                  report an order issue.
                </p>
                <ComplaintFallbackContact />
              </>
            )}
          </div>

          {submittedRecord.orderId && (
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-pill bg-cream border border-border text-xs sm:text-sm text-body">
              <FileText className="w-4 h-4 text-[#D9232D]" aria-hidden="true" />
              <span>
                Linked Order ID: <strong className="text-ink">{submittedRecord.orderId}</strong>
              </span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Link
              to="/menu"
              className="w-full sm:w-auto inline-flex items-center justify-center min-h-[46px] px-7 py-2.5 rounded-pill bg-[#D9232D] hover:bg-[#B81C24] text-white font-bold text-sm transition-colors"
            >
              Return to Menu
            </Link>
            <Button
              type="button"
              variant="secondary"
              onClick={handleReset}
              className="w-full sm:w-auto"
            >
              Submit Another Complaint
            </Button>
          </div>
        </Card>
      ) : (
        <Card className="p-6 sm:p-8 space-y-5">
          <div className="space-y-1">
            <h2 className="font-display text-2xl sm:text-3xl text-ink tracking-tight">
              Complaint Form
            </h2>
            <p className="text-sm text-muted">
              Fields marked with <span className="text-[#D9232D] font-semibold">*</span> are required.
            </p>
            <div className="rounded-input border border-warning/40 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
              <span>
                Demo form: online complaint submissions are not connected to the restaurant yet and will not be sent automatically.
              </span>
            </div>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="w-full space-y-1.5">
                <label htmlFor="complaint-name" className="block text-sm font-medium text-ink">
                  Full Name <span className="text-[#D9232D]">*</span>
                </label>
                <input
                  ref={nameInputRef}
                  id="complaint-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errors.name) setErrors((p) => ({ ...p, name: undefined }));
                  }}
                  placeholder="Enter your full name"
                  aria-invalid={errors.name ? true : undefined}
                  aria-describedby={errors.name ? 'complaint-name-error' : undefined}
                  className={`w-full min-h-[44px] bg-surface text-body placeholder:text-muted text-base rounded-input border px-3.5 py-2.5 transition-colors focus:outline-none focus:ring-2 focus:ring-primary/25 ${
                    errors.name
                      ? 'border-danger focus:border-danger'
                      : 'border-border focus:border-primary'
                  }`}
                />
                {errors.name && (
                  <p id="complaint-name-error" className="text-xs font-medium text-danger">
                    {errors.name}
                  </p>
                )}
              </div>

              <Input
                label="Phone Number *"
                type="tel"
                required
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (errors.phone) setErrors((p) => ({ ...p, phone: undefined }));
                }}
                placeholder="03XX-XXXXXXX"
                error={errors.phone}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Order Number (Optional)"
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                placeholder="e.g. SHAG-1024"
              />

              <div className="w-full space-y-1.5">
                <label htmlFor="complaint-category" className="block text-sm font-medium text-ink">
                  Issue Category
                </label>
                <select
                  id="complaint-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full min-h-[44px] bg-surface text-body text-base rounded-input border border-border px-3.5 py-2.5 transition-colors focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                >
                  {COMPLAINT_CATEGORIES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <Textarea
              label="Complaint Details *"
              required
              rows={5}
              value={details}
              onChange={(e) => {
                setDetails(e.target.value);
                if (errors.details) setErrors((p) => ({ ...p, details: undefined }));
              }}
              placeholder="Please describe what happened with your order or experience..."
              error={errors.details}
            />

            {submitError && (
              <div
                role="alert"
                className="rounded-input border border-danger/30 bg-danger/10 p-4 text-sm text-danger flex items-start gap-2.5"
              >
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{submitError}</span>
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
              <Link
                to="/track"
                className="text-sm font-semibold text-muted hover:text-[#D9232D] transition-colors text-center sm:text-left"
              >
                Need to check order status instead? Track Order &rarr;
              </Link>

              <Button
                type="submit"
                size="lg"
                loading={submitting}
                leftIcon={<Send className="w-4 h-4" aria-hidden="true" />}
              >
                Submit Complaint
              </Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
