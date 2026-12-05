export interface KeyboardShortcut {
  key: string;
  label: string;
  handler: () => void;
  ctrlKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
}

const registry: Map<string, KeyboardShortcut> = new Map();

function getShortcutKey(shortcut: KeyboardShortcut): string {
  const parts: string[] = [];
  if (shortcut.ctrlKey) parts.push('Ctrl');
  if (shortcut.altKey) parts.push('Alt');
  if (shortcut.shiftKey) parts.push('Shift');
  parts.push(shortcut.key);
  return parts.join('+');
}

export function registerShortcut(shortcut: KeyboardShortcut): void {
  const key = getShortcutKey(shortcut);
  registry.set(key, shortcut);
}

export function unregisterShortcut(shortcut: KeyboardShortcut): void {
  const key = getShortcutKey(shortcut);
  registry.delete(key);
}

export function handleKeyboardEvent(e: KeyboardEvent): void {
  const parts: string[] = [];
  if (e.ctrlKey) parts.push('Ctrl');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');
  parts.push(e.key);
  const key = parts.join('+');

  const shortcut = registry.get(key);
  if (shortcut) {
    e.preventDefault();
    shortcut.handler();
  }
}

export const POS_SHORTCUT_KEYS = [
  { key: 'F2', label: 'New Sale' },
  { key: 'F3', label: 'Hold' },
  { key: 'F4', label: 'Recall' },
  { key: 'F9', label: 'Payment' },
  { key: 'Escape', label: 'Clear' },
] as const;
