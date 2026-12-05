import { useState, useCallback, useMemo, useEffect } from 'react';
import type { Shift, CashMovement } from '../types/models';
import * as shiftApi from '../services/shift.api';

const SHIFT_SYNC_EVENT = 'pos-shift-changed';

export function useShift() {
  const [activeShift, setActiveShift] = useState<Shift | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchActiveShift = useCallback(async () => {
    setLoading(true);
    try {
      const shift = await shiftApi.getActiveShift();
      setActiveShift(shift);
    } catch {
      setActiveShift(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchActiveShift();
    const onSync = () => {
      fetchActiveShift();
    };
    window.addEventListener(SHIFT_SYNC_EVENT, onSync);
    return () => window.removeEventListener(SHIFT_SYNC_EVENT, onSync);
  }, [fetchActiveShift]);

  const notifySync = () => window.dispatchEvent(new Event(SHIFT_SYNC_EVENT));

  const openShift = useCallback(async (openingBalance: number, notes?: string) => {
    const shift = await shiftApi.openShift({ opening_balance: openingBalance, notes });
    setActiveShift(shift);
    notifySync();
    return shift;
  }, []);

  const closeShift = useCallback(async (closingBalance: number, denominations?: Record<string, number>, notes?: string) => {
    if (!activeShift) throw new Error('No active shift');
    const shift = await shiftApi.closeShift(activeShift.id, { closing_balance: closingBalance, denominations, notes });
    setActiveShift(null);
    notifySync();
    return shift;
  }, [activeShift]);

  const addCashMovement = useCallback(async (type: 'cash_in' | 'cash_out', amount: number, reason: string): Promise<CashMovement> => {
    if (!activeShift) throw new Error('No active shift');
    const movement = await shiftApi.addCashMovement(activeShift.id, { type, amount, reason });
    await fetchActiveShift();
    notifySync();
    return movement;
  }, [activeShift, fetchActiveShift]);

  const isShiftOpen = useMemo(() => activeShift?.status === 'open', [activeShift]);

  return {
    activeShift,
    loading,
    isShiftOpen,
    openShift,
    closeShift,
    addCashMovement,
    refreshShift: fetchActiveShift,
  };
}
