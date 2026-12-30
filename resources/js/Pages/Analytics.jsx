import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { Meter } from '@okjt/ui';
import SummaryCards from '@/Components/SummaryCards';
import DashboardPage from '@/Components/DashboardPage';
import EmptyState from '@/Components/EmptyState';
import { PAYMENT_LABELS } from '@/Config/expenses';
import { formatCurrency, formatCurrencyCompact } from '@/Config/currencies';
import { rootBreadcrumbs } from '@/Config/navigation';
import useActiveProjectId from '@/Hooks/useActiveProjectId';

const PERIODS = [
    { value: '3months', label: 'Last 3 Months', icon: 'fa-calendar-week' },
    { value: '6months', label: 'Last 6 Months', icon: 'fa-calendar-days' },
    { value: '1year', label: 'Last Year', icon: 'fa-calendar' },
    { value: 'all', label: 'All Time', icon: 'fa-infinity' },
];

const INSIGHT_COLORS = {
    info: 'border-blue-500/30 bg-blue-500/5',
    success: 'border-green-500/30 bg-green-500/5',
    warning: 'border-yellow-500/30 bg-yellow-500/5',
};

const CHART_COLORS = [
    '#DC143C', '#F59E0B', '#06B6D4', '#8B5CF6', '#EC4899',
    '#10B981', '#F97316', '#6366F1', '#14B8A6', '#EF4444',
];

function BarChart({ data, labelKey, valueKey, maxBars = 10 }) {
    const maxVal = Math.max(...data.map((d) => d[valueKey]), 1);
    return (
        <div className="space-y-3">
            {data.slice(0, maxBars).map((item, i) => (
                <div key={i}>
                    <div className="flex justify-between text-sm mb-1">
                        <span className="text-gray-400">{item[labelKey]}</span>
                        <span className="text-ink font-mono text-xs">{typeof item[valueKey] === 'number' && item[valueKey] > 100 ? formatCurrency(item[valueKey]) : item[valueKey]}</span>
                    </div>
                    <div className="h-2 bg-contrast/[0.06] rounded-full overflow-hidden">
                        <div
                            className="h-full bg-gradient-to-r from-[rgb(139,0,0)] to-[rgb(220,20,60)] rounded-full transition-all duration-700"
                            style={{ width: `${(item[valueKey] / maxVal) * 100}%` }}
                        />
                    </div>
                </div>
            ))}
        </div>
    );
}

function DonutChart({ data, labelKey, valueKey }) {
    const total = data.reduce((sum, d) => sum + d[valueKey], 0);
    let cumulative = 0;

    return (
        <div className="flex flex-wrap items-center gap-6">
            <div className="relative w-32 h-32 flex-shrink-0">
                <svg aria-hidden="true" viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                    {data.map((item, i) => {
                        const pct = total > 0 ? (item[valueKey] / total) * 100 : 0;
                        const offset = cumulative;
                        cumulative += pct;
                        return (
                            <circle
                                key={i}
                                cx="18" cy="18" r="14"
                                fill="none"
                                stroke={CHART_COLORS[i % CHART_COLORS.length]}
                                strokeWidth="4"
                                strokeDasharray={`${pct} ${100 - pct}`}
                                strokeDashoffset={`${-offset}`}
                                className="transition-all duration-700"
                            />
                        );
                    })}
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-center">
                        <div className="text-ink font-bold text-lg">{data.length}</div>
                        <div className="text-gray-400 text-[11px] capitalize">items</div>
                    </div>
                </div>
            </div>
            <div className="min-w-[9rem] flex-1 space-y-2">
                {data.map((item, i) => (
                    <div key={i} className="flex items-center gap-2 text-sm">
                        <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                        <span className="min-w-0 text-gray-400 truncate">{item[labelKey]}</span>
                        <span className="shrink-0 text-ink font-mono text-xs ml-auto">{item[valueKey]}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}

function TrendChart({ data }) {
    if (!data || data.length === 0) return null;
    const maxVal = Math.max(...data.map((d) => d.total), 1);
    const maxH = 160;

    return (
        <div className="flex items-end gap-1.5" style={{ height: maxH }}>
            {data.map((month, i) => {
                const h = Math.max((month.total / maxVal) * maxH, 4);
                return (
                    <div key={i} className="min-w-0 flex-1 flex flex-col items-center justify-end group relative" style={{ height: maxH }}>
                        <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-surface-overlay text-ink text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition whitespace-nowrap z-10 pointer-events-none">
                            {formatCurrency(month.total)}
                        </div>
                        <div
                            className="w-full bg-gradient-to-t from-[rgb(139,0,0)] to-[rgb(220,20,60)] rounded-t transition-all duration-500 hover:opacity-80"
                            style={{ height: h }}
                        />
                        <span className="text-[10px] text-gray-400 mt-1.5 truncate w-full text-center">{month.short}</span>
                    </div>
                );
            })}
        </div>
    );
}

function InsightCard({ insight }) {
    return (
        <div className={`border rounded-xl p-4 ${INSIGHT_COLORS[insight.severity] || INSIGHT_COLORS.info}`}>
            <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-contrast/5 flex items-center justify-center flex-shrink-0">
                    <i aria-hidden="true" className={`fas ${insight.icon} text-sm ${insight.severity === 'warning' ? 'text-yellow-400' : insight.severity === 'success' ? 'text-green-400' : 'text-blue-400'}`}></i>
                </div>
                <div className="min-w-0">
                    <h3 className="text-gray-400 text-xs capitalize mb-0.5">{insight.title}</h3>
                    <p className="text-ink font-bold">{insight.value}</p>
                    <p className="text-gray-400 text-xs mt-0.5 truncate">{insight.detail}</p>
                </div>
            </div>
        </div>
    );
}

function ProjectBudgetBar({ project }) {
    const isOver = project.budget_used_percentage > 100;
    const isWarning = project.budget_used_percentage > 80;

    return (
        <div className="bg-surface-panel/90 border border-contrast/[0.08] rounded-xl p-4 hover:border-contrast/20 transition">
            <div className="flex justify-between items-center mb-2">
                <h3 className="text-ink font-medium text-sm truncate">{project.name}</h3>
                <span className={`text-xs font-bold ${isOver ? 'text-red-400' : isWarning ? 'text-yellow-400' : 'text-green-400'}`}>
                    {project.budget_used_percentage}%
                </span>
            </div>
            <Meter
                className="mb-2"
                label={`Budget used for ${project.name}`}
                total={project.budget || 0}
                rest="Left"
                parts={project.budget ? [{ label: 'Spent', value: project.total_expenses, tone: isOver ? 'risk' : isWarning ? 'wait' : undefined }] : []}
                format={formatCurrency}
                legend={false}
            />
            <div className="flex justify-between text-xs text-gray-400">
                <span>{formatCurrency(project.total_expenses)} spent</span>
                <span>{formatCurrency(project.budget)} budget</span>
            </div>
            <div className="flex gap-3 mt-2 text-xs text-gray-400">
                <span><i aria-hidden="true" className="fas fa-receipt mr-1"></i>{project.expense_count}</span>
                <span><i aria-hidden="true" className="fas fa-images mr-1"></i>{project.photo_count}</span>
                <span><i aria-hidden="true" className="fas fa-file-alt mr-1"></i>{project.document_count}</span>
            </div>
        </div>
    );
}

/** One chart under its heading, or a line that says there is nothing to draw yet. */
function Chart({ title, empty, children }) {
    return (
        <section>
            <h3 className="mb-4 text-base font-semibold text-ink">{title}</h3>
            {empty ? <p className="py-6 text-center text-sm text-gray-400">{empty}</p> : children}
        </section>
    );
}

export default function Analytics({
    stats = {},
    expensesByCategory = [],
    expensesByPaymentMethod = [],
    monthlyExpenses = [],
    expenseStatusBreakdown = [],
    topRecipients = [],
    projectSummaries = [],
    photosByCategory = [],
    documentsByType = [],
    milestoneStatusBreakdown = [],
    insights = [],
}) {
    const [period, setPeriod] = useState('6months');
    const [projectFilter] = useActiveProjectId();

    const handleContextChange = (newPeriod, newProject) => {
        setPeriod(newPeriod);
        router.get(route('analytics'), { period: newPeriod, project_id: newProject }, { preserveState: true, replace: true });
    };

    // The numbers come from the server: reload them when the navbar's project
    // differs from the one these were built for.
    useEffect(() => {
        const shown = new URLSearchParams(window.location.search).get('project_id');
        if ((shown || null) !== projectFilter) handleContextChange(period, projectFilter);
    }, [projectFilter]);

    const totalExpenses = stats.totalExpenses || 0;
    const totalProjects = stats.totalProjects || 0;
    const totalPhotos = stats.totalPhotos || 0;
    const totalDocuments = stats.totalDocuments || 0;
    const totalMilestones = stats.totalMilestones || 0;
    const completedMilestones = stats.completedMilestones || 0;
    const avgExpense = stats.avgExpense || 0;

    return (
        <AuthenticatedLayout>
            <Head title="Analytics" />

            <DashboardPage
                hero={{
                    title: 'Analytics',
                    subtitle: 'Spending, records and progress across your projects',
                    breadcrumbs: [
                        ...rootBreadcrumbs(),
                        { label: 'Analytics' },
                    ],
                }}
                summary={
                    <SummaryCards
                        cards={[
                            { icon: 'fa-receipt', label: 'Total Expenses', value: formatCurrencyCompact(totalExpenses), hint: formatCurrency(totalExpenses) },
                            { icon: 'fa-calculator', label: 'Avg Expense', value: formatCurrencyCompact(avgExpense), hint: formatCurrency(avgExpense) },
                            { icon: 'fa-project-diagram', label: 'Projects', value: totalProjects },
                            { icon: 'fa-images', label: 'Photos', value: totalPhotos },
                            { icon: 'fa-file-alt', label: 'Documents', value: totalDocuments },
                            { icon: 'fa-flag', label: 'Milestones', value: `${completedMilestones}/${totalMilestones}` },
                        ]}
                    />
                }
                // Figures cover this much time.
                toolbar={{
                    filters: [
                        {
                            name: 'period',
                            title: 'Period',
                            value: period,
                            defaultValue: period,
                            onChange: (value) => handleContextChange(value, projectFilter),
                            options: PERIODS.map((p) => ({ value: p.value, label: p.label })),
                        },
                    ],
                }}
                sectionsTitle={PERIODS.find((p) => p.value === period)?.label}
                sections={[
                    {
                        id: 'overview',
                        label: 'Overview',
                        icon: 'fa-chart-line',
                        render: () => (
                            <div className="space-y-6">
                                {insights.length > 0 && (
                                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                                        {insights.map((insight, i) => <InsightCard key={i} insight={insight} />)}
                                    </div>
                                )}
                                <Chart title="Monthly Expense Trend" empty={monthlyExpenses.length === 0 && 'Add expenses to see the trend.'}>
                                    <TrendChart data={monthlyExpenses} />
                                </Chart>
                            </div>
                        ),
                    },
                    {
                        id: 'spending',
                        label: 'Spending',
                        icon: 'fa-receipt',
                        render: () => (
                            <div className="grid grid-cols-1 gap-x-8 gap-y-8 lg:grid-cols-2">
                                <Chart title="By Category" empty={expensesByCategory.length === 0 && 'No expenses in this period.'}>
                                    <DonutChart data={expensesByCategory} labelKey="category" valueKey="total" />
                                </Chart>
                                <Chart title="Top Recipients" empty={topRecipients.length === 0 && 'No expenses in this period.'}>
                                    <BarChart data={topRecipients} labelKey="recipient" valueKey="total" />
                                </Chart>
                                <Chart title="Payment Methods" empty={expensesByPaymentMethod.length === 0 && 'No expenses in this period.'}>
                                    <BarChart data={expensesByPaymentMethod.map((m) => ({ ...m, method: PAYMENT_LABELS[m.method] || m.method }))} labelKey="method" valueKey="total" />
                                </Chart>
                                <Chart title="Expense Status" empty={expenseStatusBreakdown.length === 0 && 'No expenses in this period.'}>
                                    <BarChart data={expenseStatusBreakdown.map((s) => ({ ...s, label: s.status }))} labelKey="label" valueKey="count" />
                                </Chart>
                            </div>
                        ),
                    },
                    {
                        id: 'budgets',
                        label: 'Project Budgets',
                        icon: 'fa-project-diagram',
                        count: projectSummaries.length,
                        render: () => (projectSummaries.length === 0 ? (
                            <EmptyState icon="fa-project-diagram" title="No projects yet" message="A project's budget and what it has used show here." />
                        ) : (
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                {projectSummaries.map((project) => <ProjectBudgetBar key={project.id} project={project} />)}
                            </div>
                        )),
                    },
                    {
                        id: 'progress',
                        label: 'Records and Progress',
                        icon: 'fa-flag',
                        render: () => (
                            <div className="grid grid-cols-1 gap-x-8 gap-y-8 lg:grid-cols-2">
                                <Chart title="Milestone Progress" empty={milestoneStatusBreakdown.length === 0 && 'No milestones yet.'}>
                                    <BarChart data={milestoneStatusBreakdown.map((s) => ({ ...s, label: s.status.replace('_', ' ') }))} labelKey="label" valueKey="count" />
                                </Chart>
                                <Chart title="Photos by Category" empty={photosByCategory.length === 0 && 'No photos in this period.'}>
                                    <BarChart data={photosByCategory} labelKey="category" valueKey="count" />
                                </Chart>
                                <Chart title="Documents by Type" empty={documentsByType.length === 0 && 'No documents in this period.'}>
                                    <BarChart data={documentsByType} labelKey="type" valueKey="count" />
                                </Chart>
                            </div>
                        ),
                    },
                ]}
            />
        </AuthenticatedLayout>
    );
}
