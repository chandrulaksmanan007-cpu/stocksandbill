import { useEffect, useCallback } from 'react';
import type { KeyboardShortcut } from '../utils/shortcuts';
import { registerShortcut, unregisterShortcut, handleKeyboardEvent } from '../utils/shortcuts';

export function useKeyboardShortcuts(shortcuts: KeyboardShortcut[]) {
  const handler = useCallback((e: KeyboardEvent) => {
    // Don't fire shortcuts when typing in inputs
    const target = e.target as HTMLElement;
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') {
      // Allow function keys even in inputs
      if (!e.key.startsWith('F')) return;
    }
    handleKeyboardEvent(e);
  }, []);

  useEffect(() => {
    shortcuts.forEach(registerShortcut);
    window.addEventListener('keydown', handler);

    return () => {
      shortcuts.forEach(unregisterShortcut);
      window.removeEventListener('keydown', handler);
    };
  }, [shortcuts, handler]);
}
