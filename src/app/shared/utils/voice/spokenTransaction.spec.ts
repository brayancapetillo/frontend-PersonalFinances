import { Account } from '@shared/models/account/account'
import { category } from '@shared/models/category/category'
import { transactionDraft } from '@shared/interfaces/dtos/transaction/transactionDraft'
import { EAccountType } from '@shared/constants/enums/accountType/enumAccountType'
import { catalogLabel } from '@shared/constants/global/catalog/catalogLabels'
import { toInputDate } from '@shared/utils/date/date'
import { findNumbers } from './spokenNumber'
import { findCategory, readTransaction } from './spokenTransaction'

/** A Wednesday. */
const TODAY: Date = new Date(2026, 2, 18, 20, 30)

const categories: category[] = [
	{ id: 1, name: catalogLabel('Salary'), idCategoryType: 1 },
	{ id: 2, name: catalogLabel('Food'), idCategoryType: 3 },
	{ id: 3, name: catalogLabel('Dining Out'), idCategoryType: 3 },
	{ id: 4, name: catalogLabel('Transportation'), idCategoryType: 3 },
	{ id: 5, name: catalogLabel('gas'), idCategoryType: 2 },
	{ id: 6, name: 'Café de la oficina', idCategoryType: 3, idUser: 9 }
]
const accounts: Account[] = [
	{ id: 10, name: 'Nómina', idAccountType: EAccountType.Debit, bank: { id: 1, name: 'Banorte' } },
	{ id: 11, name: 'Oro', idAccountType: EAccountType.Credit, bank: { id: 2, name: 'Santander' } },
	{ id: 12, name: 'Cartera', idAccountType: EAccountType.cash }
] as unknown as Account[]

const read = (text: string): Omit<transactionDraft, 'date'> & { day: string } => {
	const { date, ...draft } = readTransaction(text, { categories, accounts, today: TODAY })

	return { ...draft, day: toInputDate(date) }
}

describe('spoken transactions', () => {
	it('should read numbers written with figures and with words', () => {
		const value = (text: string): number[] => findNumbers(text).map((item) => item.value)

		expect(value('mil doscientos cincuenta')).toEqual([1250])
		expect(value('treinta y cinco')).toEqual([35])
		expect(value('dos mil')).toEqual([2000])
		expect(value('doce mil quinientos ochenta y uno')).toEqual([12581])
		expect(value('quinientas')).toEqual([500])
		expect(value('un cafe')).toEqual([])
		expect(value('un mil')).toEqual([1000])
		expect(value('1,250.50')).toEqual([1250.5])
		expect(value('1250')).toEqual([1250])
		expect(value('12.5 mil')).toEqual([12500])
		expect(value('3 mil 500')).toEqual([3500])
		expect(value('one hundred and twenty five')).toEqual([125])
		expect(value('two thousand')).toEqual([2000])
		expect(value('dos cafes noventa')).toEqual([2, 90])
	})

	it('should fill in everything a complete sentence says', () => {
		expect(read('Gasté 250 pesos en el súper con la tarjeta Banorte ayer')).toEqual({
			amount: 250,
			idCategory: 2,
			idAccount: 10,
			day: '2026-03-17',
			description: 'Súper'
		})
		expect(read('Pagué ciento veinte pesos con 50 centavos de gasolina en efectivo')).toEqual({
			amount: 120.5,
			idCategory: 4,
			idAccount: 12,
			day: '2026-03-18',
			description: 'Gasolina'
		})
		expect(read('I spent 45 dollars on coffee with my Santander card on Monday')).toEqual({
			amount: 45,
			idCategory: 3,
			idAccount: 11,
			day: '2026-03-16',
			description: 'Coffee'
		})
	})

	it('should not take the day for the amount', () => {
		expect(read('El 15 gasté 80 en tacos')).toEqual(jasmine.objectContaining({ amount: 80, day: '2026-03-15' }))
		expect(read('el 20 de febrero compré despensa por 900')).toEqual(jasmine.objectContaining({ amount: 900, day: '2026-02-20' }))
		expect(read('hace 3 días uber 95')).toEqual(jasmine.objectContaining({ amount: 95, day: '2026-03-15', idCategory: 4 }))
		expect(read('dos cafés 90 pesos')).toEqual(jasmine.objectContaining({ amount: 90 }))
	})

	it('should never choose a day to come', () => {
		expect(read('el 25 gasté 80').day).toBe('2026-02-25')
		expect(read('el 24 de diciembre gasté 80').day).toBe('2025-12-24')
		expect(read('el miércoles gasté 80').day).toBe('2026-03-11')
	})

	it('should tell the income from the expense', () => {
		expect(read('Me pagaron la quincena 11980 en la cuenta Nómina')).toEqual(
			jasmine.objectContaining({ amount: 11980, idCategory: 1, idAccount: 10 })
		)
		expect(read('gasté 100 en la quincena').idCategory).toBeNull()
	})

	it('should prefer the categories of the user', () => {
		expect(read('60 pesos café de la oficina').idCategory).toBe(6)
	})

	it('should recognize the lines of a bank by what they name first', () => {
		expect(findCategory('UBER GASOLINA', categories)).toBe(4)
		expect(findCategory('CAFETERIA Y GAS', categories)).toBe(3)
		expect(findCategory('SPEI 000123', categories)).toBeNull()
	})

	it('should leave empty what it cannot tell', () => {
		expect(read('algo raro')).toEqual({ amount: null, idCategory: null, idAccount: null, day: '2026-03-18', description: 'Algo raro' })
	})
})
