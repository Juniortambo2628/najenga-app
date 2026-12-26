import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('@inertiajs/react', () => ({
    Head: () => null,
    Link: ({ href, children, ...rest }) => <a href={href} {...rest}>{children}</a>,
    usePage: () => ({ props: { auth: { user: { id: 1, role: 'admin' }, projects: [] }, flash: {} }, component: 'Documents/Edit' }),
    useForm: (initial) => ({ data: initial, setData: vi.fn(), errors: {}, processing: false, isDirty: false, patch: vi.fn() }),
    router: { reload: vi.fn(), visit: vi.fn(), on: () => () => {} },
}));
vi.mock('@/Layouts/AuthenticatedLayout', () => ({ default: ({ children }) => children }));

import { MemoryRouter } from 'react-router-dom';
import ResourceFormFields from '../../../resources/js/Components/ResourceFormFields';
import { expenseFields } from '../../../resources/js/Config/schemas/expense';
import DocumentEdit from '../../../resources/js/Pages/Documents/Edit';

describe('Edit pages', () => {
    it("shows the document's own category and date, so saving keeps them", () => {
        render(<MemoryRouter><DocumentEdit document={{ id: 1, title: 'Plan', category: 'permit', document_date: '2026-02-10T00:00:00.000000Z', project_id: 1 }} projects={[]} folders={[]} /></MemoryRouter>);
        expect(screen.getByLabelText('Category')).toHaveValue('permit');
        expect(screen.getByLabelText('Document Date')).toHaveValue('2026-02-10');
    });

    it("shows an expense's date though the server sends it with a time", () => {
        render(<ResourceFormFields schema={expenseFields()} data={{ title: 'Cement', category: 'Materials', expense_date: '2026-10-20T00:00:00.000000Z' }} setData={vi.fn()} errors={{}} />);
        expect(screen.getByLabelText(/^Date/)).toHaveValue('2026-10-20');
    });
});
