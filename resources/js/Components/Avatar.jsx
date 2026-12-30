const SIZES = { sm: 'h-7 w-7 text-[10px]', md: 'h-9 w-9 text-xs' };

const initials = (name = '') => name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';

/** A person as their initials in a circle, which stays round however little room there is. */
export default function Avatar({ name, size = 'md' }) {
    return (
        <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[rgb(139,0,0)] to-[rgb(220,20,60)] font-bold text-white ${SIZES[size]}`}>
            {initials(name)}
        </span>
    );
}
