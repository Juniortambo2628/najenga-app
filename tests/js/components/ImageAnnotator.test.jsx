import { describe, it, expect, vi, beforeEach } from 'vitest';
import { cloneElement, createContext, useContext, useState } from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';

vi.mock('axios', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
const anno = vi.hoisted(() => {
    const handlers = {};
    return { handlers, on: (name, fn) => { handlers[name] = fn; }, off: () => {}, setAnnotations: vi.fn(), removeAnnotation: vi.fn(), cancelSelected: () => {}, updateAnnotation: vi.fn() };
});
// As the real one does: its own onLoad takes the place of whatever the image had.
vi.mock('@annotorious/react', () => {
    const Context = createContext(null);
    return {
        Annotorious: function Annotorious({ children }) {
            const state = useState(null);
            return <Context.Provider value={state}>{children}</Context.Provider>;
        },
        ImageAnnotator: function ImageAnnotator({ children }) {
            const [, set] = useContext(Context);
            return cloneElement(children, { onLoad: () => set(anno) });
        },
        useAnnotator: () => useContext(Context)[0],
        useSelection: () => ({ selected: [] }),
    };
});

import axios from 'axios';
import ImageAnnotator, { toAnnotation, toPercent } from '../../../resources/js/Components/ImageAnnotator';

const photo = { id: 4, title: 'Slab', file_path: 'photos/slab one.jpg' };
const picture = { naturalWidth: 800, naturalHeight: 600 };

beforeEach(() => {
    vi.clearAllMocks();
    axios.get.mockResolvedValue({ data: [] });
});

describe('ImageAnnotator', () => {
    it('takes the loading message away once the picture has loaded', async () => {
        render(<ImageAnnotator resource={photo} type="photo" />);
        expect(screen.getByRole('status')).toHaveTextContent('Loading the picture');

        fireEvent.load(screen.getByRole('img', { name: 'Slab' }));

        await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
        expect(screen.getByText(/Drag to add a note/)).toBeInTheDocument();
        expect(axios.get).toHaveBeenCalledWith('/annotations', { params: { annotatable_type: 'photo', annotatable_id: 4 } });
    });

    it("says so when the picture can't be loaded, instead of loading for good", () => {
        render(<ImageAnnotator resource={photo} type="photo" />);
        fireEvent.error(screen.getByRole('img', { name: 'Slab' }));
        expect(screen.getByRole('alert')).toHaveTextContent("couldn't be loaded");
    });

    it('keeps the words written before a new note was saved', async () => {
        render(<ImageAnnotator resource={photo} type="photo" />);
        const img = screen.getByRole('img', { name: 'Slab' });
        Object.defineProperties(img, { naturalWidth: { value: 800 }, naturalHeight: { value: 600 } });
        fireEvent.load(img);
        await waitFor(() => expect(anno.handlers.createAnnotation).toBeTruthy());

        let saved;
        axios.post.mockReturnValue(new Promise((done) => { saved = done; }));
        axios.patch.mockResolvedValue({ data: {} });
        const drawn = { ...toAnnotation({ id: 'x', x: 25, y: 50, width: 25, height: 10 }, picture), id: 'drawn' };
        await act(async () => {
            anno.handlers.createAnnotation(drawn);
            anno.handlers.updateAnnotation({ ...drawn, bodies: [{ purpose: 'commenting', value: 'A crack' }] });
        });
        await act(async () => saved({ data: { id: 31 } }));

        expect(axios.post).toHaveBeenCalledWith('/annotations', { annotatable_type: 'photo', annotatable_id: 4, x: 25, y: 50, width: 25, height: 10, body: '' });
        await waitFor(() => expect(axios.patch).toHaveBeenCalledWith('/annotations/31', { x: 25, y: 50, width: 25, height: 10, body: 'A crack' }));
    });

    it('places a saved note where it was drawn', () => {
        const note = { id: 9, x: '12.50', y: '20.00', width: '30.00', height: '40.00', body: 'Here' };
        expect(toPercent(toAnnotation(note, picture), picture)).toEqual({ x: 12.5, y: 20, width: 30, height: 40 });
    });
});
