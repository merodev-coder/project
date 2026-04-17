import { useState, useRef, useEffect } from 'react';
import {
  Shield,
  Lock,
  Mail,
  KeyRound,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import apiService from '@/services/api';

const STRONG_PASSWORD_RE =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?`~]).{8,128}$/;

type Step = 'email' | 'reset';

export default function ForgotPassword() {
  const navigate = useNavigate();

  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isComplete, setIsComplete] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    gsap.fromTo(containerRef.current, { opacity: 0 }, { opacity: 1, duration: 0.4 });
    gsap.fromTo(cardRef.current, { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out', delay: 0.1 });
  }, []);

  const animateStepTransition = (cb: () => void) => {
    gsap.to(cardRef.current, {
      opacity: 0,
      y: -20,
      duration: 0.25,
      ease: 'power2.in',
      onComplete: () => {
        cb();
        gsap.fromTo(cardRef.current, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.35, ease: 'power3.out' });
      },
    });
  };

  // ── Step 1: Submit email → request OTP ────────────────────────────────────
  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter a valid email address');
      return;
    }
    setIsLoading(true);
    try {
      const res = await apiService.forgotPassword(email);
      if (res.success) {
        animateStepTransition(() => {
          setStep('reset');
          setSuccess('A 6-digit code has been sent to your email.');
        });
      } else {
        setError((res.message as string) || 'Failed to send reset code');
      }
    } catch (err: any) {
      setError(err.message || 'Network error. Is the server running?');
    } finally {
      setIsLoading(false);
    }
  };

  // ── Step 2: Enter OTP + new password → reset ──────────────────────────────
  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!/^\d{6}$/.test(otp)) {
      setError('OTP must be exactly 6 digits');
      return;
    }
    if (!STRONG_PASSWORD_RE.test(newPassword)) {
      setError('Password needs 8+ chars with uppercase, lowercase, number, and symbol');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setIsLoading(true);
    try {
      const res = await apiService.resetPassword(email, otp, newPassword);
      if (res.success) {
        animateStepTransition(() => {
          setIsComplete(true);
          setSuccess('Password reset successfully! Redirecting to login...');
        });
        setTimeout(() => navigate('/login'), 3000);
      } else {
        setError((res.message as string) || 'Reset failed');
      }
    } catch (err: any) {
      setError(err.message || 'Reset failed');
    } finally {
      setIsLoading(false);
    }
  };

  // ── Password strength indicator ───────────────────────────────────────────
  const getPasswordStrength = (pw: string): { label: string; color: string; width: string } => {
    if (!pw) return { label: '', color: '', width: '0%' };
    let score = 0;
    if (pw.length >= 8) score++;
    if (/[A-Z]/.test(pw)) score++;
    if (/[a-z]/.test(pw)) score++;
    if (/\d/.test(pw)) score++;
    if (/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?`~]/.test(pw)) score++;
    if (score <= 2) return { label: 'Weak', color: '#ff3b30', width: '33%' };
    if (score <= 3) return { label: 'Fair', color: '#ff9500', width: '55%' };
    if (score <= 4) return { label: 'Good', color: '#34c759', width: '78%' };
    return { label: 'Strong', color: '#00d4c3', width: '100%' };
  };

  const strength = getPasswordStrength(newPassword);

  // ── Step indicator ────────────────────────────────────────────────────────
  const steps: { key: Step; label: string }[] = [
    { key: 'email', label: 'Request Code' },
    { key: 'reset', label: 'Reset Password' },
  ];
  const currentIdx = steps.findIndex((s) => s.key === step);

  return (
    <div ref={containerRef} className="min-h-screen flex items-center justify-center bg-[#050505] p-4 relative overflow-hidden font-sans">
      {/* Background glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] pointer-events-none">
        <div className="absolute inset-0 bg-[radial-gradient(circle,rgba(0,212,195,0.08)_0%,transparent_60%)] rounded-full" />
      </div>

      <div ref={cardRef} className="w-full max-w-md relative z-10">
        <div className="bg-[#111318]/80 backdrop-blur-xl border border-white/[0.08] rounded-3xl p-8 shadow-2xl">
          {/* Header */}
          <div className="flex items-center gap-3 mb-2">
            <button
              onClick={() => navigate('/login')}
              className="w-9 h-9 rounded-xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-center text-[#6b7280] hover:text-[#00d4c3] hover:border-[#00d4c3]/30 transition-all"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h2 className="text-2xl font-bold text-[#f4f6fb]">Reset Password</h2>
              <p className="text-[#6b7280] text-xs">Recover access to your Aegis account</p>
            </div>
          </div>

          {/* Step indicator */}
          <div className="flex items-center gap-2 my-6">
            {steps.map((s, i) => (
              <div key={s.key} className="flex-1 flex flex-col items-center gap-1.5">
                <div
                  className={`w-full h-1 rounded-full transition-all duration-500 ${
                    i <= currentIdx ? 'bg-[#00d4c3]' : 'bg-white/[0.08]'
                  }`}
                />
                <span
                  className={`text-[9px] font-bold uppercase tracking-widest transition-colors ${
                    i <= currentIdx ? 'text-[#00d4c3]' : 'text-[#4b5563]'
                  }`}
                >
                  {s.label}
                </span>
              </div>
            ))}
          </div>

          {/* Messages */}
          {error && (
            <div className="flex items-center gap-3 p-3 rounded-xl bg-[#ff3b30]/10 border border-[#ff3b30]/30 text-[#ff3b30] text-xs mb-4">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {success && !error && (
            <div className="flex items-center gap-3 p-3 rounded-xl bg-[#00d4c3]/10 border border-[#00d4c3]/30 text-[#00d4c3] text-xs mb-4">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {/* ── Completion screen ──────────────────────────────────── */}
          {isComplete && (
            <div className="text-center py-8">
              <div className="w-20 h-20 mx-auto rounded-2xl bg-gradient-to-br from-[#00d4c3] to-[#00a896] flex items-center justify-center shadow-2xl shadow-[#00d4c3]/30 mb-6">
                <CheckCircle2 className="w-10 h-10 text-[#050505]" />
              </div>
              <h3 className="text-xl font-bold text-[#f4f6fb] mb-2">All Done!</h3>
              <p className="text-[#6b7280] text-sm">Redirecting you to the login page...</p>
            </div>
          )}

          {/* ── Step 1: Email ──────────────────────────────────────── */}
          {step === 'email' && !isComplete && (
            <form onSubmit={handleEmailSubmit} className="space-y-5">
              <div>
                <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-widest mb-2 ml-1">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4b5563]" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); setError(''); }}
                    className="w-full pl-12 pr-4 py-4 rounded-xl bg-[#0a0a0c] border border-white/[0.08] text-[#f4f6fb] focus:border-[#00d4c3]/50 outline-none transition-all"
                    placeholder="you@company.com"
                    required
                    autoFocus
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-4 bg-gradient-to-r from-[#00d4c3] to-[#00a896] text-[#050505] font-bold rounded-xl shadow-lg shadow-[#00d4c3]/20 hover:scale-[0.98] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Sending Code...</>
                ) : (
                  <><KeyRound className="w-4 h-4" /> Send Reset Code</>
                )}
              </button>
            </form>
          )}

          {/* ── Step 2: OTP + New Password ─────────────────────────── */}
          {step === 'reset' && !isComplete && (
            <form onSubmit={handleResetSubmit} className="space-y-5">
              {/* OTP Input */}
              <div>
                <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-widest mb-2 ml-1">
                  6-Digit Code
                </label>
                <div className="relative">
                  <Shield className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4b5563]" />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => { setOtp(e.target.value.replace(/\D/g, '')); setError(''); }}
                    className="w-full pl-12 pr-4 py-4 rounded-xl bg-[#0a0a0c] border border-white/[0.08] text-[#f4f6fb] focus:border-[#00d4c3]/50 outline-none transition-all text-center text-2xl tracking-[0.5em] font-mono"
                    placeholder="000000"
                    required
                    autoFocus
                  />
                </div>
                <p className="text-[10px] text-[#4b5563] mt-2 ml-1">Check your inbox for <span className="text-[#00d4c3]">{email}</span></p>
              </div>

              {/* New Password */}
              <div>
                <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-widest mb-2 ml-1">
                  New Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4b5563]" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => { setNewPassword(e.target.value); setError(''); }}
                    className="w-full pl-12 pr-12 py-4 rounded-xl bg-[#0a0a0c] border border-white/[0.08] text-[#f4f6fb] focus:border-[#00d4c3]/50 outline-none transition-all"
                    placeholder="Min 8 chars, upper+lower+number+symbol"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-[#4b5563] hover:text-[#9ca3af]"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {newPassword && (
                  <div className="mt-2 ml-1">
                    <div className="w-full h-1 rounded-full bg-white/[0.05] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: strength.width, backgroundColor: strength.color }}
                      />
                    </div>
                    <p className="text-[10px] mt-1" style={{ color: strength.color }}>
                      {strength.label}
                    </p>
                  </div>
                )}
              </div>

              {/* Confirm Password */}
              <div>
                <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-widest mb-2 ml-1">
                  Confirm New Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4b5563]" />
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => { setConfirmPassword(e.target.value); setError(''); }}
                    className={`w-full pl-12 pr-12 py-4 rounded-xl bg-[#0a0a0c] border text-[#f4f6fb] focus:border-[#00d4c3]/50 outline-none transition-all ${
                      confirmPassword && confirmPassword !== newPassword
                        ? 'border-[#ff3b30]/50'
                        : 'border-white/[0.08]'
                    }`}
                    placeholder="Re-enter your new password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-[#4b5563] hover:text-[#9ca3af]"
                  >
                    {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {confirmPassword && confirmPassword !== newPassword && (
                  <p className="text-[10px] text-[#ff3b30] mt-1 ml-1">Passwords do not match</p>
                )}
              </div>

              <button
                type="submit"
                disabled={isLoading || otp.length !== 6}
                className="w-full py-4 bg-gradient-to-r from-[#00d4c3] to-[#00a896] text-[#050505] font-bold rounded-xl shadow-lg shadow-[#00d4c3]/20 hover:scale-[0.98] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Resetting...</>
                ) : (
                  <><Lock className="w-4 h-4" /> Reset Password</>
                )}
              </button>

              <button
                type="button"
                onClick={() => animateStepTransition(() => { setStep('email'); setOtp(''); setNewPassword(''); setConfirmPassword(''); setError(''); setSuccess(''); })}
                className="w-full py-3 text-[#6b7280] text-xs hover:text-[#00d4c3] transition-colors"
              >
                Didn't receive a code? Go back
              </button>
            </form>
          )}

          {/* Footer */}
          {!isComplete && (
            <div className="mt-6 pt-5 border-t border-white/[0.05] text-center">
              <button
                onClick={() => navigate('/login')}
                className="text-xs text-[#6b7280] hover:text-[#00d4c3] transition-colors"
              >
                Back to Login
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
