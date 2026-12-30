// - Angular Imports
import { Injectable } from '@angular/core'

// - Constant's Imports
import { APP_LOCALE, APP_REGION, CURRENCY_CODE } from '@shared/constants/global/locale/locale'

// - Interface's Imports
import { movementReport, reportRow } from '@shared/interfaces/report/movementReport'

// - Util's Imports
import { formatMoney } from '@shared/utils/format/money'

/** Names of the columns, in their order. */
const COLUMNS: readonly string[] = [
	$localize`Fecha`,
	$localize`Concepto`,
	$localize`Nota`,
	$localize`Categoría`,
	$localize`Cuenta`,
	$localize`Tipo`,
	$localize`Monto`
]

const KIND_LABELS: Record<reportRow['kind'], string> = {
	income: $localize`Ingreso`,
	expense: $localize`Gasto`,
	transfer: $localize`Transferencia`
}

/** Colors of a printed page, which is always white. */
const PDF_COLORS = {
	title: [40, 40, 40],
	text: [90, 90, 90],
	header: [70, 73, 152],
	income: [22, 130, 80],
	expense: [190, 45, 45]
} as const satisfies Record<string, [number, number, number]>

const EXCEL_HEADER_COLOR: string = '#464998'

/** Space around the page, in millimetres. */
const PDF_MARGIN: number = 14

/** Turns the movements on screen into a file. The libraries are only loaded when they are used. */
@Injectable({
	providedIn: 'root'
})
export class ExportService {
	/**
	 * Downloads the movements as an Excel workbook, with real dates and amounts.
	 *
	 * @public
	 * @param {movementReport} report - What to write.
	 * @returns {Promise<void>}
	 */
	public async toExcel(report: movementReport): Promise<void> {
		const { default: writeXlsxFile } = await import('write-excel-file/browser')
		const symbol: string = new Intl.NumberFormat(APP_LOCALE, { style: 'currency', currency: CURRENCY_CODE, currencyDisplay: 'narrowSymbol' })
			.formatToParts(0)
			.filter(({ type }) => type === 'currency')
			.map(({ value }) => value)
			.join('')
		const money = (value: number) => ({ value, type: Number, format: `"${symbol}"#,##0.00` })
		const bold = (value: string) => ({ value, type: String, fontWeight: 'bold' as const })

		await writeXlsxFile(
			[
				COLUMNS.map((name: string) => ({ ...bold(name), color: '#ffffff', backgroundColor: EXCEL_HEADER_COLOR })),
				...report.rows.map((row: reportRow) => [
					// Excel has no time zones: it writes the date in UTC
					{ value: new Date(Date.UTC(row.date.getFullYear(), row.date.getMonth(), row.date.getDate())), type: Date },
					{ value: row.concept, type: String },
					{ value: row.note, type: String },
					{ value: row.category, type: String },
					{ value: row.account, type: String },
					{ value: KIND_LABELS[row.kind], type: String },
					money(row.amount)
				]),
				[],
				...this.totalsOf(report).map(([label, value]) => [
					null,
					null,
					null,
					null,
					null,
					bold(label),
					{ ...money(value), fontWeight: 'bold' as const }
				])
			],
			{
				sheet: $localize`Movimientos`,
				columns: [12, 28, 32, 24, 28, 14, 16].map((width: number) => ({ width })),
				dateFormat: APP_REGION.language === 'en' ? 'mm/dd/yyyy' : 'dd/mm/yyyy',
				stickyRowsCount: 1
			}
		).toFile(`${report.fileName}.xlsx`)
	}

	/**
	 * Downloads the movements as a PDF ready to print.
	 *
	 * @public
	 * @param {movementReport} report - What to write.
	 * @returns {Promise<void>}
	 */
	public async toPdf(report: movementReport): Promise<void> {
		const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
		const page = new jsPDF({ format: 'letter' })

		page.setProperties({ title: report.title })
		page.setFont('helvetica', 'bold').setFontSize(16)
		page.setTextColor(...PDF_COLORS.title).text(this.printable(report.title), PDF_MARGIN, 18)
		page
			.setFont('helvetica', 'normal')
			.setFontSize(9)
			.setTextColor(...PDF_COLORS.text)
		page.text(this.printable(report.detail), PDF_MARGIN, 24, { maxWidth: page.internal.pageSize.getWidth() - PDF_MARGIN * 2 })

		autoTable(page, {
			startY: 32,
			margin: PDF_MARGIN,
			head: [[...COLUMNS]],
			body: report.rows.map((row: reportRow) =>
				[
					row.date.toLocaleDateString(APP_LOCALE, { day: '2-digit', month: '2-digit', year: 'numeric' }),
					row.concept,
					row.note,
					row.category,
					row.account,
					KIND_LABELS[row.kind],
					formatMoney(row.amount)
				].map((text: string) => this.printable(text))
			),
			foot: this.totalsOf(report).map(([label, value]) => ['', '', '', '', '', label, this.printable(formatMoney(value))]),
			showFoot: 'lastPage',
			styles: { font: 'helvetica', fontSize: 8, cellPadding: 1.8, textColor: [...PDF_COLORS.text] },
			headStyles: { fillColor: [...PDF_COLORS.header], textColor: 255 },
			footStyles: { fillColor: 255, textColor: [...PDF_COLORS.title], fontStyle: 'bold' },
			columnStyles: { 0: { cellWidth: 20 }, 5: { cellWidth: 24 }, 6: { cellWidth: 26, halign: 'right' } },
			didParseCell: ({ section, column, row, cell }) => {
				if (column.index !== 6) return

				cell.styles.halign = 'right'
				const kind: reportRow['kind'] | undefined = section === 'body' ? report.rows[row.index]?.kind : undefined
				if (kind === 'income' || kind === 'expense') cell.styles.textColor = [...PDF_COLORS[kind]]
			}
		})

		const pages: number = page.getNumberOfPages()
		for (let index: number = 1; index <= pages; index++) {
			page
				.setPage(index)
				.setFont('helvetica', 'normal')
				.setFontSize(8)
				.setTextColor(...PDF_COLORS.text)
			page.text(`${index} / ${pages}`, page.internal.pageSize.getWidth() - PDF_MARGIN, page.internal.pageSize.getHeight() - 8, { align: 'right' })
		}

		page.save(`${report.fileName}.pdf`)
	}

	/**
	 * The totals, with their names.
	 *
	 * @private
	 * @param {movementReport} report - What to write.
	 * @returns {Array<[string, number]>}
	 */
	private totalsOf(report: movementReport): Array<[string, number]> {
		return [
			[$localize`Ingresos`, report.income],
			[$localize`Gastos`, -report.expense],
			[$localize`Neto`, report.net]
		]
	}

	/**
	 * A text with only the letters the font of the PDF can draw.
	 *
	 * @private
	 * @param {string} text - Text to write.
	 * @returns {string}
	 */
	private printable(text: string): string {
		return text
			.replace(/\u2192/g, '>')
			.replace(/[\u2010-\u2015\u2212]/g, '-')
			.replace(/[\u2018\u2019]/g, "'")
			.replace(/[\u201c\u201d]/g, '"')
			.replace(/\u20ac/g, 'EUR ')
			.replace(/[\u00a0\u202f]/g, ' ')
			.replace(/[^\u0020-\u00ff]/g, '')
	}
}
