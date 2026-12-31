import { useEffect, useRef, useState } from 'react';
import { Annotorious, ImageAnnotator as AnnotoriousImageAnnotator, useAnnotator, useSelection } from '@annotorious/react';
import '@annotorious/react/annotorious-react.css';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import useAction from '@/Hooks/useAction';

const IMAGE_STYLE = { fill: '#DC143C', fillOpacity: 0.12, stroke: '#FF5C77', strokeWidth: 2 };
const clamp = (n) => Math.min(100, Math.max(0, n));

/** A drawn box as the server keeps it: percentages of the picture. */
export function toPercent(annotation, img) {
    const { minX, minY, maxX, maxY } = annotation.target.selector.geometry.bounds;
    const x = clamp((minX / img.naturalWidth) * 100);
    const y = clamp((minY / img.naturalHeight) * 100);
    return {
        x,
        y,
        width: clamp((maxX / img.naturalWidth) * 100) - x,
        height: clamp((maxY / img.naturalHeight) * 100) - y,
    };
}

/** A saved note as Annotorious draws it: a box in the picture's own pixels. */
export function toAnnotation(note, img) {
    const id = `note-${note.id}`;
    const x = (note.x / 100) * img.naturalWidth;
    const y = (note.y / 100) * img.naturalHeight;
    const w = (note.width / 100) * img.naturalWidth;
    const h = (note.height / 100) * img.naturalHeight;
    return {
        id,
        bodies: note.body ? [{ id: `${id}-text`, annotation: id, purpose: 'commenting', value: note.body }] : [],
        target: {
            annotation: id,
            selector: { type: 'RECTANGLE', geometry: { x, y, w, h, bounds: { minX: x, minY: y, maxX: x + w, maxY: y + h } } },
        },
    };
}

const textOf = (annotation) => annotation?.bodies?.find((body) => body.purpose === 'commenting')?.value ?? '';

/** The picked note's words, over the picture: write them, or delete the note. */
function NoteEditor() {
    const anno = useAnnotator();
    const { selected } = useSelection();
    const note = selected[0]?.annotation;
    const [text, setText] = useState('');

    useEffect(() => setText(textOf(note)), [note?.id]); // eslint-disable-line react-hooks/exhaustive-deps

    if (!note) return null;
    const close = () => anno.cancelSelected();
    const save = (e) => {
        e.preventDefault();
        anno.updateAnnotation({
            ...note,
            bodies: text.trim() ? [{ id: `${note.id}-text`, annotation: note.id, purpose: 'commenting', value: text.trim() }] : [],
        });
        close();
    };

    return (
        <form onSubmit={save} aria-label="Note" className="absolute inset-x-4 bottom-4 z-50 rounded-2xl bg-white p-4 text-gray-900 sm:inset-x-auto sm:bottom-auto sm:right-4 sm:top-4 sm:w-72">
            <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold">Note</h3>
                <button type="button" onClick={close} aria-label="Close" className="flex h-8 w-8 items-center justify-center rounded-full text-gray-600 hover:bg-black/5">
                    <i aria-hidden="true" className="fas fa-times" />
                </button>
            </div>
            <textarea
                className="mb-3 w-full resize-none rounded-xl border border-black/15 bg-gray-50 p-3 text-sm text-gray-900 placeholder:text-gray-500 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#8B0000]"
                rows={3}
                maxLength={5000}
                placeholder="What should people look at here?"
                aria-label="Note text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                autoFocus
            />
            <div className="flex items-center justify-between">
                <button type="button" onClick={() => anno.removeAnnotation(note.id)} className="rounded-full px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50">Delete</button>
                <button type="submit" className="okjt-btn okjt-btn-fill px-5 py-2 text-sm">Save</button>
            </div>
        </form>
    );
}

/** Keeps the notes on the picture and on the server the same. */
function NotesSync({ resource, type, imgRef }) {
    const anno = useAnnotator();
    // A drawn note keeps the id it was drawn with; this finds the server's.
    const serverIds = useRef(new Map());
    // A note still being saved, for the words written before its id is back.
    const saving = useRef(new Map());

    const create = useAction((payload) => axios.post('/annotations', payload), { error: 'Failed to save the note', key: () => 'create' });
    const update = useAction((id, data) => axios.patch(`/annotations/${id}`, data), { error: 'Failed to update the note' });
    const remove = useAction((id) => axios.delete(`/annotations/${id}`), { success: 'Note deleted', error: 'Failed to delete the note' });
    const actions = useRef({});
    actions.current = { create, update, remove };

    useEffect(() => {
        if (!anno) return undefined;
        let left = false;
        const ids = serverIds.current;
        const target = type === 'project_document' ? 'document' : type;

        const load = async () => {
            try {
                const { data } = await axios.get('/annotations', { params: { annotatable_type: target, annotatable_id: resource.id } });
                if (left) return;
                const notes = data.filter((note) => note.width > 0 && note.height > 0);
                notes.forEach((note) => ids.set(`note-${note.id}`, note.id));
                anno.setAnnotations(notes.map((note) => toAnnotation(note, imgRef.current)), true);
            } catch {
                if (!left) toast.error("Couldn't load the notes on this picture");
            }
        };

        const serverId = async (annotation) => ids.get(annotation.id) ?? saving.current.get(annotation.id);

        const onCreate = (annotation) => {
            const request = actions.current.create.run({
                annotatable_type: target,
                annotatable_id: resource.id,
                ...toPercent(annotation, imgRef.current),
                body: textOf(annotation),
            }).then((res) => {
                if (!res) {
                    anno.removeAnnotation(annotation.id);
                    return null;
                }
                ids.set(annotation.id, res.data.id);
                return res.data.id;
            });
            saving.current.set(annotation.id, request);
        };
        const onUpdate = async (annotation) => {
            const id = await serverId(annotation);
            if (id) actions.current.update.run(id, { ...toPercent(annotation, imgRef.current), body: textOf(annotation) });
        };
        const onDelete = async (annotation) => {
            const id = await serverId(annotation);
            if (id) actions.current.remove.run(id);
        };

        load();
        anno.on('createAnnotation', onCreate);
        anno.on('updateAnnotation', onUpdate);
        anno.on('deleteAnnotation', onDelete);
        return () => {
            left = true;
            anno.off('createAnnotation', onCreate);
            anno.off('updateAnnotation', onUpdate);
            anno.off('deleteAnnotation', onDelete);
        };
    }, [anno, resource.id, type, imgRef]);

    return null;
}

/** Over the picture until notes can be drawn, which is once it has loaded. */
function LoadingCover({ failed }) {
    const ready = !!useAnnotator();
    const { selected } = useSelection();
    if (ready) {
        return selected.length ? null : (
            <p className="pointer-events-none absolute bottom-4 left-1/2 z-40 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 select-none rounded-full bg-black/80 px-4 py-2 text-center text-xs font-medium text-white">
                Drag to add a note, or click one to edit it
            </p>
        );
    }
    return (
        <div role={failed ? 'alert' : 'status'} className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-black/60 p-6 text-center text-white">
            <i aria-hidden="true" className={`fas text-3xl ${failed ? 'fa-image' : 'fa-spinner fa-spin'}`} />
            <span className="text-sm font-medium">{failed ? "This picture couldn't be loaded. Close it and try again." : 'Loading the picture…'}</span>
        </div>
    );
}

/**
 * A picture people can leave notes on: drag to draw a box, write what to look
 * at, and everyone on the project sees it.
 *
 * Annotorious puts its own `onLoad` on the image, in place of ours, so
 * "ready" is its annotator existing, never a load event of our own (that
 * event never came, and the loading cover stayed for good).
 */
export default function ImageAnnotator({ resource, type }) {
    const imageUrl = `/storage/${resource.file_path.split('/').map((part) => encodeURIComponent(part)).join('/')}`;
    const imgRef = useRef(null);
    const [failed, setFailed] = useState(false);

    return (
        <div className="relative h-full w-full overflow-hidden bg-black">
            <Annotorious key={imageUrl}>
                <AnnotoriousImageAnnotator drawingEnabled containerClassName="relative h-full w-full" style={IMAGE_STYLE}>
                    <img
                        ref={imgRef}
                        src={imageUrl}
                        alt={resource.title || 'Picture'}
                        className="h-full w-full object-contain"
                        onError={() => setFailed(true)}
                    />
                </AnnotoriousImageAnnotator>
                <NotesSync resource={resource} type={type} imgRef={imgRef} />
                <LoadingCover failed={failed} />
                <NoteEditor />
            </Annotorious>
        </div>
    );
}
