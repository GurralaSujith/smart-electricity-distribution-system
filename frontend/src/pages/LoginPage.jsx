import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Zap, Lock, Mail, ArrowRight, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import ErrorBanner from '../components/ErrorBanner';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fillDemoAdmin = () => {
    setEmail('admin@smartgrid.io');
    setPassword('Password@123');
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter both email and password.');
      return;
    }

    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0B1120] px-4 py-10">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-2 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl">
        {/* Left Info Panel */}
        <div className="hidden lg:flex flex-col justify-between bg-gradient-to-br from-[#0F172A] via-[#0B1120] to-sky-950 p-8 text-white">
          <div>
            <div className="inline-flex items-center gap-2.5 rounded-xl bg-sky-500/15 border border-sky-400/25 px-3 py-1.5 text-xs font-semibold text-sky-300">
              <Zap className="h-4 w-4" />
              B.Tech Final-Year Capstone
            </div>
            <h1 className="mt-6 text-2xl font-bold leading-snug">
              Smart Electricity Power Distribution &amp; Blackout Prevention System
            </h1>
            <p className="mt-3 text-sm text-slate-300 leading-relaxed">
              An intelligent grid operations platform applying Linear Algebra (Vectors,
              Source-to-Area Distribution Matrices, and Constrained Linear Equations) to
              mitigate power shortages and prevent critical zone blackouts.
            </p>
          </div>

          <div className="space-y-3 rounded-xl bg-white/5 border border-white/10 p-4 text-xs text-slate-300">
            <p className="font-semibold text-sky-300">Demonstration Capabilities</p>
            <ul className="space-y-1.5 list-disc list-inside">
              <li>Real-time-style simulated grid load &amp; shortage detection</li>
              <li>Priority-weighted Active-Set Linear Equation solver</li>
              <li>Rule-based Blackout Risk engine &amp; MongoDB audit history</li>
            </ul>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="p-8 sm:p-10 flex flex-col justify-center">
          <div className="lg:hidden flex items-center gap-2 mb-6">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500 text-white">
              <Zap className="h-5 w-5" />
            </div>
            <span className="font-bold text-slate-900 dark:text-white">GridPulse AI</span>
          </div>

          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Operator Sign In
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Access the Smart Grid Control Center
          </p>

          <div className="mt-5">
            <ErrorBanner message={error} />
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@smartgrid.io"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-60 transition-colors"
            >
              {submitting ? 'Authenticating...' : 'Sign In to Control Room'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <button
            type="button"
            onClick={fillDemoAdmin}
            className="mt-3 w-full inline-flex items-center justify-center gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-2 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:bg-sky-500/20 transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Fill Demo Admin Credentials (admin@smartgrid.io)
          </button>

          <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Need a new operator account?{' '}
            <Link to="/register" className="font-semibold text-sky-500 hover:underline">
              Register here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
