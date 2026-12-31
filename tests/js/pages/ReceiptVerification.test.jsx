import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

vi.mock('@inertiajs/react', () => ({
    Head: () => null,
    Link: ({ href, children, ...rest }) => <a href={href} {...rest}>{children}</a>,
    usePage: () => ({ props: { auth: { user: { role: 'admin' } }, flash: {} }, url: '/receipt-verification', component: 'ReceiptVerification' }),
    router: { visit: vi.fn(), reload: vi.fn(), get: vi.fn() },
}));
vi.mock('@/Layouts/AuthenticatedLayout', () => ({ default: ({ children }) => <div>{children}</div> }));
vi.mock('axios', () => ({ default: { post: vi.fn(), get: vi.fn() } }));

import axios from 'axios';
import ReceiptVerification from '../../../resources/js/Pages/ReceiptVerification';

const drop = (container, ...names) => fireEvent.change(container.querySelector('input[type="file"]'), {
    target: { files: names.map((name) => new File(['x'], name, { type: 'image/jpeg' })) },
});

beforeEach(() => {
    axios.post.mockReset();
    axios.get.mockReset().mockResolvedValue({ data: { matched: false } });
    URL.createObjectURL = vi.fn(() => 'blob:receipt');
});

describe('Receipt Verification', () => {
    it('says what happens before anything is added', () => {
        render(<ReceiptVerification projects={[]} />);
        for (const step of ['Add receipts', 'We read them', 'You check and save']) expect(screen.getByText(step)).toBeInTheDocument();
    });

    it('reads a receipt as soon as it is added, and shows its details to check', async () => {
        axios.post.mockResolvedValue({ data: { results: [{ index: 0, success: true, text: 'raw', expenses: [{ title: 'Cement', amount: 32000, recipient: 'Kamau Hardware', expense_date: '2026-12-20', reference_number: 'TLX1', temp_path: 'temp/a.jpg' }] }] } });
        const { container } = render(<ReceiptVerification projects={[]} />);
        drop(container, 'cement.jpg');
        expect(await screen.findByDisplayValue('Kamau Hardware')).toBeInTheDocument();
        expect(axios.post).toHaveBeenCalledWith('/receipts/analyze-bulk', expect.any(FormData), expect.anything());
        expect(screen.getByAltText('The receipt cement.jpg')).toBeInTheDocument();
    });

    it("says so when a receipt can't be read, instead of waiting for ever", async () => {
        axios.post.mockResolvedValue({ data: { results: [{ index: 0, success: false, message: 'No text found in this file.' }] } });
        const { container } = render(<ReceiptVerification projects={[]} />);
        drop(container, 'blurred.jpg');
        expect(await screen.findByText(/No text found in this file/)).toBeInTheDocument();
        expect(axios.post).toHaveBeenCalledTimes(1);
    });
});
