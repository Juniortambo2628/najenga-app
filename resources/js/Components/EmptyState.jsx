import { EmptyState } from '@okjt/dashboard';

/** The kit's EmptyState, as Najenga shows it: a title and a solid action, on the page's card (so no frame of its own). */
export default function NajengaEmptyState(props) {
    return <EmptyState variant="card" compact {...props} />;
}
