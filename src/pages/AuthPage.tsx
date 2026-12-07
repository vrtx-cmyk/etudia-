import { useState, type FormEvent } from 'react';
import { t, localeConfig } from '../i18n';
import { normalizeMoroccanWhatsApp } from '../lib/whatsapp';
import { GraduationCapLogo } from '../components/icons/Icons';

interface AuthPageProps {
  onSignIn: (email: string, password: string) => Promise<{ error: { message: string } | null }>;
  onSignUp: (
    firstName: string,
    whatsapp: string,
    email: string,
    password: string,
  ) => Promise<{ data: { session: unknown } | null; error: { message: string } | null }>;
}

export function AuthPage({ onSignIn, onSignUp }: AuthPageProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [firstName, setFirstName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const trimmedEmail = email.trim();
    let normalizedWhatsapp = '';

    if (mode === 'signup') {
      if (!firstName.trim()) {
        setErrorMsg(t.auth.errors.firstNameRequired);
        return;
      }
      const parsedWa = normalizeMoroccanWhatsApp(whatsapp);
      if (!parsedWa) {
        setErrorMsg(t.auth.errors.whatsappInvalid);
        return;
      }
      normalizedWhatsapp = parsedWa;
    }

    if (!trimmedEmail) {
      setErrorMsg(t.auth.errors.emailRequired);
      return;
    }
    if (password.length < 6) {
      setErrorMsg(t.auth.errors.passwordMin);
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        const { error } = await onSignIn(trimmedEmail, password);
        if (error) {
          const msg = error.message.toLowerCase();
          if (msg.includes('email not confirmed')) {
            setErrorMsg(t.auth.errors.emailNotConfirmed);
          } else {
            setErrorMsg(t.auth.errors.invalidCredentials);
          }
        }
      } else {
        const { data, error } = await onSignUp(
          firstName,
          normalizedWhatsapp,
          trimmedEmail,
          password,
        );
        if (error) {
          setErrorMsg(error.message);
        } else if (!data?.session) {
          setInfoMsg(t.auth.signupSuccessCheckEmail);
          setMode('login');
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      lang={localeConfig.lang}
      dir={localeConfig.dir}
      className="min-h-screen w-full bg-app-desktop flex justify-center"
    >
      <div className="w-full max-w-[430px] min-h-screen bg-app-bg px-5 py-10 flex flex-col justify-center sm:border-x sm:border-[#E4E4E7]">
        <div className="mb-8 flex flex-col items-start">
          <div className="flex items-center gap-2.5">
            <GraduationCapLogo className="w-9 h-8" />
            <h1 className="text-[28px] font-bold tracking-tight text-app-ink">
              {t.appName}
            </h1>
          </div>
          <p className="mt-2 text-sm text-app-muted">{t.auth.subtitle}</p>
        </div>

        <div className="rounded-[22px] bg-white border border-app-border p-5">
          <div
            className="grid grid-cols-2 gap-1 p-1 rounded-full bg-app-pill mb-5"
            role="tablist"
            aria-label={t.auth.loginTab}
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className={`min-h-[44px] rounded-full text-sm font-semibold transition ${
                mode === 'login' ? 'bg-app-ink text-white' : 'text-app-muted'
              }`}
            >
              {t.auth.loginTab}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              onClick={() => {
                setMode('signup');
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className={`min-h-[44px] rounded-full text-sm font-semibold transition ${
                mode === 'signup' ? 'bg-app-ink text-white' : 'text-app-muted'
              }`}
            >
              {t.auth.signupTab}
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {mode === 'signup' && (
              <>
                <div>
                  <label
                    htmlFor="auth-first-name"
                    className="block text-xs font-semibold text-app-muted mb-1.5"
                  >
                    {t.auth.firstNameLabel}
                  </label>
                  <input
                    id="auth-first-name"
                    type="text"
                    autoComplete="given-name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder={t.auth.firstNamePlaceholder}
                    className="w-full min-h-[46px] px-4 rounded-2xl bg-app-pill text-sm text-app-ink placeholder:text-app-muted/70 focus:outline-none focus:ring-2 focus:ring-app-ink"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="auth-whatsapp"
                      className="text-xs font-semibold text-app-muted"
                    >
                      {t.auth.whatsappLabel}
                    </label>
                    <span className="text-[11px] text-app-muted">{t.auth.whatsappHint}</span>
                  </div>
                  <input
                    id="auth-whatsapp"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    required
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder={t.auth.whatsappPlaceholder}
                    className="w-full min-h-[46px] px-4 rounded-2xl bg-app-pill text-sm text-app-ink placeholder:text-app-muted/70 focus:outline-none focus:ring-2 focus:ring-app-ink"
                  />
                </div>
              </>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-semibold text-app-muted mb-1.5"
              >
                {t.auth.emailLabel}
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.auth.emailPlaceholder}
                className="w-full min-h-[46px] px-4 rounded-2xl bg-app-pill text-sm text-app-ink placeholder:text-app-muted/70 focus:outline-none focus:ring-2 focus:ring-app-ink"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-semibold text-app-muted mb-1.5"
              >
                {t.auth.passwordLabel}
              </label>
              <input
                id="auth-password"
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t.auth.passwordPlaceholder}
                className="w-full min-h-[46px] px-4 rounded-2xl bg-app-pill text-sm text-app-ink placeholder:text-app-muted/70 focus:outline-none focus:ring-2 focus:ring-app-ink"
              />
            </div>

            {errorMsg && (
              <p className="text-xs font-medium text-red-600" role="alert">
                {errorMsg}
              </p>
            )}

            {infoMsg && (
              <p className="text-xs font-medium text-emerald-700" role="status">
                {infoMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] rounded-full bg-app-ink text-white text-sm font-semibold active:scale-[0.99] transition disabled:opacity-60"
            >
              {submitting
                ? mode === 'login'
                  ? t.auth.loginSubmitting
                  : t.auth.signupSubmitting
                : mode === 'login'
                  ? t.auth.loginSubmit
                  : t.auth.signupSubmit}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
