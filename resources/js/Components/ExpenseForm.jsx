import { useEffect, useState } from 'react';
import ResourceFormFields from '@/Components/ResourceFormFields';
import { expenseFields } from '@/Config/schemas/expense';

/** The expense's fields. The dialog around it holds the buttons, which submit it by its `id`. */
export default function ExpenseForm({
    id,
    expense = null,
    projects = [],
    onSubmit,
}) {
    const [data, setData] = useState({
        title: '',
        amount: '',
        category: '',
        project_id: '',
        expense_date: '',
        description: '',
        payment_method: '',
    });
    const [errors, setErrors] = useState({});

    useEffect(() => {
        if (expense) {
            setData({
                title: expense.title ?? '',
                amount: expense.amount ?? '',
                category: expense.category ?? '',
                project_id: expense.project_id ?? '',
                expense_date: expense.expense_date ?? '',
                description: expense.description ?? '',
                payment_method: expense.payment_method ?? '',
            });
        }
    }, [expense]);

    const validate = () => {
        const newErrors = {};
        if (!data.title.trim()) newErrors.title = 'Title is required.';
        if (!data.amount || isNaN(data.amount) || Number(data.amount) < 0)
            newErrors.amount = 'A valid amount (min 0) is required.';
        if (!data.category) newErrors.category = 'Category is required.';
        if (!data.expense_date) newErrors.expense_date = 'Date is required.';
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (validate()) {
            onSubmit({ ...data, amount: Number(data.amount) });
        }
    };

    return (
        <form id={id} onSubmit={handleSubmit} className="space-y-4">
            <ResourceFormFields schema={expenseFields(projects)} data={data} setData={(field, value) => setData((prev) => ({ ...prev, [field]: value }))} errors={errors} />
        </form>
    );
}
