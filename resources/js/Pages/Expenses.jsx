import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, useForm, router } from '@inertiajs/react';
import { useState, useMemo, lazy, Suspense, useCallback } from 'react';
import { rootBreadcrumbs } from '@/Config/navigation';
const ExpenseSheet = lazy(() => import('@/Components/ExpenseSheet'));
import ExpenseForm from '@/Components/ExpenseForm';
import ExpenseDetailModal from '@/Components/ExpenseDetailModal';
import EmptyState from '@/Components/EmptyState';
import Button from '@/Components/Button';
import DashboardPage from '@/Components/DashboardPage';
import Modal from '@/Components/Modal';
import useMultiSelect from '@/Hooks/useMultiSelect';
import useActiveProject from '@/Hooks/useActiveProject';
import useFilteredItems from '@/Hooks/useFilteredItems';
import useHashHighlight from '@/Hooks/useHashHighlight';
import useAction, { visit } from '@/Hooks/useAction';
import { exportToCSV } from '@/Utils/exportToCSV';
import { formatCurrency } from '@/Config/currencies';
import { PAYMENT_LABELS } from '@/Config/expenses';
import titleCase from '@/Utils/titleCase';
import axios from 'axios';
import useActiveProjectId from '@/Hooks/useActiveProjectId';
import useVisibleActions, { editableProjects } from '@/Hooks/useVisibleActions';

const CATEGORY_ICONS = {
    materials: 'fa-cubes',
    labor: 'fa-hard-hat',
    labour: 'fa-hard-hat',
    equipment: 'fa-tools',
    transport: 'fa-truck',
    utilities: 'fa-bolt',
    permits: 'fa-stamp',
    professional: 'fa-user-tie',
    general: 'fa-receipt',
};

const capitalise = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/** The Spending panel's views: everything, by receipt, by category; each with its count. */
export function expenseViews(expenses) {
    const counted = (item) => ({ ...item, count: expenses.filter(item.match).length });
    const categories = [...new Set(expenses.map((e) => e.category).filter(Boolean))].sort();
    return [
        counted({ id: 'all', label: 'All expenses', icon: 'fa-layer-group', match: () => true }),
        counted({ id: 'no-receipt', group: 'Receipts', label: 'Missing a receipt', icon: 'fa-file-circle-exclamation', match: (e) => !e.receipt_url }),
        counted({ id: 'has-receipt', group: 'Receipts', label: 'Receipt attached', icon: 'fa-file-circle-check', match: (e) => !!e.receipt_url }),
        ...categories.map((category) =>
            counted({ id: `category:${category}`, group: 'Category', label: capitalise(category), icon: CATEGORY_ICONS[category.toLowerCase()] || 'fa-tag', match: (e) => e.category === category }),
        ),
    ];
}

/** "KES 120,000 across 6 expenses"; just the count when currencies are mixed. */
export function spendingSummary(expenses, total) {
    const count = `${expenses.length} expense${expenses.length === 1 ? '' : 's'}`;
    const currencies = new Set(expenses.map((e) => e.currency || 'KES'));
    return currencies.size === 1 ? `${formatCurrency(total, [...currencies][0])} across ${count}` : count;
}

export default function Expenses({ expenses = [], projects = [] }) {
    const [previewExpense, setPreviewExpense] = useState(null);
    
    // View Mode & Project Context
    const [viewMode, setViewMode] = useState('list');
    const [activeProjectId] = useActiveProjectId();

    const [searchQuery, setSearchQuery] = useState('');
    const [view, setView] = useState('all');
    const [sortBy, setSortBy] = useState('date_desc');
    
    // Selection State
    const { selected: selectedItems, toggle: toggleSelection, selectAll, deselectAll, clear: clearSelection, isSelected, count: selectedCount } = useMultiSelect();
    
    // Dialogs
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [selectedExpense, setSelectedExpense] = useState(null);
    const [detailExpense, setDetailExpense] = useState(null);
    const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
    const [assignProjectId, setAssignProjectId] = useState('');

    const editForm = useForm({
        title: '',
        amount: '',
        category: '',
        project_id: '',
        expense_date: '',
        description: '',
        payment_method: 'cash'
    });

    const activeProject = useActiveProject(projects, activeProjectId);
    // Forms on this page (spreadsheet, edit, assign) only offer projects you can edit.
    const formProjects = useMemo(() => editableProjects(projects), [projects]);

    // The side panel's views (and their counts) cover the picked project.
    const inProject = useFilteredItems(expenses, { projectId: activeProjectId });
    const views = useMemo(() => expenseViews(inProject), [inProject]);
    const currentView = views.find((v) => v.id === view) ?? views[0];

    const categoryFiltered = useMemo(() => expenses.filter(currentView.match), [expenses, currentView]);

    const sortExpenses = useMemo(() => (a, b) => {
        if (sortBy === 'date_desc') return new Date(b.expense_date) - new Date(a.expense_date);
        if (sortBy === 'date_asc') return new Date(a.expense_date) - new Date(b.expense_date);
        if (sortBy === 'amount_high') return b.amount - a.amount;
        if (sortBy === 'amount_low') return a.amount - b.amount;
        return 0;
    }, [sortBy]);

    const filteredExpenses = useFilteredItems(categoryFiltered, {
        projectId: activeProjectId,
        searchQuery,
        sortFn: sortExpenses,
        searchFields: ['title', 'project_name'],
    });
    const highlightedExpense = useHashHighlight('expense-');

    const handleExport = () => {
        exportToCSV(
            [
                { key: 'title', label: 'Title' },
                { key: 'amount', label: 'Amount' },
                { key: 'currency', label: 'Currency' },
                { key: 'category', label: 'Category' },
                { key: 'status', label: 'Status' },
                { key: 'expense_date', label: 'Date' },
                { key: 'project_name', label: 'Project' },
            ],
            filteredExpenses,
            'expenses.csv'
        );
    };

    const totalAmount = useMemo(() => filteredExpenses.reduce((sum, e) => sum + Number(e.amount), 0), [filteredExpenses]);

    // Handlers
    const handleEdit = (expense) => {
        setSelectedExpense(expense);
        editForm.setData({
            title: expense.title,
            amount: expense.amount,
            category: expense.category,
            project_id: projects.find(p => p.name === expense.project_name)?.id || '',
            expense_date: expense.expense_date,
            description: expense.description || '',
            payment_method: expense.payment_method || 'cash'
        });
        setIsEditModalOpen(true);
    };

    const handleView = (expense) => {
        setDetailExpense(expense);
    };

    const handleDetailUpdate = useCallback(() => {
        router.reload({ only: ['expenses'] });
    }, []);

    const deleteExpense = useAction((expense) => visit('delete', `/expenses/${expense.id}`), {
        confirm: (expense) => `Delete "${expense.title}"?`,
        key: (expense) => expense.id,
        onSuccess: () => clearSelection(),
    });
    const handleDelete = deleteExpense.run;

    const { canEdit, visible, canEditRecord } = useVisibleActions();

    // One row picked: the toolbar has that expense's actions.
    const one = selectedCount === 1 ? filteredExpenses.find((e) => isSelected(e.id)) : null;

    const bulkDelete = useAction((ids) => axios.delete('/expenses/batch', { data: { ids } }), {
        confirm: (ids) => `Delete ${ids.length} expense${ids.length !== 1 ? 's' : ''}?`,
        success: (res, ids) => res.data.message || `${ids.length} expense${ids.length !== 1 ? 's' : ''} deleted`,
        error: 'Failed to delete expenses',
        key: () => 'bulk',
        only: ['expenses'],
        onSuccess: () => clearSelection(),
    });
    const handleBulkDelete = () => bulkDelete.run([...selectedItems]);

    const bulkAssign = useAction((ids, projectId) => axios.patch('/expenses/batch/project', { ids, project_id: projectId || null }), {
        success: (res, ids) => res.data.message || `${ids.length} expense${ids.length !== 1 ? 's' : ''} updated`,
        error: 'Failed to assign expenses',
        key: () => 'assign',
        only: ['expenses'],
        onSuccess: () => {
            setIsAssignModalOpen(false);
            setAssignProjectId('');
            clearSelection();
        },
    });
    const handleBulkAssign = () => bulkAssign.run([...selectedItems], assignProjectId);

    return (
        <AuthenticatedLayout>
            <Head title="Expenses" />

            <DashboardPage
                card={{ flush: true }}
                hero={{
                    title: 'Expenses',
                    subtitle: `${filteredExpenses.length} expense${filteredExpenses.length !== 1 ? 's' : ''}${activeProject ? ` in ${activeProject.name}` : ''}`,
                    breadcrumbs: [...rootBreadcrumbs(), { label: 'Expenses' }],
                }}
                panel={{
                    id: 'expenses',
                    title: 'Spending',
                    icon: 'fa-wallet',
                    subtitle: spendingSummary(filteredExpenses, totalAmount),
                    items: views.map(({ match, ...item }) => item),
                    activeId: currentView.id,
                    onChange: (id) => {
                        setView(id);
                        clearSelection();
                    },
                }}
                toolbar={{
                    search: { value: searchQuery, onChange: setSearchQuery, placeholder: 'Search expenses' },
                    filters: [
                        {
                            name: 'sort',
                            title: 'Sort by',
                            value: sortBy,
                            onChange: setSortBy,
                            options: [
                                { value: 'date_desc', label: 'Newest First' },
                                { value: 'date_asc', label: 'Oldest First' },
                                { value: 'amount_high', label: 'Highest Amount' },
                                { value: 'amount_low', label: 'Lowest Amount' },
                            ],
                        },
                    ],
                    view: {
                        current: viewMode,
                        onChange: setViewMode,
                        // The spreadsheet edits in place: not for viewers.
                        modes: visible([
                            { value: 'list', icon: 'fa-list', label: 'List', readOnly: true },
                            { value: 'sheet', icon: 'fa-table', label: 'Spreadsheet' },
                        ]),
                    },
                    actions: visible([
                        { id: 'add', label: 'Add Expense', icon: 'fa-plus', href: route('expenses.create'), variant: 'primary' },
                        { id: 'export', label: 'Export CSV', icon: 'fa-file-export', readOnly: true, onClick: handleExport },
                    ]),
                    selection: {
                        count: selectedCount,
                        total: filteredExpenses.length,
                        onSelectAll: () => selectAll(filteredExpenses.map(e => e.id)),
                        onDeselectAll: deselectAll,
                        label: one && titleCase(one.title),
                        actions: one ? visible([
                            { id: 'view', label: 'Details', icon: 'fa-circle-info', readOnly: true, onClick: () => handleView(one) },
                            { id: 'edit', label: 'Edit', icon: 'fa-pen', onClick: () => handleEdit(one) },
                            { id: 'assign', label: 'Assign to Project', icon: 'fa-folder-open', onClick: () => setIsAssignModalOpen(true) },
                            { id: 'delete', label: 'Delete', icon: 'fa-trash', variant: 'danger', onClick: () => handleDelete(one) },
                        ], canEditRecord(one)) : visible([
                            { id: 'assign', label: 'Assign to Project', icon: 'fa-folder-open', onClick: () => setIsAssignModalOpen(true) },
                            { id: 'delete', label: 'Delete Selected', icon: 'fa-trash', variant: 'danger', onClick: handleBulkDelete },
                        ]),
                    },
                }}
            >
                {filteredExpenses.length === 0 && viewMode !== 'sheet' && (
                    <EmptyState 
                        icon="fa-receipt" 
                        title="No expenses found" 
                        message="Start tracking your project expenses"
                        action={canEdit ? { label: 'Add Expense', onClick: () => router.get(route('expenses.create')) } : undefined}
                        noun="expense"
                        search={searchQuery}
                        filtered={view !== 'all'}
                        onClear={() => { setSearchQuery(''); setView('all'); }}
                    />
                )}

                {/* Expenses List / Sheet */}
                {viewMode === 'sheet' && canEdit ? (
                    <Suspense fallback={
                        <div className="flex items-center justify-center py-20">
                            <div className="text-gray-400 text-sm">Loading spreadsheet...</div>
                        </div>
                    }>
                        <ExpenseSheet
                            expenses={filteredExpenses}
                            projects={formProjects}
                            defaultProjectId={activeProjectId}
                        />
                    </Suspense>
                ) : filteredExpenses.length > 0 ? (
                        <table className="min-w-full text-left text-gray-400">
                            <thead className="bg-[var(--okjt-glass-solid)] text-gray-300 text-xs font-semibold sticky top-0 z-10">
                                <tr>
                                    <th className="px-4 py-2.5 w-10">
                                        <input
                                            type="checkbox"
                                            checked={selectedCount === filteredExpenses.length && filteredExpenses.length > 0}
                                            aria-label="Select all expenses"
                                            onChange={() => selectedCount === filteredExpenses.length ? deselectAll() : selectAll(filteredExpenses.map(e => e.id))}
                                            className="rounded border-gray-400 bg-contrast/5 text-[#DC143C] focus:ring-[#DC143C]"
                                        />
                                    </th>
                                    <th className="px-4 py-2.5">Expense Details</th>
                                    <th className="hidden md:table-cell px-4 py-2.5">Recipient</th>
                                    <th className="hidden md:table-cell px-4 py-2.5">Ref / Method</th>
                                    <th className="px-4 py-2.5 text-right">Amount</th>
                                    <th className="hidden md:table-cell px-4 py-2.5 text-center">Date & Time</th>
                                    <th className="hidden md:table-cell px-4 py-2.5 text-center">Receipt</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-contrast/5">
                                {filteredExpenses.length === 0 ? (
                                    <tr>
                                        <td colSpan="7" className="px-4 py-10 text-center text-gray-400">
                                            No expenses found matching your criteria.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredExpenses.map((expense) => (
                                        <tr key={expense.id} id={`expense-${expense.id}`} className={`hover:bg-contrast/5 transition cursor-pointer ${isSelected(expense.id) ? 'bg-contrast/5' : highlightedExpense === String(expense.id) ? 'bg-amber-500/10 ring-1 ring-inset ring-amber-400/50' : ''}`} onClick={() => handleView(expense)}>
                                            <td className="px-4 py-2.5" onClick={(e) => e.stopPropagation()}>
                                                <input
                                                    type="checkbox"
                                                    checked={isSelected(expense.id)}
                                                    onChange={() => toggleSelection(expense.id, true)}
                                                    aria-label={`Select ${expense.title || 'expense'}`}
                                                    className="rounded border-gray-400 bg-contrast/5 text-[#DC143C] focus:ring-[#DC143C]"
                                                />
                                            </td>
                                            <td className="px-4 py-2.5">
                                                <span className="block text-ink font-medium text-sm">{titleCase(expense.title)}</span>
                                                {expense.purpose && (
                                                    <span className="block text-xs text-gray-400 mt-0.5 line-clamp-2 md:line-clamp-none">{expense.purpose}</span>
                                                )}
                                                {/* Phones: the hidden columns' gist; the row opens the rest. */}
                                                <span className="md:hidden flex items-center gap-1.5 text-xs text-gray-400 mt-1">
                                                    <span>{expense.expense_date}</span>
                                                    {expense.receipt_url && <i aria-label="Has a receipt" className="fas fa-file-image text-[#DC143C]"></i>}
                                                </span>
                                            </td>
                                            <td className="hidden md:table-cell px-4 py-2.5 text-sm">{titleCase(expense.recipient) || '—'}</td>
                                            <td className="hidden md:table-cell px-4 py-2.5">
                                                <div className="text-xs">
                                                    {expense.reference_number && (
                                                        <span className="block text-gray-300 font-mono">{expense.reference_number}</span>
                                                    )}
                                                    <span className="text-gray-400">{expense.payment_method ? (PAYMENT_LABELS[expense.payment_method] || titleCase(expense.payment_method)) : '—'}</span>
                                                </div>
                                            </td>
                                            <td className="pl-2 pr-4 md:pl-4 py-2.5 text-right text-sm text-ink font-mono font-medium whitespace-nowrap align-top md:align-middle">
                                                KES {Number(expense.amount).toLocaleString()}
                                            </td>
                                            <td className="hidden md:table-cell px-4 py-2.5 text-center text-sm whitespace-nowrap">
                                                <span>{expense.expense_date}</span>
                                                {expense.time && <span className="block text-xs text-gray-400">{expense.time}</span>}
                                            </td>
                                            <td className="hidden md:table-cell px-4 py-2.5 text-center">
                                                {expense.receipt_url ? (
                                                    <button
                                                        onClick={() => setPreviewExpense(expense)}
                                                        className="text-[#DC143C] hover:text-[rgb(139,0,0)] transition text-sm"
                                                        title="View receipt"
                                                    >
                                                        <i aria-hidden="true" className="fas fa-file-image"></i>
                                                    </button>
                                                ) : (
                                                    <span className="text-gray-400">—</span>
                                                )}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                ) : null}
            </DashboardPage>
            <Modal
                show={isEditModalOpen}
                onClose={() => { setIsEditModalOpen(false); setSelectedExpense(null); }}
                maxWidth="lg"
                title="Edit expense"
                footer={(
                    <>
                        <Button variant="secondary" type="button" onClick={() => { setIsEditModalOpen(false); setSelectedExpense(null); }}>Cancel</Button>
                        <Button type="submit" form="expense-form">Update Expense</Button>
                    </>
                )}
            >
                <ExpenseForm
                    id="expense-form"
                    expense={selectedExpense}
                    projects={formProjects}
                    onSubmit={(formData) => {
                        editForm.setData(formData);
                        editForm.patch(`/expenses/${selectedExpense.id}`, {
                            onSuccess: () => { setIsEditModalOpen(false); setSelectedExpense(null); editForm.reset(); }
                        });
                    }}
                />
            </Modal>

            {/* Bulk Assign to Project Modal */}
            <Modal
                show={isAssignModalOpen}
                onClose={() => setIsAssignModalOpen(false)}
                maxWidth="md"
                title="Assign to project"
                subtitle={`Assign ${selectedCount} selected expense${selectedCount !== 1 ? 's' : ''} to a project.`}
                footer={(
                    <>
                        <Button variant="secondary" type="button" onClick={() => setIsAssignModalOpen(false)}>Cancel</Button>
                        <Button onClick={handleBulkAssign} disabled={bulkAssign.pending}>
                            <i aria-hidden="true" className="fas fa-folder-open mr-1"></i>
                            {assignProjectId ? 'Assign' : 'Remove from Project'}
                        </Button>
                    </>
                )}
            >
                <label htmlFor="bulk-project" className="block text-sm font-medium text-gray-300 mb-2">
                    Project
                </label>
                <select
                    id="bulk-project"
                    value={assignProjectId}
                    onChange={(e) => setAssignProjectId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-contrast/5 border border-contrast/10 text-ink text-sm focus:outline-none focus:border-[#8B0000] cursor-pointer"
                >
                    <option value="">No project</option>
                    {formProjects.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                </select>
            </Modal>

            {/* Receipt Preview Modal */}
            <Modal
                show={!!previewExpense}
                onClose={() => setPreviewExpense(null)}
                maxWidth="2xl"
                title={previewExpense ? `${previewExpense.reference_number || 'Receipt'} — ${titleCase(previewExpense.recipient || previewExpense.title)}` : undefined}
            >
                {previewExpense && (
                    <div className="flex min-h-[400px] items-center justify-center">
                        {previewExpense.receipt_url?.endsWith('.pdf') ? (
                            <iframe src={previewExpense.receipt_url} className="w-full h-[500px] rounded" title="Receipt" />
                        ) : (
                            <img loading="lazy" decoding="async" src={previewExpense.receipt_url} alt="Receipt" className="max-w-full max-h-[500px] object-contain rounded" />
                        )}
                    </div>
                )}
            </Modal>

            {/* Expense Detail Modal (tabbed) */}
            <ExpenseDetailModal
                show={!!detailExpense}
                onClose={() => setDetailExpense(null)}
                expense={detailExpense}
                projects={formProjects}
                onUpdate={handleDetailUpdate}
            />
        </AuthenticatedLayout>
    );
}
