import { FormGrid, FormSections } from '@okjt/dashboard';
import TextInput from '@/Components/TextInput';
import TextArea from '@/Components/TextArea';
import SelectInput from '@/Components/SelectInput';
import InputLabel from '@/Components/InputLabel';
import InputError from '@/Components/InputError';

/** Every field of a schema, out of its groups. */
function flatten(schema) {
    return schema.flatMap((entry) => {
        const item = typeof entry?.toSchema === 'function' ? entry.toSchema() : entry;
        return item._isGroup ? item.fields : [item];
    });
}

function renderField(field, data, setData, errors, dependents = []) {
    const options = field.optionsFrom ? field.optionsFrom(data) : field.options;
    if (field.hideWhenEmpty && !(options || []).length) return null;

    const value = data[field.name] ?? '';
    const onChange = (e) => {
        setData(field.name, e.target.value);
        dependents.forEach((name) => setData(name, ''));
    };
    const error = errors[field.name];
    const id = `field-${field.name}`;
    const hintId = field.hint ? `${id}-hint` : null;
    const a11y = {
        id,
        'aria-invalid': !!error,
        'aria-describedby': [error && `${id}-error`, hintId].filter(Boolean).join(' ') || undefined,
    };

    const inputClass = `mt-1 block w-full ${field.className || ''}`.trim();

    switch (field.type) {
        case 'textarea':
            return (
                <div key={field.name}>
                    <InputLabel htmlFor={id} value={field.label} />
                    <TextArea
                        {...a11y}
                        value={value}
                        onChange={onChange}
                        rows={field.rows || 3}
                        className={inputClass}
                        placeholder={field.placeholder}
                        disabled={field.disabled}
                    />
                    <InputError id={`${id}-error`} message={error} className="mt-2" />
                </div>
            );

        case 'select':
            return (
                <div key={field.name}>
                    <InputLabel htmlFor={id} value={field.label} />
                    <SelectInput
                        {...a11y}
                        value={value}
                        onChange={onChange}
                        placeholder={field.placeholder || `Select ${field.label?.toLowerCase() || ''}`}
                        disabled={field.disabled}
                    >
                        {(options || []).map((opt) => {
                            const val = field.optionValue ? field.optionValue(opt) : opt.value;
                            const lbl = field.optionLabel ? field.optionLabel(opt) : opt.label;
                            return <option key={val} value={val}>{lbl}</option>;
                        })}
                    </SelectInput>
                    <InputError id={`${id}-error`} message={error} className="mt-2" />
                </div>
            );

        default:
            return (
                <div key={field.name}>
                    <InputLabel htmlFor={id} value={field.label} />
                    <div className={field.suffix ? 'flex gap-2 mt-1' : ''}>
                        <TextInput
                            {...a11y}
                            type={field.type}
                            value={value}
                            onChange={onChange}
                            className={field.suffix ? 'flex-1' : inputClass}
                            placeholder={field.placeholder}
                            step={field.step}
                            min={field.min}
                            max={field.max}
                            disabled={field.disabled}
                        />
                        {field.suffix && (
                            <span className="inline-flex items-center px-3 rounded-xl border border-contrast/10 bg-contrast/5 text-gray-400 text-sm">{field.suffix}</span>
                        )}
                    </div>
                    {field.hint && <p id={hintId} className="text-xs text-gray-400 mt-1">{field.hint}</p>}
                    <InputError id={`${id}-error`} message={error} className="mt-2" />
                </div>
            );
    }
}

/**
 * A schema's fields, side by side as the card has room. A schema made of
 * section()s is a form in named parts: together where they fit, else a tab each.
 */
export default function ResourceFormFields({ schema, data, setData, errors }) {
    // Fields that are cleared when another one changes, by the field they follow.
    const dependents = {};
    flatten(schema).forEach((f) => {
        if (f.resetWith) (dependents[f.resetWith] ??= []).push(f.name);
    });
    const render = (f) => renderField(f, data, setData, errors, dependents[f.name]);

    const grid = (items) => <FormGrid>{flatten(items).map(render)}</FormGrid>;
    if (!schema.some((entry) => entry._isSection)) return grid(schema);

    return (
        <FormSections
            errors={errors}
            sections={schema.map(({ label, fields }) => ({ id: label, label, fields: fields.map((f) => f.name), content: grid(fields) }))}
        />
    );
}
