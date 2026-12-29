import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import DashboardPage from '@/Components/DashboardPage';
import StatusBadge from '@/Components/StatusBadge';
import useMultiSelect from '@/Hooks/useMultiSelect';
import useBulkDelete from '@/Hooks/useBulkDelete';
import { rootBreadcrumbs } from '@/Config/navigation';
import useVisibleActions from '@/Hooks/useVisibleActions';
import formatDate from '@/Utils/formatDate';

const STATUS_OPTIONS = [
    { value: 'all', label: 'All receipts', icon: 'fa-layer-group' },
    { value: 'pending', label: 'Waiting for a check', icon: 'fa-hourglass-half' },
    { value: 'verified', label: 'Verified', icon: 'fa-circle-check' },
    { value: 'auto_verified', label: 'Auto-verified', icon: 'fa-wand-magic-sparkles' },
    { value: 'rejected', label: 'Rejected', icon: 'fa-circle-xmark' },
];

const statusOf = (receipt) => receipt.verification_status || 'pending';

export default function Index({ receipts = [] }) {
    const { visible } = useVisibleActions();
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [sortBy, setSortBy] = useState('newest');
    const { selected, toggle, selectAll, deselectAll, clear, isSelected, count: selectedCount } = useMultiSelect();

    // Receipts arrive newest first.
    const filteredReceipts = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        const list = receipts.filter((receipt) => (
            (statusFilter === 'all' || statusOf(receipt) === statusFilter)
            && (!q || [receipt.id, receipt.expense_id, receipt.filename, receipt.original_name, receipt.extracted_merchant, receipt.extracted_receipt_id]
                .some((field) => field != null && String(field).toLowerCase().includes(q)))
        ));
        return sortBy === 'oldest' ? [...list].reverse() : list;
    }, [receipts, searchQuery, statusFilter, sortBy]);

    const handleBulkDelete = useBulkDelete({
        selected,
        noun: 'receipt',
        path: (id) => route('receipts.destroy', id),
        onDone: clear,
        reload: ['receipts'],
    });

    const allSelected = selectedCount === filteredReceipts.length && filteredReceipts.length > 0;
    // One row picked: the toolbar has that receipt's actions.
    const one = selectedCount === 1 ? filteredReceipts.find((r) => isSelected(r.id)) : null;
    const waitingCount = receipts.filter((r) => statusOf(r) === 'pending').length;

    return (
        <AuthenticatedLayout>
            <Head title="Receipts" />

            <DashboardPage
                card={{ flush: true }}
                hero={{
                    title: 'Receipts',
                    subtitle: `${filteredReceipts.length} receipt${filteredReceipts.length !== 1 ? 's' : ''}`,
                    breadcrumbs: [...rootBreadcrumbs(), { label: 'Receipts' }],
                }}
                panel={{
                    id: 'receipts',
                    title: 'Checks',
                    icon: 'fa-file-invoice-dollar',
                    subtitle: `${waitingCount} waiting for a check`,
                    items: STATUS_OPTIONS.map((option) => ({
                        id: option.value,
                        label: option.label,
                        icon: option.icon,
                        group: option.value === 'all' ? undefined : 'Status',
                        count: option.value === 'all' ? receipts.length : receipts.filter((r) => statusOf(r) === option.value).length,
                    })),
                    activeId: statusFilter,
                    onChange: (id) => {
                        setStatusFilter(id);
                        clear();
                    },
                }}
                toolbar={{
                    search: { value: searchQuery, onChange: setSearchQuery, placeholder: 'Search receipts' },
                    filters: [
                        {
                            name: 'sort',
                            title: 'Sort by',
                            value: sortBy,
                            onChange: setSortBy,
                            options: [
                                { value: 'newest', label: 'Newest First' },
                                { value: 'oldest', label: 'Oldest First' },
                            ],
                        },
                    ],
                    actions: visible([
                        { id: 'verify', label: 'Verify Receipt', icon: 'fa-receipt', href: route('receipt.verification'), variant: 'primary' },
                        waitingCount > 0 && { id: 'review', label: `Review waiting (${waitingCount})`, icon: 'fa-list-check', href: route('receipts.review') },
                    ].filter(Boolean)),
                    selection: {
                        count: selectedCount,
                        total: filteredReceipts.length,
                        onSelectAll: () => selectAll(filteredReceipts.map((r) => r.id)),
                        onDeselectAll: deselectAll,
                        label: one && (one.filename || `Receipt #${one.id}`),
                        actions: visible([
                            one && { id: 'open', label: 'Open', icon: 'fa-arrow-up-right-from-square', readOnly: true, href: route('receipts.show', one.id) },
                            { id: 'delete', label: one ? 'Delete' : 'Delete Selected', icon: 'fa-trash', variant: 'danger', onClick: handleBulkDelete },
                        ].filter(Boolean)),
                    },
                }}
            >
                    <table className="w-full text-left">
                        <thead className="sticky top-0 z-10 bg-[var(--okjt-glass-solid)]">
                            <tr className="border-b border-contrast/10">
                                <th className="px-4 py-2.5 w-10">
                                    <input
                                        type="checkbox"
                                        checked={allSelected}
                                        aria-label="Select all receipts"
                                        onChange={() => (allSelected ? deselectAll() : selectAll(filteredReceipts.map((r) => r.id)))}
                                        className="rounded border-gray-400 bg-contrast/5 text-[#DC143C] focus:ring-[#DC143C]"
                                    />
                                </th>
                                <th className="hidden md:table-cell px-4 py-2.5 text-gray-400 text-xs font-medium">ID</th>
                                <th className="hidden md:table-cell px-4 py-2.5 text-gray-400 text-xs font-medium">Expense ID</th>
                                <th className="px-4 py-2.5 text-gray-400 text-xs font-medium">Filename</th>
                                <th className="px-4 py-2.5 text-gray-400 text-xs font-medium">Status</th>
                                <th className="hidden md:table-cell px-4 py-2.5 text-gray-400 text-xs font-medium">Created At</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredReceipts.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="px-4 py-10 text-center text-gray-400">
                                        {receipts.length === 0 ? 'No receipts found.' : 'No receipts match your search or filters.'}
                                    </td>
                                </tr>
                            ) : (
                                filteredReceipts.map((receipt) => (
                                    <tr key={receipt.id} className={`border-b border-contrast/5 hover:bg-contrast/5 transition ${isSelected(receipt.id) ? 'bg-contrast/5' : ''}`}>
                                        <td className="px-4 py-2.5">
                                            <input
                                                type="checkbox"
                                                checked={isSelected(receipt.id)}
                                                onChange={() => toggle(receipt.id, true)}
                                                aria-label={`Select receipt #${receipt.id}`}
                                                className="rounded border-gray-400 bg-contrast/5 text-[#DC143C] focus:ring-[#DC143C]"
                                            />
                                        </td>
                                        <td className="hidden md:table-cell px-4 py-2.5 text-gray-300 text-sm">#{receipt.id}</td>
                                        <td className="hidden md:table-cell px-4 py-2.5 text-gray-300 text-sm">{receipt.expense_id || '-'}</td>
                                        <td className="px-4 py-2.5">
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-lg bg-red-500/20 flex items-center justify-center text-red-500">
                                                    <i aria-hidden="true" className="fas fa-file-image text-sm"></i>
                                                </div>
                                                <div className="min-w-0">
                                                    <span className="block text-ink text-sm font-medium hover:text-[#DC143C] transition break-all">
                                                        <Link href={route('receipts.show', receipt.id)}>
                                                            {receipt.filename || 'Unknown'}
                                                        </Link>
                                                    </span>
                                                    <span className="md:hidden block text-xs text-gray-400 mt-0.5">
                                                        #{receipt.id} · {formatDate(receipt.created_at)}
                                                    </span>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-2.5">
                                            <StatusBadge status={statusOf(receipt)} />
                                            {statusOf(receipt) !== 'verified' && receipt.checks?.problems?.length > 0 && (
                                                <span className="mt-1.5 flex items-start gap-1.5 text-xs text-amber-300">
                                                    <i aria-hidden="true" className="fas fa-triangle-exclamation mt-0.5" />
                                                    <span>{receipt.checks.problems.join(' · ')}</span>
                                                </span>
                                            )}
                                        </td>
                                        <td className="whitespace-nowrap hidden md:table-cell px-4 py-2.5 text-gray-400 text-sm">
                                            {formatDate(receipt.created_at)}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
            </DashboardPage>
        </AuthenticatedLayout>
    );
}
