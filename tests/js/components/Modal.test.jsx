import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { vi } from 'vitest';
import Button from '../../../resources/js/Components/Button';
import Modal from '../../../resources/js/Components/Modal';
import PreviewModal from '../../../resources/js/Components/PreviewModal';
import TextInput from '../../../resources/js/Components/TextInput';

describe('Modal on a phone', () => {
    it('sets its panel\'s width on phones too, not only from sm up', () => {
        // Left to its content (sm:w-full alone), iOS Safari drew a short form
        // in a narrow panel and a long select option past the screen's edge.
        render(<Modal show onClose={() => {}} maxWidth="md" title="A form"><p>A short form</p></Modal>);
        const panel = screen.getByText('A short form').closest('.okjt-dialog').parentElement;
        const classes = panel.className.split(/\s+/);
        expect(classes).toContain('w-full');
        expect(classes).toContain('max-w-md');
    });
});

describe('A dialog with a title and a footer (a form)', () => {
    it('keeps the title and the buttons in view, and scrolls only the body', () => {
        const onSubmit = vi.fn((e) => e.preventDefault());
        render(
            <Modal show onClose={() => {}} maxWidth="md" title="Add a to-do" footer={<Button type="submit" form="t-form">Add To-do</Button>}>
                <form id="t-form" onSubmit={onSubmit}><input aria-label="What needs doing?" /></form>
            </Modal>,
        );
        const dialog = screen.getByRole('dialog', { name: 'Add a to-do' });
        const body = screen.getByLabelText('What needs doing?').closest('.overflow-y-auto');
        const button = screen.getByRole('button', { name: 'Add To-do' });
        expect(body).not.toBeNull();
        // The button and the title sit outside the part that scrolls.
        expect(body.contains(button)).toBe(false);
        expect(body.contains(screen.getByRole('heading', { name: 'Add a to-do' }))).toBe(false);
        expect(dialog.contains(button)).toBe(true);
        // And the footer's button still submits the form.
        fireEvent.click(button);
        expect(onSubmit).toHaveBeenCalled();
    });
});

describe('A preview', () => {
    it('has one title, the dialog\'s, over the file and its details', () => {
        render(<PreviewModal isOpen onClose={() => {}} title="Invoice.pdf"><p>The file</p></PreviewModal>);
        expect(screen.getAllByText('Invoice.pdf')).toHaveLength(1);
        expect(screen.getByRole('dialog', { name: 'Invoice.pdf' })).toContainElement(screen.getByText('The file'));
    });
});

describe('A dialog with parts (an expense, a person)', () => {
    it('shows them as the kit\'s tabs, one at a time', () => {
        render(<Modal show onClose={() => {}} maxWidth="3xl" title="Cement" tabs={[{ label: 'Details', icon: 'fa-receipt', content: <p>The details</p> }, { label: 'Receipt', content: <p>The receipt</p> }]} />);
        expect(screen.getByRole('tab', { name: 'Details' })).toHaveAttribute('aria-selected', 'true');
        fireEvent.click(screen.getByRole('tab', { name: 'Receipt' }));
        expect(screen.getByText('The receipt')).toBeInTheDocument();
        expect(screen.queryByText('The details')).toBeNull();
    });
});

describe('Date and time fields', () => {
    it('fill their column on iOS (appearance-none) and keep their height when empty', () => {
        render(<><TextInput type="date" aria-label="Due" /><TextInput aria-label="Title" /></>);
        expect(screen.getByLabelText('Due').className).toMatch(/appearance-none.*min-h-\[2\.875rem\]/);
        expect(screen.getByLabelText('Title').className).not.toMatch(/appearance-none/);
        expect(screen.getByLabelText('Title').className).toMatch(/min-w-0 max-w-full/);
    });
});
