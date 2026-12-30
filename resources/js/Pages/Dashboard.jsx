import { useState } from 'react';
import { SegmentedControl } from '@okjt/ui';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link } from '@inertiajs/react';
import DashboardPage from '@/Components/DashboardPage';
import { ChartCards } from '@/Components/SummaryCards';
import StatusBadge from '@/Components/StatusBadge';
import EmptyState from '@/Components/EmptyState';
import { formatCurrency, formatCurrencyCompact } from '@/Config/currencies';
import titleCase from '@/Utils/titleCase';

const QUICK_ACTIONS = [
    { href: 'expenses.create', icon: 'circle-plus', label: 'Add expense', description: 'Record a project cost' },
    { href: 'photos.create', icon: 'camera', label: 'Upload photos', description: 'Add a site update' },
    { href: 'projects.create', icon: 'folder-plus', label: 'New project', description: 'Set up a workspace' },
    { href: 'documents.create', icon: 'file-arrow-up', label: 'Add document', description: 'Keep project files close' },
    { href: 'timeline.create', icon: 'calendar-plus', label: 'Add milestone', description: 'Plan upcoming work' },
    { href: 'analytics', icon: 'chart-pie', label: 'View analytics', description: 'Review project activity' },
];

function QuickAction({ href, icon, label, description }) {
    return (
        <Link href={route(href)} className="quick-action-btn group items-start !py-3 text-left">
            <span className="quick-action-icon transition-transform group-hover:-translate-y-0.5">
                <i aria-hidden="true" className={`fas fa-${icon}`} />
            </span>
            <span className="font-medium text-ink">{label}</span>
            <span className="text-xs text-ink/45 lg:[@media(max-height:48rem)]:hidden">{description}</span>
        </Link>
    );
}

// The card shows one part at a time, so nothing is cut off at its edge (Kevin, 30 December 2026).
const PARTS = [
    { value: 'actions', label: 'Quick Actions' },
    { value: 'expenses', label: 'Recent Expenses' },
    { value: 'projects', label: 'Your Projects' },
];

function SeeAll({ href, children }) {
    return <Link href={href} className="mt-4 inline-block text-sm text-[#DC143C] hover:text-ink">{children}</Link>;
}

/** What the total stood at after each month, worked back from today's. */
export function runningTotals(total, months) {
    return months.map((_, i) => total - months.slice(i + 1).reduce((sum, n) => sum + n, 0));
}

export default function Dashboard({ auth, stats = {}, recentExpenses = [], recentProjects = [], months = {} }) {
    const {
        totalExpenses = 0,
        activeProjects = 0,
        totalPhotos = 0,
        totalProjects = 0,
        expenseTrend = 0,
    } = stats;

    const [part, setPart] = useState('actions');
    const { labels = [], spent = [], photos = [], projects = [] } = months;
    const statCards = [
        { value: spent.at(-1) ?? 0, format: formatCurrencyCompact, label: 'Spent this month', trend: expenseTrend || undefined, goodWhen: 'down', chart: { kind: 'bars', values: spent, labels }, contrast: true },
        { value: totalExpenses, format: formatCurrencyCompact, label: 'Total expenses', chart: { values: runningTotals(totalExpenses, spent), labels } },
        { value: totalPhotos, label: 'Progress photos', chart: { kind: 'bars', values: photos, labels } },
        { value: activeProjects, label: 'Active projects', hint: `of ${totalProjects} in all`, chart: { values: projects, labels, label: 'All projects' } },
    ];

    return (
        <AuthenticatedLayout>
            <Head title="Dashboard" />

            <DashboardPage
                hero={{
                    title: `Welcome back, ${auth.user.first_name || auth.user.name}!`,
                    subtitle: "Here's what's happening with your construction projects.",
                    breadcrumbs: [{ label: 'Dashboard' }],
                }}
                card={{
                    title: 'At a Glance',
                    actions: <SegmentedControl sliding size="sm" aria-label="At a Glance" options={PARTS} value={part} onChange={setPart} />,
                }}
                figures={<ChartCards cards={statCards} />}
                toolbar={{
                    actions: [{ id: 'new', label: 'New project', icon: 'fa-plus', href: route('projects.create'), variant: 'primary' }],
                }}
            >
                {part === 'actions' && (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
                        {QUICK_ACTIONS.map((action) => <QuickAction key={action.href} {...action} />)}
                    </div>
                )}

                {part === 'expenses' && (
                    <>
                        {recentExpenses.length === 0 ? (
                            <EmptyState icon="fa-receipt" title="No expenses yet" message="Add your first project expense to start building a clear record." />
                        ) : (
                            <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
                                {recentExpenses.slice(0, 4).map((expense) => (
                                    <div key={expense.id} className="flex items-center justify-between gap-4 rounded-xl border border-contrast/[0.05] bg-contrast/[0.025] px-4 py-2 transition hover:border-contrast/10 hover:bg-contrast/[0.04]">
                                        <div className="flex min-w-0 items-center gap-3">
                                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-contrast/[0.05] text-sm text-ink/55"><i aria-hidden="true" className="fas fa-receipt" /></span>
                                            <div className="min-w-0">
                                                <p className="truncate text-sm font-medium text-ink">{titleCase(expense.title)}</p>
                                                <p className="truncate text-xs text-ink/45">{expense.project_name}</p>
                                            </div>
                                        </div>
                                        <span className="shrink-0 text-sm font-semibold tabular-nums text-ink/85">{formatCurrency(expense.amount)}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                        <SeeAll href={route('expenses')}>All expenses</SeeAll>
                    </>
                )}

                {part === 'projects' && (
                    <>
                        {recentProjects.length === 0 ? (
                            <EmptyState icon="fa-diagram-project" title="No projects yet" message="Create your first project to give your team a shared place to plan the work." />
                        ) : (
                            <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
                                {recentProjects.map((project) => (
                                    <Link key={project.id} href={`/projects/${project.id}`} className="group flex items-center justify-between gap-4 rounded-xl border border-contrast/[0.05] bg-contrast/[0.025] px-4 py-2 transition hover:border-contrast/10 hover:bg-contrast/[0.04]">
                                        <div className="flex min-w-0 items-center gap-3">
                                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-contrast/[0.05] text-sm text-ink/55"><i aria-hidden="true" className="fas fa-building" /></span>
                                            <div className="min-w-0">
                                                <p className="truncate text-sm font-medium text-ink transition group-hover:text-rose-100">{project.name}</p>
                                                <p className="truncate text-xs text-ink/45">{project.location || 'Location not set'}</p>
                                            </div>
                                        </div>
                                        <div className="flex shrink-0 items-center gap-2">
                                            <StatusBadge status={project.status} />
                                            <i aria-hidden="true" className="fas fa-arrow-up-right-from-square hidden text-[10px] text-ink/30 transition group-hover:text-ink/70 sm:inline" />
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        )}
                        <SeeAll href={route('overview')}>Overview</SeeAll>
                    </>
                )}
            </DashboardPage>
        </AuthenticatedLayout>
    );
}
