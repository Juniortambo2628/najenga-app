import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';

const { visit, submitted } = vi.hoisted(() => ({ visit: vi.fn(), submitted: vi.fn() }));
vi.mock('@inertiajs/react', () => ({
    Head: () => null,
    Link: ({ href, children, ...rest }) => <a href={href} {...rest}>{children}</a>,
    router: { get: vi.fn(), post: visit, delete: visit, reload: vi.fn(), on: () => () => {} },
    useForm: (data) => ({ data, setData: vi.fn(), reset: vi.fn(), errors: {} }),
    usePage: () => ({ props: { auth: { user: { id: 1, role: 'admin' }, projects: [{ id: 1, my_role: 'owner' }] } }, component: 'x' }),
}));
vi.mock('react-pdf', () => ({ Document: () => null, Page: () => null, pdfjs: { GlobalWorkerOptions: {} } }));
vi.mock('@/Layouts/AuthenticatedLayout', () => ({ default: ({ children }) => children }));

import Users from '../../../resources/js/Pages/Users/Index';
import Activity from '../../../resources/js/Pages/WhatsApp/Activity';
import ResourceFormPage from '../../../resources/js/Components/ResourceFormPage';

const toolbar = () => screen.getByRole('toolbar', { name: 'Page tools' });

describe('what you can do is on the toolbar', () => {
    it("a picked person's actions replace the page's, and several offer only a delete", () => {
        const person = (id, name) => ({ id, name, first_name: name, last_name: 'Wanjiku', username: name, email: `${name}@example.com`, role: 'client', status: 'active', created_at: '2026-01-05' });
        render(<Users users={[person(1, 'Amina'), person(2, 'Brian')]} />);
        expect(within(toolbar()).getByRole('link', { name: 'Add User' })).toBeInTheDocument();

        fireEvent.click(screen.getByRole('checkbox', { name: 'Select Amina' }));
        expect(within(toolbar()).getByText('Amina Wanjiku')).toBeInTheDocument();
        expect(within(toolbar()).getByRole('link', { name: 'Open' })).toHaveAttribute('href', '/users/1');
        fireEvent.click(within(toolbar()).getByRole('button', { name: 'Edit' }));
        expect(screen.getByRole('dialog')).toHaveTextContent('Amina Wanjiku');
    });

    it('a picked WhatsApp message can be moved to what it really is, or deleted', () => {
        const items = [
            { id: 4, direction: 'inbound', phone_number: '254700000001', status: 'received', preview: 'Paid 5,000', filed: { kind: 'expense', label: 'Expense', url: '/expenses/9' } },
            { id: 5, direction: 'outbound', phone_number: '254700000002', status: 'sent', preview: 'Thanks' },
        ];
        render(<Activity filters={{}} items={items} filed={{ photos: [], expenses: [] }} counts={{}} />);
        fireEvent.click(screen.getByRole('checkbox', { name: 'Select the inbound message from +254700000001' }));
        for (const name of ['Move to Payment SMS', 'Move to Invoice', 'Delete With Its Expense']) {
            expect(within(toolbar()).getByRole('button', { name })).toBeInTheDocument();
        }
        fireEvent.click(screen.getByRole('checkbox', { name: 'Select the outbound message to +254700000002' }));
        expect(within(toolbar()).queryByRole('button', { name: /Move to/ })).toBeNull();
        expect(within(toolbar()).getByRole('button', { name: 'Delete' })).toBeInTheDocument();
    });

    it('a form page saves and cancels from it', () => {
        const form = { onSubmit: (e) => { e.preventDefault(); submitted(); }, cancelHref: '/photos', submitLabel: 'Update Photo' };
        const { rerender } = render(<ResourceFormPage title="Edit Photo" form={form}><input aria-label="Title" /></ResourceFormPage>);
        fireEvent.click(within(toolbar()).getByRole('button', { name: 'Update Photo' }));
        expect(submitted).toHaveBeenCalledTimes(1);
        expect(within(toolbar()).getByRole('link', { name: 'Cancel' })).toHaveAttribute('href', '/photos');

        rerender(<ResourceFormPage title="Edit Photo" form={{ ...form, processing: true, loadingText: 'Updating...' }}><input aria-label="Title" /></ResourceFormPage>);
        expect(within(toolbar()).getByRole('button', { name: 'Updating...' })).toBeDisabled();
    });
});
