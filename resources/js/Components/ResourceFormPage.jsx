import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head } from '@inertiajs/react';
import { useRef } from 'react';
import DashboardPage from '@/Components/DashboardPage';

/**
 * A page that is one form: its fields in the card, Save and Cancel on the
 * floating toolbar (as on Mkreativity's pages).
 *
 * @param {object} [form] - { onSubmit, cancelHref, submitLabel, processing, disabled, loadingText }:
 *                          the page is this form. Leave it out for a page that
 *                          saves in its own steps, and pass its `toolbar`.
 */
export default function ResourceFormPage({ title, breadcrumbs, form, toolbar, cardTitle = 'Details', children }) {
    const ref = useRef(null);
    const actions = form && [
        {
            id: 'save',
            label: form.processing ? form.loadingText || 'Saving…' : form.submitLabel || 'Save',
            icon: 'fa-check',
            variant: 'primary',
            disabled: form.processing || form.disabled,
            onClick: () => ref.current?.requestSubmit(),
        },
        { id: 'cancel', label: 'Cancel', icon: 'fa-xmark', href: form.cancelHref },
    ];

    return (
        <AuthenticatedLayout>
            <Head title={title} />
            <DashboardPage hero={{ title, breadcrumbs }} card={{ title: cardTitle }} toolbar={form ? { actions } : toolbar}>
                {form ? (
                    <form ref={ref} onSubmit={form.onSubmit} className="space-y-6">
                        {children}
                        {/* Enter in a field sends the form, as it did with a button in it. */}
                        <button type="submit" hidden disabled={form.processing || form.disabled} />
                    </form>
                ) : children}
            </DashboardPage>
        </AuthenticatedLayout>
    );
}
