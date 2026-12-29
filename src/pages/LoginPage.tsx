import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Loader2, Lock, Mail, UserCheck } from 'lucide-react';
import { EchosLogo } from '../components/EchosLogo';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function LoginPage() {
  const { signInWithGoogle, signInWithEmail, startDemoCitizenSession } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogle = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithGoogle();
      notify('Signed in', 'Welcome to the ECHOS Urban Intelligence workspace.');
      navigate('/dashboard');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message.replace('Firebase: ', '')
          : 'Google sign-in could not complete.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await signInWithEmail(email, password);
      notify('Signed in', 'Welcome back to ECHOS.');
      navigate('/dashboard');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in.';
      if (msg.includes('operation-not-allowed')) {
        setError(
          'Email/Password sign-in is not enabled yet in Firebase Console. Use Google Sign-In or Demo Citizen Mode below.',
        );
      } else {
        setError(msg.replace('Firebase: ', ''));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDemoCitizen = () => {
    startDemoCitizenSession();
    notify('Demo Citizen session active', 'Submissions stay locally in your browser.', 'info');
    navigate('/dashboard');
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-[#080D18] px-4 py-12 text-[#F4F7FC]">
      <Link
        to="/"
        className="absolute left-5 top-5 inline-flex items-center gap-1.5 text-xs font-medium text-[#91A0B8] transition-colors hover:text-[#F4F7FC] sm:left-8 sm:top-8"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to overview
      </Link>

      <div className="w-full max-w-[420px]">
        <div className="mb-8 flex flex-col items-center text-center">
          <Link to="/" aria-label="ECHOS Home">
            <EchosLogo variant="dark" size="md" />
          </Link>
          <h1 className="mt-6 text-2xl font-semibold tracking-tight text-[#F4F7FC]">
            Sign in to ECHOS
          </h1>
          <p className="mt-1.5 text-sm text-[#91A0B8]">
            Access citizen reporting, saved history, and workspace controls.
          </p>
        </div>

        <div className="space-y-5 rounded-xl border border-slate-400/16 bg-[#0D1525] p-6 sm:p-7">
          <button
            type="button"
            onClick={handleGoogle}
            disabled={loading}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#438BFF] text-sm font-semibold text-white transition-colors hover:bg-[#3577E6] disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <span>Continue with Google</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>

          <div className="relative flex items-center py-0.5">
            <div className="flex-grow border-t border-slate-400/14" />
            <span className="mx-3 shrink-0 text-[11px] text-[#91A0B8]">or email</span>
            <div className="flex-grow border-t border-slate-400/14" />
          </div>

          <form onSubmit={handleEmailSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-medium text-[#91A0B8]">
                Email Address
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#91A0B8]" />
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="echos-input h-10 w-full pl-9 pr-3 text-sm placeholder:text-[#91A0B8]/55"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-medium text-[#91A0B8]"
              >
                Password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#91A0B8]" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="echos-input h-10 w-full pl-9 pr-10 text-sm placeholder:text-[#91A0B8]/55"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#91A0B8] hover:text-[#F4F7FC]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <p className="rounded-lg border border-[#F06B75]/30 bg-[#F06B75]/10 px-3 py-2 text-xs text-[#F06B75]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="h-10 w-full rounded-lg border border-slate-400/20 bg-[#111C2E] text-sm font-medium text-[#F4F7FC] transition-colors hover:border-[#438BFF] disabled:opacity-60"
            >
              Sign In with Email
            </button>
          </form>

          <button
            type="button"
            onClick={handleDemoCitizen}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-slate-400/14 text-xs font-medium text-[#91A0B8] transition-colors hover:bg-[#162238] hover:text-[#F4F7FC]"
          >
            <UserCheck className="h-4 w-4 text-[#32C98B]" />
            Continue in Demo Citizen Mode
          </button>
        </div>

        <p className="mt-6 text-center text-xs text-[#91A0B8]">
          Need an account?{' '}
          <Link to="/register" className="font-medium text-[#39D5F2] hover:underline">
            Register
          </Link>
        </p>
      </div>
    </div>
  );
}
