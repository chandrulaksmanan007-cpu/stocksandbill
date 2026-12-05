import React, { useState } from 'react';
import Modal from './ui/Modal';
import Input from './ui/Input';
import Select from './ui/Select';
import Button from './ui/Button';
import { createStoreProfile } from '../services/config.api';
import { useAuth } from '../context/AuthContext';
import { useTenantConfig } from '../context/TenantConfigContext';
import { useLanguage } from '../context/LanguageContext';
import { SUPPORTED_LANGUAGES, type LanguageCode } from '../i18n/translations';
import { extractErrorMessage } from '../services/api';

interface StoreProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  requireCredentials?: boolean;
  onSuccess?: () => void;
}

export default function StoreProfileModal({
  isOpen,
  onClose,
  requireCredentials = false,
  onSuccess,
}: StoreProfileModalProps) {
  const { setSession } = useAuth();
  const { refreshConfig } = useTenantConfig();
  const { language, setLanguage, t } = useLanguage();

  const [name, setName] = useState('');
  const [gstin, setGstin] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [storeLang, setStoreLang] = useState<LanguageCode>(language);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await createStoreProfile({
        name,
        gstin,
        address,
        phone,
        language: storeLang,
        ...(requireCredentials ? { email, password } : {}),
      });
      setSession(res.access_token, res.user);
      await setLanguage(storeLang, false);
      await refreshConfig();
      setName('');
      setGstin('');
      setAddress('');
      setPhone('');
      setEmail('');
      setPassword('');
      onClose();
      onSuccess?.();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to create store profile'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t('store.createTitle')} size="md">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
            {error}
          </div>
        )}
        <Input
          label={t('store.name')}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Sri Lakshmi Supermart"
          required
          autoFocus
        />
        <div className="grid grid-cols-2 gap-3">
          <Input
            label={t('store.gstin')}
            value={gstin}
            onChange={(e) => setGstin(e.target.value.toUpperCase())}
            placeholder="29ABCDE1234F1Z5"
          />
          <Input
            label={t('store.phone')}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 9876543210"
          />
        </div>
        <Input
          label={t('store.address')}
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Shop No, Street, City, State"
        />
        <Select
          label={t('store.language')}
          value={storeLang}
          onChange={(e) => setStoreLang(e.target.value as LanguageCode)}
          options={SUPPORTED_LANGUAGES.map((l) => ({
            value: l.code,
            label: `${l.nativeName} (${l.name})`,
          }))}
        />
        {requireCredentials && (
          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-gray-200">
            <Input
              label={t('auth.email')}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@store.in"
              required
            />
            <Input
              label={t('auth.password')}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 4 chars"
              required
            />
          </div>
        )}
        <div className="flex justify-end gap-2 pt-3 border-t border-gray-200">
          <Button variant="outline" type="button" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" type="submit" loading={saving}>
            {t('store.createButton')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
