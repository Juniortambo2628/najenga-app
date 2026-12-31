import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router } from '@inertiajs/react';
import { useState } from 'react';
import { Badge } from '@okjt/ui';
import DashboardPage from '@/Components/DashboardPage';
import { rootBreadcrumbs } from '@/Config/navigation';
import { formatDateTime } from '@/Utils/formatDate';

const STATUS = { ok: ['ok', 'Working'], warning: ['wait', 'Needs a Look'], error: ['risk', 'Not Working'] };

/**
 * Whether Najenga is well, for administrators: the database, email, the
 * scheduler and last night's backup. The kit's checks (Okjt\Kit\Health), drawn
 * in Najenga's card: the kit's AdminHealthPanel is for light pages.
 */
export default function SystemHealth({ report }) {
    const [checking, setChecking] = useState(false);
    const checks = Object.entries(report.checks);
    const again = () => router.reload({ only: ['report'], onStart: () => setChecking(true), onFinish: () => setChecking(false) });

    return (
        <AuthenticatedLayout>
            <Head title="System Health" />

            <DashboardPage
                hero={{
                    title: 'System Health',
                    subtitle: 'Whether everything Najenga runs on is working, and when the last backup was made',
                    breadcrumbs: [...rootBreadcrumbs(), { label: 'System Health' }],
                }}
                card={{ title: 'Checks', description: `Checked ${formatDateTime(report.timestamp)}` }}
                toolbar={{
                    actions: [{ id: 'again', label: checking ? 'Checking...' : 'Check Again', icon: 'fa-rotate-right', onClick: again, variant: 'primary', disabled: checking }],
                }}
            >
                <ul aria-live="polite">
                    {checks.map(([name, check]) => (
                        <li key={name} className="flex items-start justify-between gap-4 border-b border-contrast/10 py-3 text-sm last:border-0">
                            <span className="grid min-w-0 grid-cols-1 gap-1 sm:grid-cols-[11rem_1fr] sm:gap-4">
                                <span className="font-semibold text-ink">{check.label}</span>
                                <span className="break-words text-ink/70">{check.message}</span>
                            </span>
                            <Badge tone={STATUS[check.status]?.[0]} className="shrink-0">{STATUS[check.status]?.[1] ?? check.status}</Badge>
                        </li>
                    ))}
                </ul>
            </DashboardPage>
        </AuthenticatedLayout>
    );
}
