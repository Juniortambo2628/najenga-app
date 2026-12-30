import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import axios from 'axios';
import CommentsSection from '@/Components/CommentsSection';

vi.mock('axios');
vi.mock('@inertiajs/react', () => ({ usePage: () => ({ props: { auth: { user: { id: 1 } } } }), router: {}, Link: 'a' }));

const reply = { id: 2, user_id: 1, user: { name: 'Wanjiku Kamau' }, body: 'It fits', created_at: '2026-10-20T10:00:00Z' };
const comment = { id: 1, user_id: 2, user: { name: 'Brian Otieno' }, body: 'Please check, @[Wanjiku Kamau](1)', created_at: '2026-10-20T09:00:00Z', replies: [reply] };

describe('CommentsSection', () => {
    beforeEach(() => axios.get.mockImplementation((url) => Promise.resolve({ data: url === '/comments' ? [comment] : [] })));

    it('shows who said what, and counts the replies', async () => {
        render(<CommentsSection type="task" id={7} />);
        expect(await screen.findByText('Brian Otieno')).toBeInTheDocument();
        expect(screen.getByText('@Wanjiku Kamau')).toBeInTheDocument();
        expect(screen.getByText('2 comments')).toBeInTheDocument();
        // The picture never gives up its width, which is what squashed it into an oval.
        expect(screen.getByText('BO')).toHaveClass('shrink-0', 'rounded-full');
    });

    it('keeps the cursor in the comment being edited', async () => {
        render(<CommentsSection type="task" id={7} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Edit' }));
        const field = screen.getByDisplayValue('It fits');
        field.focus();
        fireEvent.change(field, { target: { value: 'It fits well' } });
        expect(screen.getByDisplayValue('It fits well')).toBe(field);
        expect(field).toHaveFocus();
    });
});
