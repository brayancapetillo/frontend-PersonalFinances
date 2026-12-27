// - Angular Imports
import { Injectable } from '@angular/core'

// - Util's Imports
import { parseCsv } from '@shared/utils/statement/parseCsv'

/** Why a file could not be read. */
export type statementError = 'oldExcel' | 'tooLarge' | 'unreadable'

/** Largest file that is read, in bytes. */
const MAX_SIZE: number = 5 * 1024 * 1024

/** Reads the file of a bank statement as rows of text. */
@Injectable({
	providedIn: 'root'
})
export class StatementReaderService {
	/**
	 * Rows of a CSV or Excel file.
	 *
	 * The bytes say what it is, and not the name: many banks give a `.xls` that
	 * is a text inside.
	 *
	 * @public
	 * @param {File} file - File the user chose.
	 * @returns {Promise<string[][] | statementError>} The rows, or why there are none.
	 */
	public async read(file: File): Promise<string[][] | statementError> {
		if (file.size > MAX_SIZE) return 'tooLarge'

		try {
			const content: ArrayBuffer = await file.arrayBuffer()
			const start: string = Array.from(new Uint8Array(content.slice(0, 4)), (byte: number) => byte.toString(16).padStart(2, '0')).join('')
			if (start === 'd0cf11e0') return 'oldExcel'
			// A PDF, a photo or anything else that is not text
			const isText: boolean = !new Uint8Array(content).subarray(0, 1000).includes(0) && start !== '25504446'
			if (!isText && !start.startsWith('504b')) return 'unreadable'
			const rows: string[][] = start.startsWith('504b') ? await this.readExcel(content) : parseCsv(this.decode(content))

			return rows.length > 0 ? rows : 'unreadable'
		} catch {
			return 'unreadable'
		}
	}

	/**
	 * Rows of the first sheet of an Excel file. The library is only loaded here.
	 *
	 * @private
	 * @param {ArrayBuffer} content - Content of the file.
	 * @returns {Promise<string[][]>}
	 */
	private async readExcel(content: ArrayBuffer): Promise<string[][]> {
		const { default: readXlsxFile } = await import('read-excel-file')
		const rows: unknown[][] = await readXlsxFile(content)

		return rows
			.map((row: unknown[]) => row.map((cell: unknown) => this.textOf(cell)))
			.filter((row: string[]) => row.some((cell: string) => cell !== ''))
	}

	/**
	 * A cell of Excel as the text a CSV would have.
	 *
	 * @private
	 * @param {unknown} cell - Value of the cell.
	 * @returns {string}
	 */
	private textOf(cell: unknown): string {
		if (cell instanceof Date) return cell.toISOString().slice(0, 10)

		return typeof cell === 'number' && !Number.isInteger(cell) ? cell.toFixed(2) : String(cell ?? '').trim()
	}

	/**
	 * Text of a file. The ones from Excel in Windows do not come in UTF-8.
	 *
	 * @private
	 * @param {ArrayBuffer} content - Content of the file.
	 * @returns {string}
	 */
	private decode(content: ArrayBuffer): string {
		try {
			return new TextDecoder('utf-8', { fatal: true }).decode(content)
		} catch {
			return new TextDecoder('windows-1252').decode(content)
		}
	}
}
