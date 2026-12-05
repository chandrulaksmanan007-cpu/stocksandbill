import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Store, Lock, Mail, Zap, PlusCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { extractErrorMessage } from '../services/api';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import LanguageSelector from '../components/LanguageSelector';
import StoreProfileModal from '../components/StoreProfileModal';

export default function Login() {
  const { login, isAuthenticated } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showNewStore, setShowNewStore] = useState(false);

  React.useEffect(() => {
    if (isAuthenticated) {
      navigate('/pos', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const performLogin = async (loginEmail: string, loginPass: string) => {
    setError('');
    setLoading(true);
    try {
      await login(loginEmail, loginPass);
      navigate('/pos', { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, 'Invalid email or password'));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await performLogin(email, password);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-indigo-950 to-gray-900 flex flex-col items-center justify-center p-4 relative">
      <div className="absolute top-4 right-4">
        <LanguageSelector />
      </div>

      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-indigo-600 text-white shadow-lg">
            <Store className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">{t('auth.title')}</h1>
          <p className="text-sm text-gray-500">{t('auth.subtitle')}</p>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label={t('auth.email')}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@demo.com"
            icon={<Mail className="w-4 h-4" />}
            required
            autoFocus
          />
          <Input
            label={t('auth.password')}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            icon={<Lock className="w-4 h-4" />}
            required
          />
          <Button type="submit" variant="primary" size="lg" className="w-full" loading={loading}>
            {t('auth.signIn')}
          </Button>
        </form>

        <div className="border-t border-gray-200 pt-4 space-y-3">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wider text-center">
            {t('auth.demoAccess')}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={() => performLogin('admin@demo.com', 'admin123')}
            >
              <Zap className="w-3.5 h-3.5 text-indigo-600" />
              {t('auth.adminDemo')}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={() => performLogin('cashier@demo.com', 'cashier123')}
            >
              <Zap className="w-3.5 h-3.5 text-emerald-600" />
              {t('auth.cashierDemo')}
            </Button>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="w-full text-indigo-600 hover:bg-indigo-50"
            onClick={() => setShowNewStore(true)}
          >
            <PlusCircle className="w-4 h-4" />
            {t('auth.newStoreProfile')}
          </Button>
        </div>
      </div>

      <StoreProfileModal
        isOpen={showNewStore}
        onClose={() => setShowNewStore(false)}
        requireCredentials
        onSuccess={() => navigate('/pos', { replace: true })}
      />
    </div>
  );
}
