import { Modal as KitModal } from '@okjt/ui';

// Najenga's widths in the kit's names (Najenga's 3xl and 4xl were a step wider).
const KIT_WIDTHS = { sm: 'sm', md: 'md', lg: 'lg', xl: 'xl', '2xl': '2xl', '3xl': '4xl', '4xl': '5xl', '7xl': '7xl' };

/*
 * Najenga's dialog: the OKJT kit's, look and all (a solid card, the title over
 * a line with a round close button, the buttons under a line at the bottom).
 * The title and the buttons stay in view and only the body scrolls; on a
 * phone it rises from the bottom. Give it its `title`, `subtitle` and
 * `footer` rather than drawing them in the body.
 *
 * `tabs` ([{ label, icon: 'fa-user', content }]) are its parts: down the left
 * on a large screen, a row under the title on a small one.
 */
export default function Modal({ children, show, isOpen, maxWidth = '2xl', closeable = true, onClose = () => {}, tabs, title, subtitle, footer }) {
    const parts = tabs?.map((tab, i) => ({
        id: String(i),
        label: tab.label,
        icon: tab.icon ? <i aria-hidden="true" className={`fas ${tab.icon} w-4 text-center text-xs`} /> : undefined,
        content: tab.content,
    }));

    return (
        <KitModal
            open={show ?? isOpen ?? false}
            onClose={onClose}
            closeable={closeable}
            showClose={closeable}
            sheet
            fixedHeight={!!parts?.length}
            maxWidth={KIT_WIDTHS[maxWidth] ?? 'lg'}
            tabs={parts}
            title={title ?? ''}
            description={subtitle}
            footer={footer}
        >
            {children}
        </KitModal>
    );
}
