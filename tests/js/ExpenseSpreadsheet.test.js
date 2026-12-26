import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { parseSpreadsheet } from '@/Components/ExpenseSheet';

const rows = [
    { title: 'Cement, 50 bags', amount: 42500, vendor: 'Example Hardware' },
    { title: 'Sand', amount: 18000, vendor: 'Example Quarry' },
];

/** A spreadsheet as someone would save it, in the given format. */
function spreadsheet(bookType) {
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(rows), 'Expenses');
    return new File([XLSX.write(book, { type: 'array', bookType })], `expenses.${bookType}`);
}

describe('importing expenses from a spreadsheet', () => {
    it.each(['xlsx', 'biff8', 'csv'])('reads the rows of a %s file', async (bookType) => {
        const { rows: read } = await parseSpreadsheet(spreadsheet(bookType));

        expect(read.map((r) => r.title)).toEqual(['Cement, 50 bags', 'Sand']);
        expect(read.map((r) => Number(r.amount))).toEqual([42500, 18000]);
    });
});
