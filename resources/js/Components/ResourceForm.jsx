import { useForm, router } from '@inertiajs/react';
import ResourceFormPage from '@/Components/ResourceFormPage';
import ResourceFormFields from '@/Components/ResourceFormFields';
import { computeDefaults } from '@/Config/fieldBuilder';
import useUnsavedChangesGuard from '@/Hooks/useUnsavedChangesGuard';

export default function ResourceForm({
    title,
    breadcrumbs,
    cardTitle,
    schema,
    method = 'post',
    action,
    initialData = {},
    cancelHref,
    submitLabel,
    loadingText,
    onSuccess,
    transform,
}) {
    const defaults = { ...computeDefaults(schema), ...initialData };

    const formProps = useForm(defaults);
    const { data, setData, processing, errors } = formProps;
    useUnsavedChangesGuard(formProps.isDirty);

    const handleSubmit = (e) => {
        e.preventDefault();
        // Submit through the form helper, so `processing` and the field
        // `errors` it renders below follow the request.
        formProps.transform((payload) => (transform ? transform({ ...payload }) : payload));
        formProps[method](action, {
            onSuccess: () => {
                if (onSuccess) onSuccess();
                else router.visit(cancelHref);
            },
        });
    };

    return (
        <ResourceFormPage
            title={title}
            breadcrumbs={breadcrumbs}
            cardTitle={cardTitle}
            form={{
                onSubmit: handleSubmit,
                cancelHref: cancelHref,
                submitLabel: submitLabel || (method !== 'post' ? 'Update' : 'Create'),
                processing: processing,
                loadingText: loadingText || (method !== 'post' ? 'Updating...' : 'Creating...'),
            }}
        >
            <ResourceFormFields schema={schema} data={data} setData={setData} errors={errors} />
        </ResourceFormPage>
    );
}
