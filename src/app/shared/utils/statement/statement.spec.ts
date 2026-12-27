import { statementGuess } from '@shared/interfaces/statement/statement'
import { parseCsv } from './parseCsv'
import { areColumnsReady, guessStatement, isDayFirst, parseStatementAmount, parseStatementDay, readLines } from './statement'

const guess = (text: string): statementGuess => guessStatement(parseCsv(text), (position: number) => `Columna ${position}`)
const lines = (text: string, isInverted: boolean = false): Array<[string, number, string]> => {
	const { rows, columns } = guess(text)

	return readLines(rows, { columns, isDayFirstUsual: true, isInverted, today: '2026-03-31' }).map((item) => [item.day, item.amount, item.description])
}

describe('bank statements', () => {
	it('should find the separator and respect the quotes', () => {
		expect(parseCsv('\uFEFFa;b\r\n1,5;"dos; ""tres""\nlínea"\r\n\r\n')).toEqual([
			['a', 'b'],
			['1,5', 'dos; "tres"\nlínea']
		])
		expect(parseCsv('a\tb\n1\t2')).toEqual([
			['a', 'b'],
			['1', '2']
		])
	})

	it('should read the amounts of any bank', () => {
		const cases: Array<[string, number | null]> = [
			['$1,234.50', 1234.5],
			['1.234,50', 1234.5],
			['-80', -80],
			['(80.00)', -80],
			['80.00-', -80],
			['12,5', 12.5],
			['1,234', 1234],
			['1,234,567', 1234567],
			['MXN 90.10', 90.1],
			['.50', 0.5],
			['', null],
			['REF 1234', null]
		]

		for (const [text, value] of cases) expect(parseStatementAmount(text)).withContext(text).toBe(value)
	})

	it('should read the dates of any bank', () => {
		const cases: Array<[string, string | null]> = [
			['2026-03-05', '2026-03-05'],
			['2026-03-05T10:00:00', '2026-03-05'],
			['20260305', '2026-03-05'],
			['05/03/2026', '2026-03-05'],
			['5-3-26 10:30', '2026-03-05'],
			['05/MAR/2026', '2026-03-05'],
			['5 de marzo de 2026', '2026-03-05'],
			['05-Ene-26', '2026-01-05'],
			['Mar 5, 2026', '2026-03-05'],
			['31/02/2026', null],
			['Total', null]
		]

		for (const [text, day] of cases) expect(parseStatementDay(text, true)).withContext(text).toBe(day)
		expect(parseStatementDay('05/03/2026', false)).toBe('2026-05-03')
	})

	it('should tell the day from the month with the rest of the dates', () => {
		expect(isDayFirst(['03/05/2026', '03/25/2026'], true)).toBeFalse()
		expect(isDayFirst(['03/05/2026', '25/03/2026'], false)).toBeTrue()
		expect(isDayFirst(['03/05/2026'], false)).toBeFalse()
	})

	it('should skip what the bank writes before the movements and after them', () => {
		const text: string =
			'Banco Ejemplo\nCuenta,1234\nFecha,Descripción,Cargos,Abonos,Saldo\n05/03/2026,OXXO  REFORMA,"1,045.50",,900\n06/03/2026,NOMINA,,"11,980.00",12880\nTotal,,1045.50,11980.00,'

		expect(lines(text)).toEqual([
			['2026-03-05', -1045.5, 'OXXO REFORMA'],
			['2026-03-06', 11980, 'NOMINA']
		])
	})

	it('should read a single amount, also when the charges come as positive', () => {
		const text: string = 'Date,Description,Amount\n03/25/2026,Coffee,45\n03/26/2026,Payment,-500'

		expect(lines(text)).toEqual([
			['2026-03-25', 45, 'Coffee'],
			['2026-03-26', -500, 'Payment']
		])
		expect(lines(text, true)[0][1]).toBe(-45)
	})

	it('should work out the columns of a file without names', () => {
		expect(lines('05/03/2026,Super del barrio,-120.00\n06/03/2026,Cine,-90')).toEqual([
			['2026-03-05', -120, 'Super del barrio'],
			['2026-03-06', -90, 'Cine']
		])
		expect(areColumnsReady(guess('hola,mundo\nno,hay').columns)).toBeFalse()
	})

	it('should leave out what has not happened', () => {
		expect(lines('Fecha,Concepto,Importe\n01/04/2026,Futuro,-10')).toEqual([])
	})
})
