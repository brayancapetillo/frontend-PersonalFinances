// - Interface's Imports
import { statementLine } from '@shared/interfaces/dtos/transaction/importTransactions'
import { statementColumns, statementField, statementGuess } from '@shared/interfaces/statement/statement'

// - Util's Imports
import { toPlainText } from '@shared/utils/format/plainText'
import { roundMoney } from '@shared/utils/format/money'

/** Rows where the names of the columns are looked for: some banks put their data first. */
const HEADER_ROWS: number = 40

/** How the banks call each column, the surest names first. */
const COLUMN_NAMES: Record<statementField, readonly RegExp[]> = {
	day: [/^(fecha|date|dia)$/, /fecha.*(oper|trans|mov|cargo)|(transaction|operation).*date/, /fecha|date/],
	description: [
		/^(descripcion|concepto|description|details|detalle)/,
		/descripcion|concepto|description|details|movimiento|memo|payee|comercio/,
		/referencia|reference/
	],
	charge: [/^(cargos?|retiros?|debits?|withdrawals?|egresos?)$/, /cargo|retiro|debit|withdrawal|egreso|money out|paid out/],
	deposit: [/^(abonos?|depositos?|credits?|deposits?|ingresos?)$/, /abono|deposito|credit|deposit|ingreso|money in|paid in/],
	amount: [/^(importe|monto|amount|cantidad)$/, /importe|monto|amount|cantidad|valor/]
}

/** Order in which the columns are chosen: a charge is not mistaken for an amount. */
const FIELDS: readonly statementField[] = ['day', 'charge', 'deposit', 'amount', 'description']

const NO_COLUMNS: statementColumns = { day: -1, description: -1, amount: -1, charge: -1, deposit: -1 }

const MONTHS: readonly RegExp[] = [
	/^(ene|jan)/,
	/^feb/,
	/^mar/,
	/^(abr|apr)/,
	/^may/,
	/^jun/,
	/^jul/,
	/^(ago|aug)/,
	/^sep/,
	/^oct/,
	/^nov/,
	/^(dic|dec)/
]

/** The three parts of a date, in the order they were written. */
type dateParts = { first: number; second: number; year: number; month: number | null; isYearFirst: boolean }

/**
 * Takes a date apart, without deciding yet which number is the day.
 *
 * @param {string} text - The date, as the file has it.
 * @returns {dateParts | null}
 */
const splitDate = (text: string): dateParts | null => {
	const plain: string = toPlainText(text).trim()
	const yearFirst: RegExpExecArray | null = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?=$|[t\s])/.exec(plain) ?? /^(20\d{2})(\d{2})(\d{2})$/.exec(plain)
	if (yearFirst !== null) {
		return { first: Number(yearFirst[3]), second: Number(yearFirst[2]), year: Number(yearFirst[1]), month: Number(yearFirst[2]), isYearFirst: true }
	}

	const numeric: RegExpExecArray | null = /^(\d{1,2})[-/.\s](\d{1,2})[-/.\s](\d{4}|\d{2})(?=$|\s)/.exec(plain)
	if (numeric !== null) {
		return { first: Number(numeric[1]), second: Number(numeric[2]), year: fullYear(numeric[3]), month: null, isYearFirst: false }
	}

	const named: RegExpExecArray | null =
		/^(\d{1,2})(?:\s+de)?[-/.\s]*([a-z]{3,10})\.?(?:\s+de)?[-/.,\s]*(\d{4}|\d{2})(?=$|\s)/.exec(plain) ??
		/^([a-z]{3,10})\.?\s+(\d{1,2}),?\s+(\d{4})(?=$|\s)/.exec(plain)
	if (named === null) return null

	const [day, name]: string[] = /^\d/.test(named[1]) ? [named[1], named[2]] : [named[2], named[1]]
	const month: number = MONTHS.findIndex((item: RegExp) => item.test(name)) + 1

	return month === 0 ? null : { first: Number(day), second: month, year: fullYear(named[3]), month, isYearFirst: false }
}

const fullYear = (year: string): number => (year.length === 2 ? 2000 + Number(year) : Number(year))

/**
 * Whether the day goes before the month in a list of dates. One date over the
 * 12 settles it; without any, it is what the language of the user does.
 *
 * @param {string[]} dates - Dates of the statement.
 * @param {boolean} isUsual - What to do when none of them tells.
 * @returns {boolean}
 */
export const isDayFirst = (dates: string[], isUsual: boolean): boolean => {
	const parts: dateParts[] = dates.flatMap((date: string) => splitDate(date) ?? []).filter((item: dateParts) => item.month === null)

	if (parts.some((item: dateParts) => item.first > 12)) return true
	if (parts.some((item: dateParts) => item.second > 12)) return false

	return isUsual
}

/**
 * A date of a statement as a calendar day.
 *
 * @param {string} text - The date, as the file has it.
 * @param {boolean} dayFirst - Whether the day goes before the month.
 * @returns {string | null} As `yyyy-MM-dd`; null when it is not a date.
 */
export const parseStatementDay = (text: string, dayFirst: boolean): string | null => {
	const parts: dateParts | null = splitDate(text)
	if (parts === null) return null

	const [day, month]: [number, number] =
		parts.month !== null ? [parts.first, parts.month] : dayFirst ? [parts.first, parts.second] : [parts.second, parts.first]
	const date: Date = new Date(Date.UTC(parts.year, month - 1, day))
	if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null

	return date.toISOString().slice(0, 10)
}

/**
 * An amount of a statement: `$1,234.50`, `1.234,50`, `(80.00)`, `80.00-`.
 *
 * @param {string} text - The amount, as the file has it.
 * @returns {number | null} Null when it is not an amount.
 */
export const parseStatementAmount = (text: string): number | null => {
	const clean: string = text.replace(/mxn|usd|eur|[$€\s]/gi, '')
	const isNegative: boolean = /^\(.*\)$/.test(clean) || /^[-\u2212]|[-\u2212]$/.test(clean)
	const digits: string = clean.replace(/[()+\-\u2212]/g, '')
	if (!/^\d[\d.,]*$|^[.,]\d+$/.test(digits)) return null

	// The last sign is the decimal one, unless three digits follow it
	const decimal: number = Math.max(digits.lastIndexOf('.'), digits.lastIndexOf(','))
	const hasBoth: boolean = digits.includes('.') && digits.includes(',')
	const isDecimal: boolean = decimal >= 0 && (hasBoth || digits.length - decimal - 1 !== 3) && digits.indexOf(digits[decimal]) === decimal
	const value: number = isDecimal
		? Number(`${digits.slice(0, decimal).replace(/[.,]/g, '')}.${digits.slice(decimal + 1)}`)
		: Number(digits.replace(/[.,]/g, ''))

	return Number.isFinite(value) ? roundMoney(isNegative ? -value : value) : null
}

/**
 * Columns whose name says what they are.
 *
 * @param {string[]} names - Names of the columns.
 * @returns {statementColumns}
 */
const matchColumns = (names: string[]): statementColumns => {
	const plain: string[] = names.map((name: string) => toPlainText(name).trim())
	const columns: statementColumns = { ...NO_COLUMNS }

	for (const field of FIELDS) {
		for (const expression of COLUMN_NAMES[field]) {
			const index: number = plain.findIndex(
				(name: string, position: number) =>
					expression.test(name) && !/saldo|balance/.test(name) && name.length <= 40 && !Object.values(columns).includes(position)
			)
			if (index < 0) continue

			columns[field] = index
			break
		}
	}

	// One column for each side says more than a third one with both
	if (columns.charge >= 0 && columns.deposit >= 0) columns.amount = -1
	if (columns.amount >= 0) columns.charge = columns.deposit = -1

	return columns
}

/** Whether there is enough to read the movements. */
export const areColumnsReady = ({ day, amount, charge, deposit }: statementColumns): boolean =>
	day >= 0 && (amount >= 0 || charge >= 0 || deposit >= 0)

/**
 * Columns of a file without names, by what is in them.
 *
 * @param {string[][]} rows - Rows of the file.
 * @returns {statementColumns}
 */
const guessByContent = (rows: string[][]): statementColumns => {
	const sample: string[] =
		rows.find((row: string[]) => row.some((cell: string) => parseStatementDay(cell, true) !== null || parseStatementDay(cell, false) !== null)) ?? []
	const day: number = sample.findIndex((cell: string) => splitDate(cell) !== null)
	const amount: number = sample.findIndex((cell: string, index: number) => index !== day && /\d/.test(cell) && parseStatementAmount(cell) !== null)
	const texts: number[] = sample.map((cell: string, index: number) =>
		index === day || index === amount || parseStatementAmount(cell) !== null ? 0 : cell.length
	)
	const longest: number = Math.max(0, ...texts)

	return { ...NO_COLUMNS, day, amount, description: longest > 0 ? texts.indexOf(longest) : -1 }
}

/**
 * Finds the names of the columns and what each one is.
 *
 * @param {string[][]} rows - Rows of the file.
 * @param {(position: number) => string} nameOf - Name of a column without one.
 * @returns {statementGuess}
 */
export const guessStatement = (rows: string[][], nameOf: (position: number) => string): statementGuess => {
	const header: number = rows.slice(0, HEADER_ROWS).findIndex((row: string[]) => areColumnsReady(matchColumns(row)))
	const body: string[][] = rows.slice(header + 1)
	const width: number = Math.max(0, ...rows.map((row: string[]) => row.length))
	const names: string[] = header < 0 ? [] : rows[header]

	return {
		headers: Array.from({ length: width }, (_: unknown, index: number) => names[index]?.trim() || nameOf(index + 1)),
		rows: body,
		columns: header < 0 ? guessByContent(body) : matchColumns(names)
	}
}

/** Options to read the rows of a statement. */
export interface readOptions {
	columns: statementColumns
	/** Whether the day goes before the month when a date does not tell. */
	isDayFirstUsual: boolean
	/** Whether the file writes the charges as positive, as some cards do. */
	isInverted: boolean
	/** Current day, as `yyyy-MM-dd`: what comes later is not read. */
	today: string
}

/**
 * Movements of a statement. The rows without a date or an amount, such as the
 * totals at the end, are left out.
 *
 * @param {string[][]} rows - Rows below the names.
 * @param {readOptions} options - How to read them.
 * @returns {statementLine[]}
 */
export const readLines = (rows: string[][], { columns, isDayFirstUsual, isInverted, today }: readOptions): statementLine[] => {
	const cell = (row: string[], field: statementField): string => row[columns[field]] ?? ''
	const dayFirst: boolean = isDayFirst(
		rows.map((row: string[]) => cell(row, 'day')),
		isDayFirstUsual
	)

	return rows.flatMap((row: string[]): statementLine[] => {
		const day: string | null = parseStatementDay(cell(row, 'day'), dayFirst)
		const [amount, charge, deposit] = (['amount', 'charge', 'deposit'] as const).map((field) => parseStatementAmount(cell(row, field)))
		const value: number = columns.amount >= 0 ? (amount ?? 0) : roundMoney(Math.abs(deposit ?? 0) - Math.abs(charge ?? 0))
		if (day === null || day > today || value === 0) return []

		return [{ day, amount: isInverted ? -value : value, description: cell(row, 'description').replace(/\s+/g, ' ').trim().slice(0, 200) }]
	})
}
