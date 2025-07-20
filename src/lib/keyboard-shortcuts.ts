/**
 * Keyboard Shortcuts System
 * Manages keyboard shortcuts for the application
 */

import { useEffect, useState } from 'react';

export interface KeyboardShortcut {
  id: string;
  keys: string[];
  description: string;
  category: string;
  action: () => void;
  disabled?: boolean;
  global?: boolean;
  preventDefault?: boolean;
  stopPropagation?: boolean;
}

export interface KeyboardShortcutsConfig {
  enabled: boolean;
  shortcuts: KeyboardShortcut[];
}

// Default keyboard shortcuts
export const defaultShortcuts: KeyboardShortcut[] = [
  {
    id: 'generate-query',
    keys: ['Alt', 'g'],
    description: 'Generar consulta SQL',
    category: 'Ollama',
    action: () => {
      const generateButton = document.querySelector('[data-shortcut="generate-query"]');
      if (generateButton instanceof HTMLElement) {
        generateButton.click();
      }
    },
    preventDefault: true,
  },
  {
    id: 'toggle-ollama-panel',
    keys: ['Alt', 'o'],
    description: 'Mostrar/ocultar panel de Ollama',
    category: 'Ollama',
    action: () => {
      const toggleButton = document.querySelector('[data-shortcut="toggle-ollama-panel"]');
      if (toggleButton instanceof HTMLElement) {
        toggleButton.click();
      }
    },
    preventDefault: true,
  },
  {
    id: 'focus-natural-language',
    keys: ['Alt', 'n'],
    description: 'Enfocar entrada de lenguaje natural',
    category: 'Ollama',
    action: () => {
      const input = document.querySelector('[data-shortcut="natural-language-input"]');
      if (input instanceof HTMLElement) {
        input.focus();
      }
    },
    preventDefault: true,
  },
  {
    id: 'accept-query',
    keys: ['Alt', 'Enter'],
    description: 'Aceptar consulta generada',
    category: 'Ollama',
    action: () => {
      const acceptButton = document.querySelector('[data-shortcut="accept-query"]');
      if (acceptButton instanceof HTMLElement) {
        acceptButton.click();
      }
    },
    preventDefault: true,
  },
  {
    id: 'edit-query',
    keys: ['Alt', 'e'],
    description: 'Editar consulta generada',
    category: 'Ollama',
    action: () => {
      const editButton = document.querySelector('[data-shortcut="edit-query"]');
      if (editButton instanceof HTMLElement) {
        editButton.click();
      }
    },
    preventDefault: true,
  },
  {
    id: 'show-help',
    keys: ['?'],
    description: 'Mostrar ayuda de atajos de teclado',
    category: 'General',
    action: () => {
      const helpButton = document.querySelector('[data-shortcut="show-help"]');
      if (helpButton instanceof HTMLElement) {
        helpButton.click();
      }
    },
    global: true,
    preventDefault: true,
  },
];

/**
 * Keyboard shortcuts manager
 */
export class KeyboardShortcutsManager {
  private shortcuts: KeyboardShortcut[] = [];
  private enabled: boolean = true;
  private pressedKeys: Set<string> = new Set();
  private keydownListener: (event: KeyboardEvent) => void;
  private keyupListener: (event: KeyboardEvent) => void;

  constructor(config?: KeyboardShortcutsConfig) {
    this.shortcuts = config?.shortcuts || defaultShortcuts;
    this.enabled = config?.enabled !== false;

    this.keydownListener = this.handleKeyDown.bind(this);
    this.keyupListener = this.handleKeyUp.bind(this);

    if (this.enabled) {
      this.enable();
    }
  }

  /**
   * Enable keyboard shortcuts
   */
  enable(): void {
    this.enabled = true;
    window.addEventListener('keydown', this.keydownListener);
    window.addEventListener('keyup', this.keyupListener);
  }

  /**
   * Disable keyboard shortcuts
   */
  disable(): void {
    this.enabled = false;
    window.removeEventListener('keydown', this.keydownListener);
    window.removeEventListener('keyup', this.keyupListener);
  }

  /**
   * Add a keyboard shortcut
   */
  addShortcut(shortcut: KeyboardShortcut): void {
    this.shortcuts.push(shortcut);
  }

  /**
   * Remove a keyboard shortcut
   */
  removeShortcut(id: string): void {
    this.shortcuts = this.shortcuts.filter(shortcut => shortcut.id !== id);
  }

  /**
   * Update a keyboard shortcut
   */
  updateShortcut(id: string, updates: Partial<KeyboardShortcut>): void {
    this.shortcuts = this.shortcuts.map(shortcut => {
      if (shortcut.id === id) {
        return { ...shortcut, ...updates };
      }
      return shortcut;
    });
  }

  /**
   * Get all keyboard shortcuts
   */
  getShortcuts(): KeyboardShortcut[] {
    return this.shortcuts;
  }

  /**
   * Handle keydown event
   */
  private handleKeyDown(event: KeyboardEvent): void {
    if (!this.enabled) return;

    // Skip if target is an input, textarea, or contenteditable
    const target = event.target as HTMLElement;
    if (
      target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.isContentEditable
    ) {
      // Allow global shortcuts even in input fields
      const globalShortcuts = this.shortcuts.filter(s => s.global);
      if (globalShortcuts.length === 0) return;
    }

    // Add key to pressed keys
    this.pressedKeys.add(this.normalizeKey(event.key));

    // Check if any shortcut matches
    for (const shortcut of this.shortcuts) {
      if (shortcut.disabled) continue;

      // Skip non-global shortcuts if target is an input
      if (
        !shortcut.global &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        continue;
      }

      // Check if all keys in the shortcut are pressed
      const allKeysPressed = shortcut.keys.every(key =>
        this.pressedKeys.has(this.normalizeKey(key))
      );

      if (allKeysPressed && shortcut.keys.length === this.pressedKeys.size) {
        if (shortcut.preventDefault) {
          event.preventDefault();
        }
        if (shortcut.stopPropagation) {
          event.stopPropagation();
        }
        shortcut.action();
        break;
      }
    }
  }

  /**
   * Handle keyup event
   */
  private handleKeyUp(event: KeyboardEvent): void {
    this.pressedKeys.delete(this.normalizeKey(event.key));
  }

  /**
   * Normalize key name
   */
  private normalizeKey(key: string): string {
    // Normalize key names
    switch (key) {
      case ' ':
        return 'Space';
      case 'Control':
        return 'Ctrl';
      case 'ArrowUp':
        return 'Up';
      case 'ArrowDown':
        return 'Down';
      case 'ArrowLeft':
        return 'Left';
      case 'ArrowRight':
        return 'Right';
      default:
        return key;
    }
  }
}

/**
 * Hook for using keyboard shortcuts
 */
export function useKeyboardShortcuts(config?: KeyboardShortcutsConfig) {
  const [manager] = useState(() => new KeyboardShortcutsManager(config));
  const [shortcuts, setShortcuts] = useState(manager.getShortcuts());

  useEffect(() => {
    // Enable shortcuts on mount
    manager.enable();

    // Disable shortcuts on unmount
    return () => {
      manager.disable();
    };
  }, [manager]);

  const addShortcut = (shortcut: KeyboardShortcut) => {
    manager.addShortcut(shortcut);
    setShortcuts(manager.getShortcuts());
  };

  const removeShortcut = (id: string) => {
    manager.removeShortcut(id);
    setShortcuts(manager.getShortcuts());
  };

  const updateShortcut = (id: string, updates: Partial<KeyboardShortcut>) => {
    manager.updateShortcut(id, updates);
    setShortcuts(manager.getShortcuts());
  };

  const enableShortcuts = () => {
    manager.enable();
  };

  const disableShortcuts = () => {
    manager.disable();
  };

  return {
    shortcuts,
    addShortcut,
    removeShortcut,
    updateShortcut,
    enableShortcuts,
    disableShortcuts,
  };
}