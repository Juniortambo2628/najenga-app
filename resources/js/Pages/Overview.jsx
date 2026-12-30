import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router } from '@inertiajs/react';
import { useEffect, useMemo, useState } from 'react';
import { Artwork, Meter } from '@okjt/ui';
import DashboardPage from '@/Components/DashboardPage';
import SummaryCards from '@/Components/SummaryCards';
import StatusBadge from '@/Components/StatusBadge';
import EmptyState from '@/Components/EmptyState';
import SharedBudgetBar, { budgetUse } from '@/Components/BudgetBar';
import SharePanel, { RoleBadge } from '@/Components/SharePanel';
import { ProgressBar } from '@/Components/ZoneCard';
import useActiveProjectId from '@/Hooks/useActiveProjectId';
import useRole from '@/Hooks/useRole';
import useAction, { visit } from '@/Hooks/useAction';
import { rootBreadcrumbs } from '@/Config/navigation';
import { formatCurrency, formatCurrencyCompact } from '@/Config/currencies';
import { exportToCSV } from '@/Utils/exportToCSV';
import titleCase from '@/Utils/titleCase';

export { budgetUse };

/** The totals across projects, by currency ("KES 1,200 · USD 300"). */
export function totalsByCurrency(projects, key, format = formatCurrency) {
    const sums = {};
    projects.forEach((p) => {
        sums[p.currency] = (sums[p.currency] ?? 0) + (p[key] || 0);
    });
    const entries = Object.entries(sums);
    return entries.length ? entries.map(([currency, sum]) => format(sum, currency)).join(' · ') : format(0);
}

function BudgetBar({ project }) {
    return <SharedBudgetBar spent={project.spent} budget={project.budget} currency={project.currency} label={project.name} />;
}

/** "All projects": every project side by side; a card picks that project. */
function AllProjects({ projects, onPick }) {
    if (projects.length === 0) {
        return (
            <EmptyState
                icon="fa-diagram-project"
                title="No projects yet"
                message="Set up your first project to start tracking its spending, photos and documents."
                action={{ label: 'New Project', onClick: () => router.get(route('projects.create')) }}
            />
        );
    }
    return (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {projects.map((project) => (
                <button
                    key={project.id}
                    type="button"
                    onClick={() => onPick(project.id)}
                    className="group flex flex-col rounded-2xl border border-contrast/10 bg-contrast/[0.03] relative isolate gap-4 overflow-hidden p-5 pt-24 text-left transition hover:border-rose-300/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60"
                >
                    {/* The project's own pattern, the same every time, to know it by at a glance. */}
                    <span aria-hidden="true" className="absolute inset-x-0 top-0 -z-10 h-20 overflow-hidden border-b border-contrast/10">
                        <Artwork kind="record" seed={project.id} />
                    </span>
                    <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                            <h3 className="truncate text-lg font-semibold text-ink group-hover:text-rose-100">{project.name}</h3>
                            {project.location && (
                                <p className="mt-0.5 truncate text-sm text-ink/50">
                                    <i aria-hidden="true" className="fas fa-location-dot mr-1.5 text-xs" />
                                    {project.location}
                                </p>
                            )}
                        </div>
                        {project.status && <StatusBadge status={project.status} />}
                    </div>
                    <BudgetBar project={project} />
                    <div className="mt-auto flex items-center justify-between gap-3 text-xs text-ink/50">
                        <span className="flex gap-3">
                            <span title="Expenses"><i aria-hidden="true" className="fas fa-receipt mr-1" />{project.counts.expenses}</span>
                            <span title="Photos"><i aria-hidden="true" className="fas fa-images mr-1" />{project.counts.photos}</span>
                            <span title="Documents"><i aria-hidden="true" className="fas fa-file-alt mr-1" />{project.counts.documents}</span>
                            <span title="Team"><i aria-hidden="true" className="fas fa-users mr-1" />{project.members.length}</span>
                        </span>
                        <RoleBadge role={project.my_role} />
                    </div>
                </button>
            ))}
        </div>
    );
}

/** The way to a section's full list, beside its title. */
const All = ({ href, children }) => <Link href={href} className="text-sm text-[#DC143C] hover:text-ink">{children}</Link>;

const Nothing = ({ children }) => <p className="text-sm text-ink/50">{children}</p>;

/** One project's parts, each a section of the page: its budget, what's in it lately, and who's on it. */
export function projectSections(project, onShare) {
    const { recent } = project;
    const zones = project.zones ?? [];
    return [
        {
            id: 'budget',
            label: 'Budget',
            icon: 'fa-wallet',
            actions: <All href={route('expenses')}>All expenses</All>,
            render: () => (
                <>
                    {project.budget ? (
                        <Meter
                            variant="ring"
                            size={120}
                            label="Budget"
                            total={project.budget}
                            rest="Left"
                            parts={[{ label: 'Spent', value: project.spent, tone: budgetUse(project).over ? 'risk' : undefined }]}
                            format={(n) => formatCurrency(n, project.currency)}
                        />
                    ) : <BudgetBar project={project} />}
                    {project.description && <p className="mt-5 leading-relaxed text-ink/70">{project.description}</p>}
                    <dl className="mt-5 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
                        {[
                            ['Starts', project.start_date || 'Not set'],
                            ['Ends', project.end_date || 'Not set'],
                            ['Location', project.location || 'Not set'],
                            ['Milestones', project.counts.milestones],
                        ].map(([label, value]) => (
                            <div key={label}>
                                <dt className="text-ink/45">{label}</dt>
                                <dd className="mt-0.5 truncate font-medium text-ink">{value}</dd>
                            </div>
                        ))}
                    </dl>
                </>
            ),
        },
        {
            id: 'zones',
            label: 'Zones',
            icon: 'fa-border-all',
            count: zones.length,
            actions: <All href={route('zones.index')}>All zones</All>,
            render: () => (zones.length === 0 ? (
                <Nothing>No zones yet. Split the project into its parts (Kitchen, Garden) to follow each one.</Nothing>
            ) : (
                <ul className="space-y-4">
                    {zones.map((zone) => (
                        <li key={zone.id}>
                            <Link href={route('zones.show', zone.id)} className="mb-2 block truncate text-sm font-medium text-ink hover:underline">
                                {zone.name}
                            </Link>
                            <ProgressBar counts={zone.counts} label={zone.name} />
                        </li>
                    ))}
                </ul>
            )),
        },
        {
            id: 'expenses',
            label: 'Latest Expenses',
            icon: 'fa-receipt',
            count: project.counts.expenses,
            actions: <All href={route('expenses')}>All expenses</All>,
            render: () => (recent.expenses.length === 0 ? (
                <Nothing>No expenses yet.</Nothing>
            ) : (
                <ul className="divide-y divide-contrast/5">
                    {recent.expenses.map((expense) => (
                        <li key={expense.id} className="flex items-center justify-between gap-3 py-3 first:pt-0">
                            <Link href={route('expenses.show', expense.id)} className="min-w-0">
                                <span className="block truncate text-sm font-medium text-ink hover:underline">{titleCase(expense.title)}</span>
                                <span className="text-xs text-ink/45">{expense.date}</span>
                            </Link>
                            <span className="shrink-0 font-mono text-sm text-ink">{formatCurrency(expense.amount, expense.currency || project.currency)}</span>
                        </li>
                    ))}
                </ul>
            )),
        },
        {
            id: 'photos',
            label: 'Latest Photos',
            icon: 'fa-images',
            count: project.counts.photos,
            actions: <All href={route('photos')}>All photos</All>,
            render: () => (recent.photos.length === 0 ? (
                <Nothing>No photos yet.</Nothing>
            ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    {recent.photos.map((photo) => (
                        <Link key={photo.id} href={route('photos.show', photo.id)} className="aspect-square overflow-hidden rounded-xl bg-contrast/5">
                            {photo.thumb_url && <img loading="lazy" decoding="async" src={photo.thumb_url} alt={photo.title} className="h-full w-full object-cover" />}
                        </Link>
                    ))}
                </div>
            )),
        },
        {
            id: 'documents',
            label: 'Latest Documents',
            icon: 'fa-file-alt',
            count: project.counts.documents,
            actions: <All href={route('documents')}>All documents</All>,
            render: () => (recent.documents.length === 0 ? (
                <Nothing>No documents yet.</Nothing>
            ) : (
                <ul className="divide-y divide-contrast/5">
                    {recent.documents.map((doc) => (
                        <li key={doc.id}>
                            <Link href={route('documents.show', doc.id)} className="flex items-center gap-3 py-3 transition hover:bg-contrast/5">
                                <i aria-hidden="true" className="fas fa-file-lines w-5 text-center text-rose-300" />
                                <span className="min-w-0 flex-1 truncate text-sm text-ink">{doc.title}</span>
                                {doc.document_type && <span className="text-xs text-ink/40">{doc.document_type}</span>}
                            </Link>
                        </li>
                    ))}
                </ul>
            )),
        },
        {
            id: 'team',
            label: 'Team',
            icon: 'fa-users',
            count: project.members.length,
            actions: (
                <button type="button" onClick={onShare} className="text-sm font-medium text-[#DC143C] hover:text-ink">
                    {project.my_role === 'owner' ? 'Invite or manage people…' : 'See the team…'}
                </button>
            ),
            render: () => (
                <ul className="space-y-2.5">
                    {project.members.map((member) => (
                        <li key={member.id} className="flex items-center gap-3">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-contrast/10 text-xs font-semibold text-ink">
                                {(member.name || '?').charAt(0).toUpperCase()}
                            </span>
                            <span className="min-w-0 flex-1 truncate text-sm text-ink">{member.name}</span>
                            <RoleBadge role={member.role} />
                        </li>
                    ))}
                </ul>
            ),
        },
    ];
}

/**
 * Overview: the project picked in the navbar switcher (its budget, latest
 * work and team), or all your projects side by side. It replaces the old
 * projects list; old project links land here with that project picked.
 */
export default function Overview({ projects = [], focus = null }) {
    const [activeId, setActiveId] = useActiveProjectId();
    const [sharing, setSharing] = useState(false);

    // /overview?project=ID (an old project link): pick it, then tidy the address.
    useEffect(() => {
        if (focus && projects.some((p) => p.id === focus)) setActiveId(focus);
        if (focus) {
            try {
                window.history.replaceState(window.history.state, '', route('overview'));
            } catch {
                /* no history (tests) */
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
    }, []);

    const project = projects.find((p) => String(p.id) === String(activeId)) ?? null;
    const { canEdit } = useRole(project?.id);

    const deleteProject = useAction((p) => visit('delete', route('projects.destroy', p.id)), {
        confirm: (p) => ({ title: `Delete "${p.name}"?`, message: 'Its expenses, photos and documents go with it. Everyone on it loses access.', confirmLabel: 'Delete project' }),
        key: () => 'delete',
        onSuccess: () => setActiveId(null),
    });

    const cards = useMemo(() => {
        if (project) {
            const { percent, over } = budgetUse(project);
            return [
                {
                    label: 'Spent',
                    value: formatCurrencyCompact(project.spent, project.currency),
                    icon: 'fa-wallet',
                    hint: `${formatCurrency(project.spent, project.currency)}${project.budget ? ` · ${percent}% of the budget${over ? ', over' : ''}` : ''}`,
                },
                { label: 'Expenses', value: project.counts.expenses, icon: 'fa-receipt' },
                { label: 'Photos', value: project.counts.photos, icon: 'fa-images' },
                { label: 'Documents', value: project.counts.documents, icon: 'fa-file-alt' },
            ];
        }
        return [
            { label: 'Projects', value: projects.length, icon: 'fa-diagram-project', hint: `${projects.filter((p) => p.status === 'active').length} active` },
            { label: 'Spent', value: totalsByCurrency(projects, 'spent', formatCurrencyCompact), icon: 'fa-wallet', hint: totalsByCurrency(projects, 'spent') },
            { label: 'Budgets', value: totalsByCurrency(projects, 'budget', formatCurrencyCompact), icon: 'fa-coins', hint: totalsByCurrency(projects, 'budget') },
            { label: 'Over budget', value: projects.filter((p) => budgetUse(p).over).length, icon: 'fa-triangle-exclamation' },
        ];
    }, [project, projects]);

    const exportProjects = () =>
        exportToCSV(
            [
                { key: 'name', label: 'Name' },
                { key: 'status', label: 'Status' },
                { key: 'location', label: 'Location' },
                { key: 'budget', label: 'Budget' },
                { key: 'spent', label: 'Spent' },
                { key: 'currency', label: 'Currency' },
                { key: 'start_date', label: 'Start Date' },
                { key: 'end_date', label: 'End Date' },
            ],
            projects,
            'projects.csv',
        );

    const actions = project
        ? [
              ...(canEdit ? [{ id: 'edit', label: 'Edit Project', icon: 'fa-pen', href: route('projects.edit', project.id), variant: 'primary' }] : []),
              { id: 'share', label: project.my_role === 'owner' ? 'Share' : 'Members', icon: 'fa-user-plus', onClick: () => setSharing(true) },
              ...(project.can_delete ? [{ id: 'delete', label: 'Delete Project', icon: 'fa-trash', variant: 'danger', onClick: () => deleteProject.run(project) }] : []),
          ]
        : [
              { id: 'new', label: 'New Project', icon: 'fa-plus', href: route('projects.create'), variant: 'primary' },
              ...(projects.length ? [{ id: 'export', label: 'Export CSV', icon: 'fa-file-export', onClick: exportProjects }] : []),
          ];

    return (
        <AuthenticatedLayout>
            <Head title={project ? `${project.name} · Overview` : 'Overview'} />

            <DashboardPage
                key={project ? 'project' : 'all'}
                hero={{
                    title: project ? project.name : 'Overview',
                    subtitle: project
                        ? [project.location, project.status && project.status.replace(/_/g, ' ')].filter(Boolean).join(' · ') || 'Project overview'
                        : projects.length > 1
                            ? `All ${projects.length} of your projects. Pick one here or in the switcher to focus on it.`
                            : 'Every project you work on. Pick one to focus on it.',
                    breadcrumbs: [...rootBreadcrumbs(), { label: 'Overview' }],
                }}
                summary={<SummaryCards cards={cards} />}
                // The same choice as the switcher.
                toolbar={{
                    picker: projects.length > 1 ? {
                        label: 'Project',
                        value: project ? String(project.id) : 'all',
                        options: [{ value: 'all', label: 'All projects' }, ...projects.map((p) => ({ value: String(p.id), label: p.name }))],
                        onChange: (id) => setActiveId(id === 'all' ? null : Number(id)),
                    } : undefined,
                    actions,
                }}
                sections={project ? projectSections(project, () => setSharing(true)) : undefined}
                sectionsTitle="Project"
                panel={false}
                card={{ title: 'All Projects' }}
            >
                {!project && <AllProjects projects={projects} onPick={setActiveId} />}
            </DashboardPage>

            {project && (
                <SharePanel
                    show={sharing}
                    project={project}
                    onClose={() => {
                        setSharing(false);
                        router.reload({ only: ['projects'] });
                    }}
                />
            )}
        </AuthenticatedLayout>
    );
}
