import { useEffect } from 'react';
import { usePage } from '@inertiajs/react';
import { AdminPageHero, AdminPageLayout, AdminSectionCard } from '@okjt/dashboard';
import { labelCase } from '@okjt/ui';
import PageActivityPanel, { ACTIVITY_PANEL_PAGES } from '@/Components/PageActivityPanel';
import { usePageHeading } from '@/Layouts/PageHeadingContext';

/**
 * The side panel pages with lists get when they have none of their own:
 * who's here, latest changes, History and Share. Collapsed to a rail at
 * first, so lists keep their width; desktop only.
 */
const ACTIVITY_PANEL = {
    id: 'page-activity',
    title: 'Activity',
    icon: 'fa-users',
    defaultCollapsed: true,
    desktopOnly: true,
    content: <PageActivityPanel />,
};

/**
 * The one layout every dashboard page renders through, arranged as in
 * Mkreativity (Kevin, 23 December 2026), in Najenga's own colours:
 *
 *   1. a short top: the title, with the page's figures beside it
 *   2. one card that fits the screen (only its body scrolls), with the page's
 *      sections or filters in the panel beside it (chips on a phone)
 *   + the floating toolbar, which has every action: the page's, and those of
 *     the row that is picked
 *
 * A page gives either `sections` (the kit's: each its own content), or its
 * content as `children`, which goes in the card. The card is named after the
 * panel's chosen item, unless `card.title` names it.
 *
 * @param {object}    hero      - { title, subtitle, breadcrumbs: [{ label, href? }], actions }
 * @param {ReactNode} [summary] - Usually a SummaryCards element
 * @param {ReactNode} [figures] - ChartCards, above the card and beside the panel, on a page about its figures
 * @param {object}    [toolbar] - The toolbar's props (search, filters, view, actions, selection); leave out for none
 * @param {object}    [panel]   - Side panel config; without one, list pages get the Activity panel;
 *                                `panel={false}` turns that off.
 * @param {Array}     [sections] - The kit's sections: [{ id, label, icon, count?, title?, flush?, actions?, footer?, render }]
 * @param {string}    [sectionsTitle] - The sections' heading in the panel
 * @param {object|false} [card]  - { title, description, actions, tabs, footer, flush (no padding, for a table) };
 *                                `false` leaves the content without a card
 * @param {Function}  [onClick] - Click handler on the page (e.g. to close a context menu)
 * @param {string}    [className]     - Extra classes for the page wrapper
 * @param {string}    [bodyClassName] - Extra classes for the content column
 */
export default function DashboardPage({ hero, summary = null, figures = null, toolbar = null, panel: ownPanel, sections, sectionsTitle, card = {}, onClick, className = '', bodyClassName = '', children }) {
    const { component } = usePage();
    const panel = ownPanel ?? (ownPanel !== false && ACTIVITY_PANEL_PAGES.includes(component) ? ACTIVITY_PANEL : null);

    const chosen = ownPanel?.items?.find((item) => item.id === ownPanel.activeId);

    // The kit's hero shows the compact title in the header itself.
    const { setHeading, reportHero } = usePageHeading();
    useEffect(() => {
        setHeading(hero?.title);
        reportHero?.({ kit: true });
    }, [hero?.title, setHeading, reportHero]);

    return (
        <AdminPageLayout
            variant="bold"
            hero={<AdminPageHero variant="bold" {...hero} />}
            summary={summary}
            toolbar={toolbar}
            // With sections the panel is their switcher.
            panel={sections ? undefined : panel ?? false}
            sections={sections}
            sectionsTitle={sectionsTitle}
            fill={!sections && card !== false}
            onClick={onClick}
            className={className}
            bodyClassName={sections || card !== false ? '' : bodyClassName}
        >
            {figures && <div className={sections ? '' : 'mb-4 fit:shrink-0'}>{figures}</div>}
            {sections || card === false ? children : (
                <AdminSectionCard
                    title={card.title || labelCase(chosen?.label || hero?.title || '')}
                    description={card.description}
                    actions={card.actions}
                    tabs={card.tabs}
                    footer={card.footer}
                    flush={card.flush}
                    bodyClassName={bodyClassName}
                >
                    {children}
                </AdminSectionCard>
            )}
        </AdminPageLayout>
    );
}
