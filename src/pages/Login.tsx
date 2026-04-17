import { useState, useRef, useEffect } from 'react';
import { Shield, Lock, User as UserIcon, Eye, EyeOff, AlertCircle, Fingerprint, Zap, BrainCircuit, Mail, UserPlus, KeyRound } from 'lucide-react';
import { useData } from '@/context/DataContext';
import type { LoginFormData, SignInFormData, AuthMode } from '@/types';
import gsap from 'gsap';
import { useNavigate, Link } from 'react-router-dom';

interface LoginProps {
  onLogin: () => void;
}

export default function Login({ onLogin }: LoginProps) {
  const navigate = useNavigate();
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [formData, setFormData] = useState<LoginFormData & SignInFormData>({
    username: '',
    password: '',
    email: '',
    confirmPassword: '',
    fullName: '',
    role: 'admin',
    rememberMe: false
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const { login, signin } = useData();

  const containerRef = useRef<HTMLDivElement>(null);
  const leftPanelRef = useRef<HTMLDivElement>(null);
  const rightPanelRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const logoRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const tl = gsap.timeline();
    tl.fromTo(containerRef.current, { opacity: 0 }, { opacity: 1, duration: 0.3 })
      .fromTo(leftPanelRef.current, { opacity: 0, x: -80 }, { opacity: 1, x: 0, duration: 1, ease: 'power3.out' }, '-=0.1')
      .fromTo(glowRef.current, { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1, duration: 1.5, ease: 'power2.out' }, '-=0.8')
      .fromTo(logoRef.current, { opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1, duration: 0.8, ease: 'back.out(1.4)' }, '-=1')
      .fromTo(rightPanelRef.current, { opacity: 0, x: 80 }, { opacity: 1, x: 0, duration: 1, ease: 'power3.out' }, '-=0.8')
      .fromTo(formRef.current?.children || [], { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.6, stagger: 0.1, ease: 'power3.out' }, '-=0.5');
  }, []);

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};
    
    if (!formData.username.trim()) {
      errors.username = 'Username is required';
    } else if (formData.username.length < 3) {
      errors.username = 'Username must be at least 3 characters';
    }
    
    if (!formData.password) {
      errors.password = 'Password is required';
    } else if (formData.password.length < 8) {
      errors.password = 'Password must be at least 8 characters';
    } else if (authMode === 'signin' && !/^(?=.*[A-Za-z])(?=.*\d)/.test(formData.password)) {
      errors.password = 'Password must include at least one letter and one number';
    }
    
    if (authMode === 'signin') {
      if (!formData.email.trim()) {
        errors.email = 'Email is required';
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
        errors.email = 'Invalid email format';
      }
      
      if (!formData.fullName?.trim()) {
        errors.fullName = 'Full name is required';
      }
      
      if (!formData.confirmPassword) {
        errors.confirmPassword = 'Please confirm your password';
      } else if (formData.password !== formData.confirmPassword) {
        errors.confirmPassword = 'Passwords do not match';
      }
    }
    
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    if (!validateForm()) {
      return;
    }
    
    setIsLoading(true);
    
    try {
      let result;
      if (authMode === 'login') {
        result = await login(formData.username, formData.password);
      } else {
        result = await signin({
          username: formData.username,
          password: formData.password,
          email: formData.email,
          fullName: formData.fullName!,
          confirmPassword: formData.confirmPassword,
          role: formData.role!
        });
      }
      
      if (result.success && result.user) {
        gsap.to([leftPanelRef.current, rightPanelRef.current], {
          opacity: 0,
          y: -30,
          duration: 0.5,
          ease: 'power3.in',
          onComplete: () => {
            onLogin();
            navigate('/');
          },
        });
      } else {
        setError(result.error || 'Authentication failed');
        const tl = gsap.timeline();
        tl.to(formRef.current, { x: -12, duration: 0.06 })
          .to(formRef.current, { x: 12, duration: 0.06 })
          .to(formRef.current, { x: 0, duration: 0.06 });
      }
    } catch (err) {
      setError('An unexpected error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  const handleInputChange = (field: string, value: string | boolean) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  const toggleAuthMode = () => {
    setAuthMode(prev => prev === 'login' ? 'signin' : 'login');
    setError('');
    setFieldErrors({});
    setFormData({
      username: '',
      password: '',
      email: '',
      confirmPassword: '',
      fullName: '',
      role: 'admin',
      rememberMe: false
    });
  };

  const features = [
    { icon: BrainCircuit, text: 'Llama 3.1 Neural Analysis' },
    { icon: Zap, text: 'Real-time Threat Detection' },
    { icon: Shield, text: 'Automated Incident Response' },
  ];

  return (
    <div ref={containerRef} className="min-h-screen flex flex-col lg:flex-row bg-[#050505] overflow-hidden relative font-sans">
      {/* Background Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-2 h-2 rounded-full bg-[#00d4c3]/30 animate-pulse" />
        <div className="absolute top-1/2 left-1/5 w-1.5 h-1.5 rounded-full bg-[#ff3b30]/20 animate-pulse" />
      </div>

      {/* Left Panel */}
      <div ref={leftPanelRef} className="hidden lg:flex lg:w-1/2 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[#00d4c3]/5 via-transparent to-[#ff3b30]/5" />
        <div ref={glowRef} className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px]">
          <div className="absolute inset-0 bg-[radial-gradient(circle,rgba(0,212,195,0.15)_0%,transparent_60%)] rounded-full animate-pulse" />
        </div>
        
        <div className="relative z-10 flex flex-col justify-center px-12 xl:px-20 w-full">
          <div ref={logoRef} className="mb-10">
            <div className="flex items-center gap-5 mb-8">
              <div className="relative">
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[#00d4c3] to-[#00a896] flex items-center justify-center shadow-2xl shadow-[#00d4c3]/30">
                  <Shield className="w-10 h-10 text-[#050505]" />
                </div>
              </div>
              <div>
                <h1 className="text-4xl font-bold text-[#f4f6fb] tracking-tight">Aegis AI</h1>
                <p className="text-[#6b7280] text-sm uppercase tracking-[0.2em] mt-1">Next-Gen SIEM Platform</p>
              </div>
            </div>
          </div>

          <h2 className="text-4xl xl:text-5xl font-bold text-[#f4f6fb] mb-6 leading-[1.1]">
            AI-Powered Security.<br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#00d4c3] to-[#00a896]">Detected by Llama 3.</span>
          </h2>

          <div className="space-y-4 mt-8">
            {features.map((feature, index) => (
              <div key={index} className="flex items-center gap-4 group">
                <div className="w-12 h-12 rounded-xl bg-[rgba(0,212,195,0.1)] flex items-center justify-center border border-[rgba(0,212,195,0.2)]">
                  <feature.icon className="w-5 h-5 text-[#00d4c3]" />
                </div>
                <span className="text-[#e5e7eb] font-medium">{feature.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right Panel */}
      <div ref={rightPanelRef} className="w-full lg:w-1/2 flex items-center justify-center p-4 relative min-h-screen">
        <div className="w-full max-w-md relative z-10">
          <div className="relative bg-[#111318]/80 backdrop-blur-xl border border-white/[0.08] rounded-3xl p-8 shadow-2xl">
            <div className="flex items-center gap-3 mb-6">
              <Fingerprint className="w-8 h-8 text-[#00d4c3]" />
              <div>
                <h2 className="text-2xl font-bold text-[#f4f6fb]">
                  {authMode === 'login' ? 'Secure Login' : 'Create Account'}
                </h2>
                <p className="text-[#6b7280] text-xs">
                  {authMode === 'login' ? 'Enter your Aegis credentials' : 'Join the security team'}
                </p>
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-3 p-3 rounded-xl bg-[#ff3b30]/10 border border-[#ff3b30]/30 text-[#ff3b30] text-xs mb-6">
                <AlertCircle className="w-4 h-4" />
                <span>{error}</span>
              </div>
            )}

            <form ref={formRef} onSubmit={handleSubmit} className="space-y-5">
              {authMode === 'signin' && (
                <div className={focusedField === 'fullName' ? 'scale-[1.02] transition-transform' : ''}>
                  <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-widest mb-2 ml-1">Full Name</label>
                  <div className="relative">
                    <UserPlus className={`absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 transition-colors ${focusedField === 'fullName' ? 'text-[#00d4c3]' : 'text-[#4b5563]'}`} />
                    <input
                      type="text"
                      value={formData.fullName}
                      onChange={(e) => handleInputChange('fullName', e.target.value)}
                      onFocus={() => setFocusedField('fullName')}
                      onBlur={() => setFocusedField(null)}
                      className={`w-full pl-12 pr-4 py-4 rounded-xl bg-[#0a0a0c] border text-[#f4f6fb] focus:border-[#00d4c3]/50 outline-none transition-all ${
                        fieldErrors.fullName ? 'border-[#ff3b30]/50' : 'border-white/[0.08]'
                      }`}
                      placeholder="John Doe"
                      required
                    />
                  </div>
                  {fieldErrors.fullName && (
                    <p className="text-[10px] text-[#ff3b30] mt-1 ml-1">{fieldErrors.fullName}</p>
                  )}
                </div>
              )}

              {authMode === 'signin' && (
                <div className={focusedField === 'email' ? 'scale-[1.02] transition-transform' : ''}>
                  <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-widest mb-2 ml-1">Email</label>
                  <div className="relative">
                    <Mail className={`absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 transition-colors ${focusedField === 'email' ? 'text-[#00d4c3]' : 'text-[#4b5563]'}`} />
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => handleInputChange('email', e.target.value)}
                      onFocus={() => setFocusedField('email')}
                      onBlur={() => setFocusedField(null)}
                      className={`w-full pl-12 pr-4 py-4 rounded-xl bg-[#0a0a0c] border text-[#f4f6fb] focus:border-[#00d4c3]/50 outline-none transition-all ${
                        fieldErrors.email ? 'border-[#ff3b30]/50' : 'border-white/[0.08]'
                      }`}
                      placeholder="john@example.com"
                      required
                    />
                  </div>
                  {fieldErrors.email && (
                    <p className="text-[10px] text-[#ff3b30] mt-1 ml-1">{fieldErrors.email}</p>
                  )}
                </div>
              )}

              <div className={focusedField === 'username' ? 'scale-[1.02] transition-transform' : ''}>
                <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-widest mb-2 ml-1">
                  {authMode === 'login' ? 'Email or username' : 'Username'}
                </label>
                <div className="relative">
                  <UserIcon className={`absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 transition-colors ${focusedField === 'username' ? 'text-[#00d4c3]' : 'text-[#4b5563]'}`} />
                  <input
                    type="text"
                    value={formData.username}
                    onChange={(e) => handleInputChange('username', e.target.value)}
                    onFocus={() => setFocusedField('username')}
                    onBlur={() => setFocusedField(null)}
                    className={`w-full pl-12 pr-4 py-4 rounded-xl bg-[#0a0a0c] border text-[#f4f6fb] focus:border-[#00d4c3]/50 outline-none transition-all ${
                      fieldErrors.username ? 'border-[#ff3b30]/50' : 'border-white/[0.08]'
                    }`}
                    placeholder={authMode === 'login' ? 'you@company.com or jane_doe' : 'jane_doe'}
                    required
                  />
                </div>
                {fieldErrors.username && (
                  <p className="text-[10px] text-[#ff3b30] mt-1 ml-1">{fieldErrors.username}</p>
                )}
              </div>

              <div className={focusedField === 'password' ? 'scale-[1.02] transition-transform' : ''}>
                <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-widest mb-2 ml-1">Password</label>
                <div className="relative">
                  <Lock className={`absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 transition-colors ${focusedField === 'password' ? 'text-[#00d4c3]' : 'text-[#4b5563]'}`} />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={formData.password}
                    onChange={(e) => handleInputChange('password', e.target.value)}
                    onFocus={() => setFocusedField('password')}
                    onBlur={() => setFocusedField(null)}
                    className={`w-full pl-12 pr-12 py-4 rounded-xl bg-[#0a0a0c] border text-[#f4f6fb] focus:border-[#00d4c3]/50 outline-none transition-all ${
                      fieldErrors.password ? 'border-[#ff3b30]/50' : 'border-white/[0.08]'
                    }`}
                    placeholder="••••••••"
                    required
                  />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-4 top-1/2 -translate-y-1/2 text-[#4b5563] hover:text-[#9ca3af]">
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p className="text-[10px] text-[#ff3b30] mt-1 ml-1">{fieldErrors.password}</p>
                )}
              </div>

              {authMode === 'login' && (
                <div className="flex justify-end -mt-2 mb-1">
                  <Link
                    to="/forgot-password"
                    className="text-[11px] text-[#6b7280] hover:text-[#00d4c3] transition-colors flex items-center gap-1"
                  >
                    <KeyRound className="w-3 h-3" />
                    Forgot password?
                  </Link>
                </div>
              )}

              {authMode === 'signin' && (
                <div className={focusedField === 'confirmPassword' ? 'scale-[1.02] transition-transform' : ''}>
                  <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-widest mb-2 ml-1">Confirm Password</label>
                  <div className="relative">
                    <Lock className={`absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 transition-colors ${focusedField === 'confirmPassword' ? 'text-[#00d4c3]' : 'text-[#4b5563]'}`} />
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      value={formData.confirmPassword}
                      onChange={(e) => handleInputChange('confirmPassword', e.target.value)}
                      onFocus={() => setFocusedField('confirmPassword')}
                      onBlur={() => setFocusedField(null)}
                      className={`w-full pl-12 pr-12 py-4 rounded-xl bg-[#0a0a0c] border text-[#f4f6fb] focus:border-[#00d4c3]/50 outline-none transition-all ${
                        fieldErrors.confirmPassword ? 'border-[#ff3b30]/50' : 'border-white/[0.08]'
                      }`}
                      placeholder="••••••••"
                      required
                    />
                    <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="absolute right-4 top-1/2 -translate-y-1/2 text-[#4b5563] hover:text-[#9ca3af]">
                      {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {fieldErrors.confirmPassword && (
                    <p className="text-[10px] text-[#ff3b30] mt-1 ml-1">{fieldErrors.confirmPassword}</p>
                  )}
                </div>
              )}


              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-4 bg-gradient-to-r from-[#00d4c3] to-[#00a896] text-[#050505] font-bold rounded-xl shadow-lg shadow-[#00d4c3]/20 hover:scale-[0.98] transition-all disabled:opacity-50"
              >
                {isLoading 
                  ? (authMode === 'login' ? 'Decrypting Access...' : 'Creating Account...')
                  : (authMode === 'login' ? 'Authorize Session' : 'Create Account')
                }
              </button>

              <div className="flex items-center justify-center py-3">
                <div className="flex-1 h-px bg-white/[0.08]"></div>
                <span className="px-4 text-[10px] text-[#6b7280] uppercase tracking-wider font-bold">
                  {authMode === 'login' ? 'OR' : 'ALREADY HAVE AN ACCOUNT?'}
                </span>
                <div className="flex-1 h-px bg-white/[0.08]"></div>
              </div>

              <button
                type="button"
                onClick={toggleAuthMode}
                className="w-full py-4 bg-white/[0.05] border border-white/[0.08] text-[#f4f6fb] font-bold rounded-xl hover:bg-white/[0.08] hover:border-[#00d4c3]/30 hover:text-[#00d4c3] transition-all"
              >
                {authMode === 'login' ? 'Create New Account' : 'Sign In Instead'}
              </button>
            </form>

            <div className="mt-8 pt-6 border-t border-white/[0.05]">
              <div className="grid gap-2">
                <div className="text-center">
                  <p className="text-[10px] text-[#6b7280]">
                    By {authMode === 'signin' ? 'creating an account' : 'logging in'}, you agree to our terms and conditions
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}