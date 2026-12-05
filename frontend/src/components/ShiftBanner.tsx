import { useState, useEffect } from 'react';
import { Clock, AlertTriangle, User } from 'lucide-react';
import { useShift } from '../hooks/useShift';
import { useLanguage } from '../context/LanguageContext';
import Badge from './ui/Badge';
import { formatINR } from '../utils/currency';

export default function ShiftBanner() {
  const { activeShift, isShiftOpen, loading } = useShift();
  const { t } = useLanguage();
  const [duration, setDuration] = useState('');

  useEffect(() => {
    if (!activeShift || !isShiftOpen) return;

    const updateDuration = () => {
      const opened = new Date(activeShift.opened_at).getTime();
      const now = Date.now();
      const diff = Math.floor((now - opened) / 1000);
      const hours = Math.floor(diff / 3600);
      const minutes = Math.floor((diff % 3600) / 60);
      setDuration(`${hours}h ${minutes}m`);
    };

    updateDuration();
    const interval = setInterval(updateDuration, 60000);
    return () => clearInterval(interval);
  }, [activeShift, isShiftOpen]);

  if (loading) return null;

  if (!isShiftOpen) {
    return (
      <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 border border-amber-200 rounded-lg">
        <AlertTriangle className="w-4 h-4 text-amber-600" />
        <span className="text-sm text-amber-700 font-medium">{t('shift.none')}</span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-4 px-3 py-1.5 bg-emerald-50 border border-emerald-200 rounded-lg">
      <Badge variant="success">{t('shift.open')}</Badge>
      <div className="flex items-center gap-1 text-sm text-gray-600">
        <User className="w-3.5 h-3.5" />
        <span>{activeShift?.user?.full_name ?? 'Cashier'}</span>
      </div>
      <div className="flex items-center gap-1 text-sm text-gray-600">
        <Clock className="w-3.5 h-3.5" />
        <span>{duration}</span>
      </div>
      <div className="text-sm font-medium text-gray-700">
        {formatINR(activeShift?.opening_balance ?? 0)}
      </div>
    </div>
  );
}
