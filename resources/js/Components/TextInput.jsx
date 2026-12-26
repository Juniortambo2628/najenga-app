import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { AdminInput } from '@okjt/dashboard';
import { FIELD_CLASSES } from './fieldClasses';

/** A text field: the OKJT kit's AdminInput in Najenga's look, with `isFocused` to focus it on mount. */
export default forwardRef(function TextInput(
    { type = 'text', className = '', isFocused = false, ...props },
    ref,
) {
    const localRef = useRef(null);

    useImperativeHandle(ref, () => ({
        focus: () => localRef.current?.focus(),
    }));

    useEffect(() => {
        if (isFocused) {
            localRef.current?.focus();
        }
    }, [isFocused]);

    // iOS Safari draws date and time fields its own way: without appearance-none
    // they keep a width of their own, and an empty one collapses in height.
    const dateLike = ['date', 'time', 'datetime-local', 'month'].includes(type);
    const classes = dateLike ? `appearance-none min-h-[2.875rem] text-left ${className}` : className;

    // A date field shows nothing when its date comes with a time, as the server
    // sends it (2026-10-20T00:00:00.000000Z).
    if (type === 'date' && typeof props.value === 'string') props = { ...props, value: props.value.slice(0, 10) };

    return <AdminInput bare {...props} type={type} baseClassName={FIELD_CLASSES.input} className={classes} ref={localRef} />;
});
