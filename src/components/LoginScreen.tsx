import { CloudSun, LogIn } from 'lucide-react';
import { useState } from 'react';
import { signInWithGoogle } from '../lib/firebase';

export default function LoginScreen() {
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    setSigningIn(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user') {
        setError('Sign-in was canceled. Please try again to access SkyCast.');
      } else if (code === 'auth/popup-blocked') {
        setError('Your browser blocked the sign-in popup. Please allow popups and try again.');
      } else if (code === 'auth/unauthorized-domain') {
        setError(
          `This domain (${window.location.hostname}) is not authorized in Firebase Authentication yet. Add it under Authentication → Settings → Authorized domains.`
        );
      } else if (code === 'auth/operation-not-allowed') {
        setError('Google Sign-In is not enabled in Firebase Authentication yet.');
      } else {
        setError(
          code
            ? `Unable to sign in (${code}). Please try again.`
            : 'Unable to sign in right now. Please try again.'
        );
      }
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#091426] text-[#F1F5F9]">
      <header className="border-b border-[#1E314D]">
        <div className="max-w-[1160px] mx-auto px-5 sm:px-8 h-16 flex items-center">
          <span className="font-display text-lg font-bold tracking-tight text-white">
            SkyCast
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-[440px] rounded-2xl border border-[#233854] bg-[#132238] p-8 sm:p-10 text-center">
          <div className="w-16 h-16 mx-auto mb-6 rounded-2xl bg-[#1D3557] border border-[#2F4A6D] flex items-center justify-center">
            <CloudSun className="w-9 h-9 text-[#FCD34D]" strokeWidth={1.7} aria-hidden="true" />
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Sign in to SkyCast
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#9AACC7]">
            Log in with your Google account to view live forecasts, hourly updates, and save your preferred city and temperature unit.
          </p>

          <button
            type="button"
            disabled={signingIn}
            onClick={handleGoogleLogin}
            className="mt-8 w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 text-sm font-semibold text-white bg-[#3479E8] hover:bg-[#2563EB] disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>{signingIn ? 'Signing in...' : 'Continue with Google'}</span>
          </button>

          {error && (
            <p
              role="alert"
              className="mt-4 text-xs text-[#FCA5A5] leading-relaxed"
            >
              {error}
            </p>
          )}
        </div>
      </main>

      <footer className="border-t border-[#1E314D] py-6">
        <div className="max-w-[1160px] mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#9AACC7]">
          <p>
            Built by <span className="font-semibold text-[#E2E8F0]">Gaurav Mane</span>
          </p>
          <p>SkyCast Weather Dashboard · Weather data by Open-Meteo</p>
        </div>
      </footer>
    </div>
  );
}
