import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { FileDrop, FormGrid, FormSections } from '@okjt/dashboard';
import Modal from '@/Components/Modal';
import SuggestedToDos from '@/Components/SuggestedToDos';
import axios from 'axios';
import TextInput from '@/Components/TextInput';
import InputLabel from '@/Components/InputLabel';
import InputError from '@/Components/InputError';
import SelectInput from '@/Components/SelectInput';
import DashboardPage from '@/Components/DashboardPage';
import { EXPENSE_CATEGORIES } from '@/Config/expenses';
import { rootBreadcrumbs } from '@/Config/navigation';
import useAction from '@/Hooks/useAction';
import useActiveProjectId from '@/Hooks/useActiveProjectId';
import UploadedFilePicker from '@/Components/UploadedFilePicker';
import formatDate from '@/Utils/formatDate';

/** A queue entry's file: a new upload, or a photo or document already in the project. */
export const entryName = (entry) => entry.file?.name ?? entry.uploaded?.title ?? 'File';
export const entryIsPdf = (entry) => (entry.file?.type ?? entry.uploaded?.mime_type) === 'application/pdf';

const CATEGORIES = EXPENSE_CATEGORIES;

const emptyForm = {
    title: '',
    amount: '',
    expense_date: '',
    time: '',
    recipient: '',
    payment_method: 'mobile_money',
    reference_number: '',
    purpose: '',
    category: 'Materials',
};

const mapExtractedToForm = (ext = {}, projectId = '') => ({
    title: ext.merchant || ext.recipient || 'Unknown',
    amount: ext.total || '',
    expense_date: ext.date || new Date().toISOString().split('T')[0],
    time: ext.time || '',
    recipient: ext.recipient || '',
    payment_method: ext.payment_method || 'mobile_money',
    reference_number: ext.reference_number || '',
    purpose: '',
    category: 'Materials',
    project_id: projectId,
});

/** One expense the reader found, as the form's fields. */
const mapExpenseToForm = (exp = {}, projectId = '') => ({
    title: exp.title || exp.recipient || 'Unknown',
    amount: exp.amount ?? '',
    expense_date: exp.expense_date || new Date().toISOString().split('T')[0],
    time: exp.time || '',
    recipient: exp.recipient || '',
    payment_method: exp.payment_method || 'mobile_money',
    reference_number: exp.reference_number || '',
    purpose: exp.purpose || '',
    category: exp.category || 'Materials',
    project_id: projectId,
});

const money = (amount, currency = 'KES') => (amount === null || amount === undefined || amount === ''
    ? '—'
    : `${currency} ${Number(amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);


/** What an invoice or quotation is filed as under Documents. */
const documentForm = (doc, projectId) => {
    const what = doc.type === 'quote' ? 'Quotation' : 'Invoice';
    const due = doc.type === 'quote' ? (doc.valid_until && `valid until ${formatDate(doc.valid_until)}`) : (doc.due_date && `due ${formatDate(doc.due_date)}`);
    return {
        title: [what, doc.number, doc.issuer && `— ${doc.issuer}`].filter(Boolean).join(' '),
        description: [doc.total ? money(doc.total, doc.currency) : null, due, doc.bill_to && `for ${doc.bill_to}`].filter(Boolean).join(', '),
        document_date: doc.date || '',
        category: doc.type === 'quote' ? 'quote' : 'invoice',
        project_id: projectId,
    };
};

/**
 * A queue entry once its file is read: one entry per expense in it (they
 * share the file and preview), or one entry for an invoice / quotation to
 * file as a document.
 */
const expandEntry = (entry, result, projectId) => {
    const shared = { rawText: result.text || '', summary: result.summary || '', kind: result.kind, suggestions: result.suggestions || [] };

    if (result.document) {
        return [{
            ...entry,
            ...shared,
            status: 'document',
            document: result.document,
            docForm: documentForm(result.document, projectId),
            result: { temp_path: result.document.temp_path, media: result.document.media || null },
        }];
    }

    const expenses = result.expenses || [];
    if (expenses.length === 0) {
        return [{ ...entry, ...shared, status: 'error', error: result.summary || 'No payment found in this file.' }];
    }

    return expenses.map((exp, i) => ({
        ...entry,
        ...shared,
        id: i === 0 ? entry.id : `${entry.id}-${i + 1}`,
        part: expenses.length > 1 ? { index: i + 1, total: expenses.length } : null,
        status: exp.duplicate_of ? 'duplicate' : 'ready',
        duplicateOf: exp.duplicate_of || null,
        needsCheck: !!exp.needs_check,
        formData: mapExpenseToForm(exp, projectId),
        result: { temp_path: exp.temp_path, media: exp.media || null, extracted: exp },
    }));
};

const ACCEPT = 'image/*,.pdf';

const PAYMENT_METHODS = [['mobile_money', 'Mobile Money'], ['cash', 'Cash'], ['bank_transfer', 'Bank Transfer'], ['card', 'Card'], ['check', 'Cheque'], ['other', 'Other']];

const STEPS = [
    ['Add receipts', 'Photos, screenshots or PDFs, one or many at once.'],
    ['We read them', 'The amount, the date, who was paid and the reference.'],
    ['You check and save', 'Beside the picture, one receipt at a time.'],
];

const CARD_TITLES = {
    pending: 'Reading This Receipt',
    ready: 'Check the Details',
    duplicate: 'Already in This Batch',
    document: 'Not a Receipt',
    error: "Couldn't Be Read",
    saved: 'Saved',
    filed: 'Filed',
};

const STATUS_ICONS = {
    pending: 'fa-hourglass-half',
    ready: 'fa-pen-to-square',
    duplicate: 'fa-clone',
    document: 'fa-file-invoice',
    error: 'fa-triangle-exclamation',
    saved: 'fa-circle-check',
    filed: 'fa-circle-check',
};

/** What a receipt in the list is called: who was paid, once it is read. */
const entryTitle = (entry) => (entry.status !== 'pending' && (entry.formData?.recipient || entry.formData?.title || entry.document?.issuer)) || entryName(entry);

const entryNote = (entry) => {
    const part = entry.part ? `Payment ${entry.part.index} of ${entry.part.total}` : null;
    const amount = entry.formData?.amount ? money(entry.formData.amount) : null;
    const says = {
        pending: 'Reading…',
        ready: amount || 'Check the details',
        duplicate: 'Already in this batch',
        document: entry.document?.type === 'quote' ? 'Quotation' : 'Invoice',
        error: "Couldn't be read",
        saved: ['Saved', amount].filter(Boolean).join(' · '),
        filed: 'Filed under Documents',
    }[entry.status];
    return [part, says].filter(Boolean).join(' · ');
};

const NOTE_TONES = { ok: 'text-green-400', wait: 'text-amber-400', risk: 'text-red-400' };

/** One thing to know about this receipt, before its fields. */
function Note({ tone = 'wait', icon, title, children }) {
    return (
        <div role={tone === 'risk' ? 'alert' : undefined} className="flex items-start gap-3 rounded-xl border border-contrast/15 bg-contrast/5 p-3">
            <i aria-hidden="true" className={`fas ${icon} mt-0.5 ${NOTE_TONES[tone]}`} />
            <div className="min-w-0 text-sm">
                <p className="font-medium text-ink">{title}</p>
                {children && <div className="mt-0.5 text-gray-400">{children}</div>}
            </div>
        </div>
    );
}

/** The receipt itself, to compare the details with. */
function Preview({ entry, reading, onShowText }) {
    return (
        <div className="relative min-h-56 min-w-0 overflow-hidden rounded-2xl border border-contrast/10 bg-black/40 fit:min-h-0">
            {entryIsPdf(entry) ? (
                <iframe src={entry.preview} className="absolute inset-0 h-full w-full" title="Receipt PDF" />
            ) : (
                <img src={entry.preview} alt={`The receipt ${entryName(entry)}`} className="absolute inset-0 h-full w-full object-contain p-3" />
            )}
            <a href={entry.preview} target="_blank" rel="noreferrer" className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full bg-black/80 text-white transition hover:bg-black" aria-label="Open it full size" title="Open it full size">
                <i aria-hidden="true" className="fas fa-expand" />
            </a>
            {onShowText && (
                <button type="button" onClick={onShowText} className="absolute left-3 top-3 min-h-10 rounded-full bg-black/80 px-4 text-xs font-medium text-white transition hover:bg-black">Show the Text</button>
            )}
            {reading && (
                <span className="absolute inset-x-3 bottom-3 rounded-full bg-black/80 px-4 py-2 text-center text-xs font-medium text-white">
                    <i aria-hidden="true" className="fas fa-spinner fa-spin mr-2" />Reading…
                </span>
            )}
        </div>
    );
}

/** An invoice or a quotation: what it says, and where to file it. */
function DocumentDetails({ entry, projects, errors, onChange, children }) {
    const doc = entry.document;
    const quote = doc.type === 'quote';
    return (
        <>
            <Note icon={quote ? 'fa-file-signature' : 'fa-file-invoice-dollar'} title={`This is ${quote ? 'a quotation' : 'an invoice'}, not a receipt`}>
                {quote
                    ? 'A quotation is a price, not a payment: it goes under Documents.'
                    : 'An invoice asks for payment: it goes under Documents. The payment that settles it is the expense.'}
            </Note>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-3 text-sm sm:grid-cols-3">
                {[
                    ['From', doc.issuer],
                    ['Number', doc.number],
                    ['Total', doc.total ? money(doc.total, doc.currency) : null],
                    ['Paid', doc.paid !== null && doc.paid !== undefined ? money(doc.paid, doc.currency) : null],
                    ['Date', formatDate(doc.date)],
                    [quote ? 'Valid until' : 'Due', formatDate(quote ? doc.valid_until : doc.due_date)],
                ].filter(([, value]) => value).map(([label, value]) => (
                    <div key={label} className="min-w-0">
                        <dt className="text-xs text-gray-400">{label}</dt>
                        <dd className="break-words text-ink">{value}</dd>
                    </div>
                ))}
            </dl>
            {doc.items?.length > 0 && (
                <ul className="space-y-1 text-xs text-gray-400">
                    {doc.items.map((item, i) => (
                        <li key={i} className="flex justify-between gap-2">
                            <span className="truncate">{item.quantity ? `${item.quantity} × ` : ''}{item.description}</span>
                            <span className="text-gray-300">{money(item.total, doc.currency)}</span>
                        </li>
                    ))}
                </ul>
            )}
            {entry.uploaded ? (
                // Already in the project: nothing to file, and no copy made.
                <p className="text-xs text-gray-400">This file is already in the project&apos;s {entry.uploaded.kind === 'photo' ? 'photos' : 'documents'}, so there&apos;s nothing to file. If it&apos;s paid, record it as an expense.</p>
            ) : (
                <FormGrid columns={2}>
                    <div>
                        <InputLabel htmlFor="receiptverification-doc-title" value="Document title" />
                        <TextInput
                            id="receiptverification-doc-title"
                            aria-invalid={!!errors.doc_title}
                            aria-describedby={errors.doc_title ? 'receiptverification-doc-title-error' : undefined}
                            value={entry.docForm.title}
                            onChange={(e) => onChange('title', e.target.value)}
                            className="mt-1 block w-full"
                        />
                        <InputError id="receiptverification-doc-title-error" message={errors.doc_title} className="mt-1" />
                    </div>
                    <div>
                        <InputLabel htmlFor="receiptverification-doc-project" value="Project" />
                        <SelectInput
                            id="receiptverification-doc-project"
                            aria-invalid={!!errors.doc_project_id}
                            aria-describedby={errors.doc_project_id ? 'receiptverification-doc-project-error' : undefined}
                            value={entry.docForm.project_id || ''}
                            onChange={(e) => onChange('project_id', e.target.value)}
                            className="mt-1 block w-full"
                        >
                            <option value="">Choose a project</option>
                            {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
                        </SelectInput>
                        <InputError id="receiptverification-doc-project-error" message={errors.doc_project_id} className="mt-1" />
                    </div>
                </FormGrid>
            )}
            {errors.doc_save && <Note tone="risk" icon="fa-circle-exclamation" title={errors.doc_save} />}
            {children}
        </>
    );
}

export default function ReceiptVerification({ projects = [] }) {
    const [activeProjectId] = useActiveProjectId();
    const defaultProjectId = projects.some((project) => String(project.id) === String(activeProjectId)) ? activeProjectId : '';
    const [queue, setQueue] = useState([]);
    const [analyzing, setProcessing] = useState(false);
    const [errors, setErrors] = useState({});

    const [formData, setFormData] = useState({ ...emptyForm, project_id: defaultProjectId });
    const [updateMatched, setUpdateMatched] = useState(false);
    const [rawText, setRawText] = useState('');
    const [currentTempPath, setCurrentTempPath] = useState('');
    // A project file used in place, instead of a new upload's temp_path.
    const [currentMedia, setCurrentMedia] = useState(null);
    const [choosingUploaded, setChoosingUploaded] = useState(false);
    // The receipt being checked, by its id: reading a file can put more entries before it.
    const [currentFileId, setCurrentFileId] = useState(null);
    const currentIndex = queue.findIndex((entry) => entry.id === currentFileId);
    const currentFileIdRef = useRef(null);
    currentFileIdRef.current = currentFileId;
    const [showText, setShowText] = useState(false);
    const formRef = useRef(null);
    const addRef = useRef(null);
    // The latest queue, for reading it straight after a change.
    const queueRef = useRef(queue);
    queueRef.current = queue;

    const getAxiosConfig = (extraHeaders = {}) => {
        const token = document.head.querySelector('meta[name="csrf-token"]')?.content;
        return {
            headers: {
                'X-Requested-With': 'XMLHttpRequest',
                'X-CSRF-TOKEN': token,
                ...extraHeaders
            },
            withCredentials: true
        };
    };

    const addFiles = (list) => {
        const selected = Array.from(list || []);
        if (selected.length === 0) return;

        const newEntries = selected.map((f, i) => ({
            id: Date.now() + i,
            file: f,
            preview: URL.createObjectURL(f),
            status: 'pending',
            result: null,
            formData: { ...emptyForm },
            rawText: '',
            tempPath: '',
        }));

        setQueue(prev => [...prev, ...newEntries]);
        if (!currentFileIdRef.current) setCurrentFileId(newEntries[0].id);
        setErrors({});
    };

    /** Photos and documents already in the project, queued like new uploads (read in place, never copied). */
    const addUploaded = (chosen) => {
        // A file already in the queue isn't added again.
        const queued = (f) => queueRef.current.some((e) => e.uploaded && e.uploaded.kind === f.kind && e.uploaded.id === f.id);
        const picked = chosen.filter((f) => !queued(f));
        const skipped = chosen.length - picked.length;
        setErrors(skipped ? { analysis: `${skipped} file${skipped === 1 ? ' is' : 's are'} already in the queue.` } : {});
        const newEntries = picked.map((f, i) => ({
            id: `uploaded-${f.kind}-${f.id}-${Date.now()}-${i}`,
            uploaded: f,
            uploadedProjectId: defaultProjectId,
            preview: f.mime_type === 'application/pdf' ? f.url : (f.url || f.thumb_url),
            status: 'pending',
            result: null,
            formData: { ...emptyForm },
            rawText: '',
            tempPath: '',
        }));
        setQueue(prev => [...prev, ...newEntries]);
        if (!currentFileIdRef.current && newEntries[0]) setCurrentFileId(newEntries[0].id);
        setChoosingUploaded(false);
    };

    const removeFromFileQueue = (id) => {
        const left = queueRef.current.filter(e => e.id !== id);
        queueRef.current = left;
        setQueue(left);
        if (id === currentFileIdRef.current) showNext(left);
    };

    /** Is a payment like this one already an expense? Marks the entry if so. */
    const checkMatch = async (entry) => {
        const form = entry.formData;
        if (!form?.reference_number) return;
        try {
            const matchResponse = await axios.get('/receipts/match', {
                ...getAxiosConfig(),
                params: { reference_number: form.reference_number, date: form.expense_date, time: form.time },
            });
            if (matchResponse.data.matched) {
                setQueue(prev => prev.map(e => e.id === entry.id ? { ...e, matchedExpense: matchResponse.data.expense } : e));
            }
        } catch (err) {
            // Silently fail - matching is optional
        }
    };

    /** Put a read file's entries in place of its pending entry; returns them. */
    const applyResult = (entryId, result) => {
        const current = queueRef.current;
        const entry = current.find(e => e.id === entryId);
        if (!entry) return { next: current, added: [] };
        const added = expandEntry(entry, result, entry.uploadedProjectId || defaultProjectId);
        const next = current.flatMap(e => e.id === entryId ? added : [e]);
        queueRef.current = next;
        setQueue(next);
        return { next, added };
    };

    const markFailed = (entryId, message) => {
        const next = queueRef.current.map(e => e.id === entryId ? { ...e, status: 'error', result: null, error: message } : e);
        queueRef.current = next;
        setQueue(next);
    };

    /** Show this entry (from a queue that may not be rendered yet). */
    const showEntry = (list, entryId) => {
        const entry = list.find(e => e.id === entryId);
        if (!entry) return;
        setCurrentFileId(entry.id);
        setUpdateMatched(!!entry.updateMatched);
        setRawText(entry.rawText || '');
        setCurrentTempPath(entry.result?.temp_path || '');
        setCurrentMedia(entry.result?.media || null);
        if (entry.formData) setFormData(entry.formData);
    };

    /** The next one that needs someone, else none. */
    const showNext = (list) => {
        const next = ['ready', 'duplicate', 'document', 'error', 'pending'].map((status) => list.find((e) => e.status === status)).find(Boolean);
        setCurrentFileId(null);
        if (next) showEntry(list, next.id);
    };

    const analyzeAll = async () => {
        setProcessing(true);
        setErrors({});

        const pending = queueRef.current.filter((entry) => entry.status === 'pending');

        if (pending.length === 0) {
            setProcessing(false);
            return;
        }

        // New uploads go up as files; project files are read in place, by project.
        const uploads = pending.filter((entry) => !entry.uploaded);
        const projectFiles = pending.filter((entry) => entry.uploaded);
        const byProject = projectFiles.reduce((groups, entry) => ({ ...groups, [entry.uploadedProjectId]: [...(groups[entry.uploadedProjectId] || []), entry] }), {});

        try {
            // Each request stands alone: one failing marks only its own files.
            const resultFor = new Map();
            const read = async (entries, send) => {
                try {
                    const response = await send();
                    (response.data.results || []).forEach((r) => entries[r.index] && resultFor.set(entries[r.index].id, r));
                } catch (error) {
                    const message = error.response?.data?.message || 'Failed to analyze receipts.';
                    entries.forEach((entry) => resultFor.set(entry.id, { success: false, message }));
                }
            };
            if (uploads.length) {
                const data = new FormData();
                uploads.forEach((entry) => data.append('receipts[]', entry.file));
                if (defaultProjectId) data.append('project_id', defaultProjectId);
                await read(uploads, () => axios.post('/receipts/analyze-bulk', data, getAxiosConfig({
                    'Content-Type': 'multipart/form-data',
                })));
            }
            for (const [projectId, entries] of Object.entries(byProject)) {
                await read(entries, () => axios.post('/receipts/analyze-uploaded-bulk', {
                    project_id: projectId,
                    files: entries.map((entry) => ({ kind: entry.uploaded.kind, id: entry.uploaded.id })),
                }, getAxiosConfig()));
            }

            const toMatch = [];
            let firstShown = null;
            let latest = queueRef.current;

            pending.forEach((entry) => {
                const result = resultFor.get(entry.id);

                if (!result || !result.success) {
                    markFailed(entry.id, result?.message);
                    latest = queueRef.current;
                    return;
                }

                const { next, added } = applyResult(entry.id, result);
                latest = next;
                if (firstShown === null && added[0]) firstShown = added[0].id;
                toMatch.push(...added.filter(item => item.status === 'ready'));
            });

            // Someone checking another receipt stays on it; someone waiting gets theirs.
            const openId = currentFileIdRef.current;
            const waiting = !openId || pending.some((entry) => entry.id === openId);
            const opened = latest.find((entry) => entry.id === openId && entry.status !== 'error');
            if (waiting && (opened || firstShown !== null)) showEntry(latest, opened ? openId : firstShown);

            for (const item of toMatch) await checkMatch(item);

        } catch (error) {
            const msg = error.response?.data?.message || 'Failed to analyze receipts.';
            pending.forEach((entry) => markFailed(entry.id, msg));
            setErrors({ analysis: msg });
        } finally {
            setProcessing(false);
        }
    };

    // A receipt is read as soon as it is added, or tried again; there is no button to find.
    const waitingToBeRead = queue.some((entry) => entry.status === 'pending');
    useEffect(() => {
        if (waitingToBeRead && !analyzing) analyzeAll();
    }, [waitingToBeRead, analyzing]); // eslint-disable-line react-hooks/exhaustive-deps

    const retry = (id) => {
        const next = queueRef.current.map((e) => (e.id === id ? { ...e, status: 'pending', error: undefined } : e));
        queueRef.current = next;
        setQueue(next);
    };

    /** An invoice or quotation: under Documents, not an expense. */
    const fileDocument = useAction((entry) => axios.post('/receipts/file-document', {
        ...entry.docForm,
        project_id: entry.docForm.project_id || null,
        temp_path: entry.result.temp_path,
        original_name: entry.file?.name,
    }, getAxiosConfig()), {
        error: false,
        key: () => 'file-document',
        onSuccess: (response, entry) => {
            setQueue(prev => prev.map(e => e.id === entry.id ? { ...e, status: 'filed' } : e));
        },
        onError: (error) => setErrors(error.response?.data?.errors
            ? Object.fromEntries(Object.entries(error.response.data.errors).map(([k, v]) => [`doc_${k}`, Array.isArray(v) ? v[0] : v]))
            : { doc_save: error.response?.data?.message || 'Could not file the document.' }),
    });

    const updateDocField = (field, value) => {
        setQueue(prev => prev.map((e, i) => i === currentIndex ? { ...e, docForm: { ...e.docForm, [field]: value } } : e));
    };

    /** Someone knows better: this invoice was paid, so record it as an expense. */
    const recordDocumentAsExpense = (entry) => {
        const doc = entry.document;
        const form = mapExpenseToForm({
            title: doc.issuer || (doc.type === 'quote' ? 'Quotation' : 'Invoice'),
            amount: doc.total,
            expense_date: doc.date,
            recipient: doc.issuer,
            payment_method: 'other',
            reference_number: doc.number,
            purpose: (doc.items || []).map(item => item.description).join(', '),
            category: 'Materials',
        }, entry.docForm?.project_id || defaultProjectId);
        setQueue(prev => prev.map((e, i) => i === currentIndex ? { ...e, status: 'ready', formData: form } : e));
        setFormData(form);
        setCurrentTempPath(entry.result.temp_path);
        setCurrentMedia(entry.result.media || null);
    };

    /** A suggested to-do or meeting found in the file: add it, or let it go. */
    const settleSuggestion = useAction((suggestion, how) => axios.post(
        how === 'add' ? route('task-suggestions.accept', suggestion.id) : route('task-suggestions.dismiss', suggestion.id),
        how === 'add' ? { project_id: suggestion.project_id || formData.project_id || current?.docForm?.project_id || null } : {},
        getAxiosConfig({ Accept: 'application/json' }),
    ), {
        key: (suggestion) => suggestion.id,
        error: (err) => err.response?.data?.errors?.project_id?.[0] || err.response?.data?.message || "Couldn't do that",
        onSuccess: (response, suggestion, how) => setQueue((prev) => prev.map((e) => ({
            ...e,
            suggestions: (e.suggestions || []).map((s) => (s.id === suggestion.id ? { ...s, settled: how } : s)),
        }))),
    });

    /** A payment already in this batch: save it anyway. */
    const keepDuplicate = (entry) => {
        setQueue(prev => prev.map((e, i) => i === currentIndex ? { ...e, status: 'ready', duplicateOf: null } : e));
        setFormData(entry.formData);
    };

    // Saving shows its errors inline (beside the form), not as toasts.
    const save = useAction((data) => axios.post('/receipts/store', data, getAxiosConfig()), {
        error: false,
        key: () => 'save',
        onSuccess: () => {
            setQueue(prev => prev.map(entry =>
                entry.id === currentFileId ? { ...entry, status: 'saved' } : entry
            ));

            setFormData({ ...emptyForm, project_id: defaultProjectId });
            setUpdateMatched(false);
            setRawText('');
            setCurrentTempPath('');
            setCurrentMedia(null);
            showNext(queueRef.current.map((entry) => (entry.id === currentFileId ? { ...entry, status: 'saved' } : entry)));
        },
        onError: (error) => setErrors(error.response?.data?.errors || { save: 'Failed to save expense.' }),
    });

    const handleSave = (e) => {
        e.preventDefault();
        if (processing) return;
        setErrors({});
        save.run({ ...formData, project_id: formData.project_id || null, update_matched: updateMatched, ...(currentMedia ? { media: currentMedia } : { temp_path: currentTempPath }) });
    };

    const saveAll = useAction((expenses) => axios.post('/receipts/store-bulk', { expenses }, getAxiosConfig()), {
        error: false,
        key: () => 'save-all',
        onSuccess: (response, expenses, readyEntries) => {
            const savedIds = new Set((response.data.saved || []).map(s => s.index));
            setQueue(prev => prev.map((entry) => {
                if (entry.status === 'ready') {
                    const readyIdx = readyEntries.findIndex(r => r.id === entry.id);
                    if (savedIds.has(readyIdx)) {
                        return { ...entry, status: 'saved' };
                    }
                }
                return entry;
            }));

            if (currentFileId && savedIds.has(readyEntries.findIndex((r) => r.id === currentFileId))) setCurrentFileId(null);
            if (response.data.errors?.length > 0) {
                setErrors({ save: `${response.data.count} saved, ${response.data.errors.length} failed.` });
            }
        },
        onError: () => setErrors({ save: 'Bulk save failed.' }),
    });

    const handleSaveAll = () => {
        setErrors({});

        const readyEntries = queue.filter(e => e.status === 'ready');
        if (readyEntries.length === 0) {
            setErrors({ save: 'No receipts to save.' });
            return;
        }

        const expenses = readyEntries.map(e => ({
            ...e.formData,
            ...(e.result.media ? { media: e.result.media } : { temp_path: e.result.temp_path }),
            ocr_source: e.result.extracted ? 'local-tesseract' : 'unknown',
            update_matched: !!e.updateMatched,
        }));

        saveAll.run(expenses, readyEntries);
    };

    const updateCurrentField = (field, value) => {
        const updated = { ...formData, [field]: value };
        setFormData(updated);
        setQueue(prev => prev.map((e, i) => i === currentIndex ? { ...e, formData: updated } : e));
    };

    const readyCount = queue.filter(e => e.status === 'ready').length;
    const savedCount = queue.filter(e => e.status === 'saved' || e.status === 'filed').length;

    const processing = save.pending || saveAll.pending || fileDocument.pending;
    const current = currentIndex >= 0 ? queue[currentIndex] : null;
    const status = current?.status;

    const input = (name, label, props = {}) => {
        const id = `receiptverification-${name.replace('_', '-')}`;
        const Input = props.children ? SelectInput : TextInput;
        return (
            <div key={name}>
                <InputLabel htmlFor={id} value={label} />
                <Input
                    id={id}
                    aria-invalid={!!errors[name]}
                    aria-describedby={errors[name] ? `${id}-error` : undefined}
                    value={formData[name] || ''}
                    onChange={(e) => updateCurrentField(name, e.target.value)}
                    className="mt-1 block w-full"
                    {...props}
                />
                <InputError id={`${id}-error`} message={errors[name]} className="mt-1" />
            </div>
        );
    };

    const toDos = current?.suggestions?.length > 0 && (
        <SuggestedToDos
            suggestions={current.suggestions}
            onAdd={(s) => settleSuggestion.run(s, 'add')}
            onDismiss={(s) => settleSuggestion.run(s, 'dismiss')}
            isPending={settleSuggestion.isPending}
        />
    );

    const actions = [
        status === 'ready' && { id: 'save', label: save.pending ? 'Saving…' : 'Save Expense', icon: 'fa-check', variant: 'primary', disabled: processing, onClick: () => formRef.current?.requestSubmit() },
        status === 'duplicate' && { id: 'keep', label: 'Save It as Well', icon: 'fa-clone', variant: 'primary', onClick: () => keepDuplicate(current) },
        status === 'document' && !current.uploaded && { id: 'file', label: fileDocument.pending ? 'Filing…' : 'File Under Documents', icon: 'fa-folder-plus', variant: 'primary', disabled: processing, onClick: () => { setErrors({}); fileDocument.run(current); } },
        status === 'document' && { id: 'paid', label: "It's Paid: Record as Expense", icon: 'fa-receipt', variant: current.uploaded ? 'primary' : undefined, onClick: () => recordDocumentAsExpense(current) },
        status === 'error' && { id: 'retry', label: 'Try Again', icon: 'fa-rotate-right', variant: 'primary', onClick: () => retry(current.id) },
        readyCount > 1 && { id: 'save-all', label: saveAll.pending ? 'Saving…' : `Save All ${readyCount}`, icon: 'fa-check-double', disabled: processing, onClick: handleSaveAll },
        { id: 'add', label: 'Add Receipts', icon: 'fa-plus', onClick: () => addRef.current?.click() },
        current && status !== 'pending' && { id: 'remove', label: 'Remove From List', icon: 'fa-xmark', onClick: () => removeFromFileQueue(current.id) },
    ].filter(Boolean);

    return (
        <AuthenticatedLayout>
            <Head title="Receipt Verification" />

            <DashboardPage
                hero={{
                    title: 'Receipt Verification',
                    subtitle: 'Add a receipt, check what was read, and save it as an expense',
                    breadcrumbs: [
                        ...rootBreadcrumbs(),
                        { label: 'Receipt Verification' },
                    ],
                }}
                card={{ title: current ? CARD_TITLES[status] : 'Your Receipts' }}
                panel={queue.length > 0 ? {
                    title: 'Receipts',
                    icon: 'fa-receipt',
                    subtitle: `${savedCount} of ${queue.length} done`,
                    items: queue.map((entry) => ({ id: entry.id, label: entryTitle(entry), description: entryNote(entry), icon: STATUS_ICONS[entry.status] })),
                    activeId: currentFileId,
                    onChange: (id) => { setErrors({}); showEntry(queue, id); },
                } : false}
                toolbar={queue.length > 0 ? { actions } : null}
            >
                <input ref={addRef} type="file" accept={ACCEPT} multiple hidden aria-label="Add receipts" onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
                {defaultProjectId && (
                    <UploadedFilePicker
                        show={choosingUploaded}
                        projectId={defaultProjectId}
                        title="Use files already uploaded as receipts"
                        multiple
                        onPick={addUploaded}
                        onClose={() => setChoosingUploaded(false)}
                    />
                )}
                <Modal isOpen={showText} onClose={() => setShowText(false)} title="The Text on This Receipt" maxWidth="xl">
                    <pre className="max-h-[60dvh] overflow-auto whitespace-pre-wrap text-sm text-ink">{rawText}</pre>
                </Modal>

                {!current ? (
                    <div className="flex min-w-0 flex-col gap-5 fit:h-full">
                        <FileDrop
                            onFiles={addFiles}
                            accept={ACCEPT}
                            multiple
                            icon="fa-receipt"
                            title={queue.length ? 'All done. Add more receipts here' : 'Drop receipts here, or choose them'}
                            hint="JPG, PNG or PDF, up to 100 MB each. You can also paste a screenshot."
                            className="min-h-64 flex-1"
                        >
                            {defaultProjectId ? (
                                <button type="button" onClick={() => setChoosingUploaded(true)} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-contrast/20 bg-surface px-4 text-sm font-medium text-ink transition hover:bg-contrast/5">
                                    <i aria-hidden="true" className="fas fa-folder-open" />Use Files Already Uploaded
                                </button>
                            ) : (
                                <p className="text-xs text-soft">To use files already uploaded, pick the project in the switcher above.</p>
                            )}
                        </FileDrop>
                        {errors.save && <Note tone="risk" icon="fa-circle-exclamation" title={errors.save} />}
                        {errors.analysis && <Note icon="fa-circle-info" title={errors.analysis} />}
                        <ol className="grid shrink-0 grid-cols-1 gap-3 sm:grid-cols-3" aria-label="How it works">
                            {STEPS.map(([title, text], i) => (
                                <li key={title} className="flex items-start gap-3">
                                    <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-contrast/15 text-sm font-semibold text-ink">{i + 1}</span>
                                    <div className="min-w-0">
                                        <p className="text-sm font-semibold text-ink">{title}</p>
                                        <p className="text-xs text-gray-400">{text}</p>
                                    </div>
                                </li>
                            ))}
                        </ol>
                    </div>
                ) : (
                    <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] fit:h-full">
                        <Preview entry={current} reading={status === 'pending'} onShowText={rawText ? () => setShowText(true) : undefined} />
                        <div className="min-w-0 space-y-4">
                            {status !== 'ready' && errors.analysis && <Note icon="fa-circle-info" title={errors.analysis} />}
                            {status === 'pending' && (
                                <div role="status" className="space-y-4">
                                    <p className="text-sm text-gray-400">Reading the amount, the date and who was paid. You can add more while you wait.</p>
                                    {[0, 1, 2, 3].map((n) => <div key={n} aria-hidden="true" className="h-11 animate-pulse rounded-xl bg-contrast/5 motion-reduce:animate-none" />)}
                                </div>
                            )}
                            {status === 'error' && (
                                <Note tone="risk" icon="fa-triangle-exclamation" title="This file couldn't be read">
                                    {current.error || 'Try again, or add a clearer photo of it.'}
                                </Note>
                            )}
                            {status === 'saved' && <Note tone="ok" icon="fa-circle-check" title="Saved as an expense">Pick another receipt, or add more.</Note>}
                            {status === 'filed' && <Note tone="ok" icon="fa-circle-check" title="Filed under Documents">Pick another receipt, or add more.</Note>}
                            {status === 'duplicate' && (
                                <Note icon="fa-clone" title="Already in this batch">
                                    {current.formData?.reference_number} ({money(current.formData?.amount)}) is also in {current.duplicateOf}, so it won&apos;t be saved twice.
                                </Note>
                            )}
                            {status === 'document' && (
                                <DocumentDetails entry={current} projects={projects} errors={errors} onChange={updateDocField}>{toDos}</DocumentDetails>
                            )}
                            {status === 'ready' && (
                                <form ref={formRef} onSubmit={handleSave} className="space-y-4">
                                    {current.needsCheck && (
                                        <Note icon="fa-eye" title="Check these details">The reference or the date was hard to read: compare them with the picture before saving.</Note>
                                    )}
                                    {current.matchedExpense && (
                                        <Note tone="ok" icon="fa-link" title="This matches an expense you have">
                                            {current.matchedExpense.title}, KES {Number(current.matchedExpense.amount).toLocaleString()} ({current.matchedExpense.expense_date})
                                            <label className="mt-2 flex items-start gap-2 text-sm text-ink">
                                                <input type="checkbox" checked={updateMatched} onChange={(e) => {
                                                    const checked = e.target.checked;
                                                    setUpdateMatched(checked);
                                                    setQueue((prev) => prev.map((entry, index) => index === currentIndex ? { ...entry, updateMatched: checked } : entry));
                                                }} className="mt-0.5" />
                                                <span>Update the matched expense with these receipt details</span>
                                            </label>
                                        </Note>
                                    )}
                                    {errors.save && <Note tone="risk" icon="fa-circle-exclamation" title={errors.save} />}
                                    <FormSections
                                        key={current.id}
                                        label="Parts of the receipt"
                                        errors={errors}
                                        sections={[
                                            { id: 'payment', label: 'Payment', fields: ['amount', 'recipient', 'expense_date', 'time', 'payment_method', 'reference_number'], content: (
                                                <FormGrid columns={2}>
                                                    {input('amount', 'Amount', { type: 'number', step: '0.01', placeholder: '0.00' })}
                                                    {input('recipient', 'Recipient', { placeholder: 'Who was paid' })}
                                                    {input('expense_date', 'Date', { type: 'date' })}
                                                    {input('time', 'Time', { placeholder: '03:41 PM' })}
                                                    {input('payment_method', 'Payment Method', { children: PAYMENT_METHODS.map(([value, label]) => <option key={value} value={value}>{label}</option>) })}
                                                    {input('reference_number', 'Reference', { placeholder: 'UDEFG4H56J' })}
                                                </FormGrid>
                                            ) },
                                            { id: 'expense', label: 'Expense', fields: ['title', 'category', 'project_id', 'purpose'], content: (
                                                <FormGrid columns={2}>
                                                    {input('title', 'Purpose / Merchant', { placeholder: 'What the expense is called' })}
                                                    {input('category', 'Category', { children: CATEGORIES.map((cat) => <option key={cat} value={cat}>{cat}</option>) })}
                                                    {input('project_id', 'Project', { children: [<option key="" value="">No project</option>, ...projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)] })}
                                                    {input('purpose', 'Purpose of Payment', { placeholder: 'Materials, wages, transport…' })}
                                                </FormGrid>
                                            ) },
                                            { id: 'todos', label: 'To-dos', hidden: !toDos, content: toDos },
                                        ]}
                                    />
                                    {/* Enter in a field saves, as the button on the bar does. */}
                                    <button type="submit" hidden disabled={processing} />
                                </form>
                            )}
                        </div>
                    </div>
                )}
            </DashboardPage>
        </AuthenticatedLayout>
    );
}
