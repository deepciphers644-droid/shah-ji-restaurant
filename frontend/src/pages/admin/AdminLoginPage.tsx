import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AdminBrandLogo, AdminCard } from '../../components/admin';
import { Button, Input } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { ApiClientError } from '../../lib/apiClient';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REMEMBER_KEY = 'shazi_admin_remember_email';

export function AdminLoginPage() {
  const navigate = useNavigate();
  const { needsAdminSetup, adminEmailHint, statusLoading, login, setupAdmin } = useAuth();

  const [name, setName] = useState('Usman Shah');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
    confirmPassword?: string;
  }>({});

  useEffect(() => {
    try {
      const remembered = localStorage.getItem(REMEMBER_KEY);
      if (remembered) {
        setEmail(remembered);
      } else if (needsAdminSetup && adminEmailHint) {
        setEmail(adminEmailHint);
      }
    } catch {
      if (needsAdminSetup && adminEmailHint) {
        setEmail(adminEmailHint);
      }
    }
  }, [needsAdminSetup, adminEmailHint]);

  const validate = (): boolean => {
    const nextErrors: { email?: string; password?: string; confirmPassword?: string } = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      nextErrors.email = 'Please enter your email address.';
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      nextErrors.email = 'Please enter a valid email address.';
    }

    const minLength = needsAdminSetup ? 8 : 1;
    if (!password) {
      nextErrors.password = 'Please enter your password.';
    } else if (password.length < minLength) {
      nextErrors.password = `Password must be at least ${minLength} characters.`;
    }

    if (needsAdminSetup && password !== confirmPassword) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }

    setFieldErrors(nextErrors);
    if (nextErrors.email || nextErrors.password || nextErrors.confirmPassword) {
      setFormError('Please fix the highlighted fields to continue.');
      return false;
    }

    setFormError(null);
    return true;
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    setFormError(null);

    try {
      const trimmedEmail = email.trim();
      const authenticatedUser = needsAdminSetup
        ? await setupAdmin({ email: trimmedEmail, name: name.trim() || undefined, password })
        : await login(trimmedEmail, password);

      try {
        if (rememberMe) {
          localStorage.setItem(REMEMBER_KEY, trimmedEmail);
        } else {
          localStorage.removeItem(REMEMBER_KEY);
        }
      } catch {
        // Ignore storage errors
      }

      if (authenticatedUser.role === 'RIDER') {
        navigate('/rider', { replace: true });
      } else {
        navigate('/admin/dashboard', { replace: true });
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        setFormError(err.message);
      } else {
        setFormError('Unable to reach server. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-cream text-body flex flex-col justify-between">
      {/* Subtle Brand Top Accent */}
      <div className="h-2 w-full bg-gradient-to-r from-primary via-warning to-primary" aria-hidden="true" />

      <main className="flex-1 flex items-center justify-center px-4 py-10 sm:py-12">
        <div className="w-full max-w-[440px] space-y-5">
          {/* Top Back Link */}
          <div className="flex items-center justify-between">
            <Link
              to="/menu"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-body hover:text-primary transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back to Website</span>
            </Link>

            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
              <ShieldCheck className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              <span>{needsAdminSetup ? 'First-Run Setup' : 'Secure Portal'}</span>
            </span>
          </div>

          <AdminCard padding="lg" className="space-y-6">
            {/* Brand & Heading */}
            <div className="flex flex-col items-center text-center space-y-3">
              <AdminBrandLogo size="lg" />
              <div className="space-y-1">
                <h1 className="font-display text-3xl sm:text-4xl text-ink tracking-tight uppercase">
                  {needsAdminSetup ? 'Claim Admin Account' : 'Admin & Rider Sign In'}
                </h1>
                <p className="text-sm text-muted">
                  {needsAdminSetup
                    ? 'Set your private administrator password once to activate your Shah Ji backend.'
                    : 'Sign in with your Admin, Staff, or Rider account credentials.'}
                </p>
              </div>
            </div>

            {formError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3.5 rounded-input bg-primary-soft border border-primary/25 text-primary-dark text-sm"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {needsAdminSetup && (
                <Input
                  label="Admin Name"
                  type="text"
                  name="name"
                  placeholder="Your full name"
                  value={name}
                  leftIcon={<User className="w-4 h-4" />}
                  onChange={(e) => setName(e.target.value)}
                />
              )}

              <Input
                label="Email Address"
                type="email"
                name="email"
                autoComplete="email"
                placeholder="admin@shahji.pk"
                value={email}
                error={fieldErrors.email}
                leftIcon={<Mail className="w-4 h-4" />}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) {
                    setFieldErrors((prev) => ({ ...prev, email: undefined }));
                  }
                  if (formError) setFormError(null);
                }}
              />

              <Input
                label={needsAdminSetup ? 'Create Password (min 8 chars)' : 'Password'}
                type={showPassword ? 'text' : 'password'}
                name="password"
                autoComplete={needsAdminSetup ? 'new-password' : 'current-password'}
                placeholder={needsAdminSetup ? 'Choose a strong password' : 'Enter your password'}
                value={password}
                error={fieldErrors.password}
                leftIcon={<Lock className="w-4 h-4" />}
                rightSlot={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-muted hover:text-ink hover:bg-cream transition-colors cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                }
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) {
                    setFieldErrors((prev) => ({ ...prev, password: undefined }));
                  }
                  if (formError) setFormError(null);
                }}
              />

              {needsAdminSetup && (
                <Input
                  label="Confirm Password"
                  type={showPassword ? 'text' : 'password'}
                  name="confirmPassword"
                  autoComplete="new-password"
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  error={fieldErrors.confirmPassword}
                  leftIcon={<Lock className="w-4 h-4" />}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (fieldErrors.confirmPassword) {
                      setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                    }
                    if (formError) setFormError(null);
                  }}
                />
              )}

              <div className="flex items-center justify-between gap-3 pt-1">
                <label className="inline-flex items-center gap-2 text-sm text-body cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-border accent-primary cursor-pointer"
                  />
                  <span>Remember email</span>
                </label>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                loading={submitting || statusLoading}
                className="mt-2"
              >
                {needsAdminSetup ? 'Save Password & Enter Dashboard' : 'Sign In'}
              </Button>
            </form>

            <div className="pt-3 border-t border-border/80 text-center">
              <p className="text-xs text-muted">
                {needsAdminSetup
                  ? 'Once claimed, this setup screen locks automatically for security.'
                  : 'Riders are automatically redirected to the Rider Delivery App after login.'}
              </p>
            </div>
          </AdminCard>
        </div>
      </main>

      <footer className="py-4 px-4 text-center text-xs text-muted">
        Shah Ji Fast Food · Real-Time Operations Portal
      </footer>
    </div>
  );
}
