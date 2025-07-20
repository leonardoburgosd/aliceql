/**
 * Tests for Ollama UI components
 */

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { OllamaOptimizationConfig } from '../ollama-optimization-config';
import { KeyboardShortcutsHelp } from '../keyboard-shortcuts-help';
import { OllamaOnboarding } from '../ollama-onboarding';
import { AnimatedContainer, FadeIn, SlideIn } from '../ui/animated-container';
import { EnhancedTooltip, HelpTooltip } from '../ui/enhanced-tooltip';

// Mock localStorage
const localStorageMock = (() => {
    let store: Record<string, string> = {};
    return {
        getItem: vi.fn((key: string) => store[key] || null),
        setItem: vi.fn((key: string, value: string) => { store[key] = value; }),
        clear: vi.fn(() => { store = {}; }),
        removeItem: vi.fn((key: string) => { delete store[key]; }),
    };
})();

Object.defineProperty(window, 'localStorage', { value: localStorageMock });

// Mock framer-motion to avoid animation issues in tests
vi.mock('framer-motion', () => ({
    motion: {
        div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
    },
    AnimatePresence: ({ children }: any) => <>{children}</>,
}));

describe('AnimatedContainer', () => {
    it('renders children when visible', () => {
        render(
            <AnimatedContainer isVisible={true}>
                <div data-testid="test-content">Test Content</div>
            </AnimatedContainer>
        );

        expect(screen.getByTestId('test-content')).toBeInTheDocument();
    });

    it('does not render children when not visible', () => {
        render(
            <AnimatedContainer isVisible={false}>
                <div data-testid="test-content">Test Content</div>
            </AnimatedContainer>
        );

        expect(screen.queryByTestId('test-content')).not.toBeInTheDocument();
    });
});

describe('EnhancedTooltip', () => {
    it('renders trigger content', () => {
        render(
            <EnhancedTooltip content="Tooltip content">
                <button data-testid="tooltip-trigger">Hover me</button>
            </EnhancedTooltip>
        );

        expect(screen.getByTestId('tooltip-trigger')).toBeInTheDocument();
    });
});

describe('KeyboardShortcutsHelp', () => {
    it('renders trigger button', () => {
        render(<KeyboardShortcutsHelp />);

        expect(screen.getByText('Atajos de Teclado')).toBeInTheDocument();
    });

    it('opens dialog when trigger is clicked', () => {
        render(<KeyboardShortcutsHelp />);

        fireEvent.click(screen.getByText('Atajos de Teclado'));

        // Dialog should be open
        expect(screen.getByRole('dialog')).toBeInTheDocument();
    });
});

describe('OllamaOnboarding', () => {
    beforeEach(() => {
        localStorageMock.getItem.mockImplementation((key) => {
            if (key === 'ollama-onboarding-completed') {
                return null; // Simulate first-time user
            }
            return null;
        });
    });

    it('shows onboarding for first-time users', () => {
        render(<OllamaOnboarding />);

        // Dialog should be open automatically for first-time users
        expect(screen.getByText('Bienvenido a Ollama')).toBeInTheDocument();
    });

    it('allows navigation between steps', () => {
        render(<OllamaOnboarding />);

        // Initial step
        expect(screen.getByText('Bienvenido a Ollama')).toBeInTheDocument();

        // Navigate to next step
        fireEvent.click(screen.getByText('Siguiente'));

        // Should show installation step
        expect(screen.getByText('Instala Ollama en tu sistema')).toBeInTheDocument();
    });

    it('completes onboarding when finished', () => {
        render(<OllamaOnboarding />);

        // Navigate to last step
        fireEvent.click(screen.getByText('Siguiente')); // Step 2
        fireEvent.click(screen.getByText('Siguiente')); // Step 3
        fireEvent.click(screen.getByText('Siguiente')); // Step 4

        // Complete onboarding
        fireEvent.click(screen.getByText('Finalizar'));

        // Should save to localStorage
        expect(localStorageMock.setItem).toHaveBeenCalledWith('ollama-onboarding-completed', 'true');
    });
});

describe('OllamaOptimizationConfig', () => {
    it('renders configuration options', () => {
        render(<OllamaOptimizationConfig />);

        expect(screen.getByText('Optimización de Rendimiento')).toBeInTheDocument();
        expect(screen.getByText('Cache')).toBeInTheDocument();
        expect(screen.getByText('Prompts')).toBeInTheDocument();
        expect(screen.getByText('Carga Diferida')).toBeInTheDocument();
    });

    it('allows switching between tabs', () => {
        render(<OllamaOptimizationConfig />);

        // Default tab is 'cache'
        expect(screen.getByText('Habilitar Cache')).toBeInTheDocument();

        // Switch to 'prompt' tab
        fireEvent.click(screen.getByRole('tab', { name: 'Prompts' }));

        // Should show prompt options
        expect(screen.getByText('Tablas Máximas en Esquema')).toBeInTheDocument();
    });

    it('saves configuration when save button is clicked', () => {
        render(<OllamaOptimizationConfig />);

        fireEvent.click(screen.getByText('Guardar Configuración'));

        // Should save to localStorage
        expect(localStorageMock.setItem).toHaveBeenCalled();
    });
});