import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

const verify = vi.hoisted(() => vi.fn());
// As laravel/passkeys does: offering passkeys in the email field is "loading" until one is picked.
vi.mock('@laravel/passkeys/react', () => ({
    usePasskeyVerify: ({ autofill = false }) => ({ verify, isLoading: autofill, error: null, isSupported: true }),
}));
vi.mock('@inertiajs/react', () => ({ Head: () => null, Link: ({ children, ...rest }) => <a {...rest}>{children}</a> }));
vi.mock('@/Layouts/KitAuth', () => ({ default: ({ children }) => children, authLayout: () => ({ children }) => children }));
vi.mock('@okjt/dashboard', () => ({ SignInPage: ({ passkey }) => passkey }));

import Login from '../../../resources/js/Pages/Auth/Login';

describe('Signing in with a passkey', () => {
    it('leaves the button ready while the email field offers passkeys', () => {
        render(<Login />);
        const button = screen.getByRole('button', { name: 'Sign in with passkey' });
        expect(button).toBeEnabled();
        fireEvent.click(button);
        expect(verify).toHaveBeenCalled();
    });
});
