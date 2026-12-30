import Modal from '@/Components/Modal';

/** A file or photo beside its details, edge to edge under the dialog's title. */
export default function PreviewModal({ isOpen, onClose, title, children, footer }) {
    return (
        <Modal isOpen={isOpen} onClose={onClose} maxWidth="7xl" title={title} footer={footer}>
            <div className="-mx-5 -mb-6 -mt-2 flex h-[72dvh] flex-col overflow-hidden sm:-mx-8">
                {children}
            </div>
        </Modal>
    );
}
