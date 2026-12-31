import { field, section } from '@/Config/fieldBuilder';

const PROJECT_STATUSES = [
    { value: 'planning', label: 'Planning' },
    { value: 'active', label: 'Active' },
    { value: 'on_hold', label: 'On Hold' },
    { value: 'completed', label: 'Completed' },
    { value: 'cancelled', label: 'Cancelled' },
];

export const PROJECT_FIELDS = [
    section('Details',
        field('name').text().label('Project Name').placeholder('Enter project name').required(),
        field('location').text().label('Location').placeholder('Enter project location'),
        field('description').textarea().label('Description').rows(3).placeholder('Enter project description'),
    ),
    section('Budget & Dates',
        field('status').select().label('Status').options(PROJECT_STATUSES),
        field('budget').number().label('Budget').step('1').placeholder('Enter budget').suffix('KES'),
        field('start_date').date().label('Start Date'),
        field('end_date').date().label('End Date'),
    ),
];
