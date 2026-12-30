// - Interface's Imports
import { budgetOverview } from '@shared/interfaces/dtos/budget/budget'
import { balanceProjection } from '@shared/interfaces/dtos/dashboard/balanceProjection'
import { dashboardSummary } from '@shared/interfaces/dtos/dashboard/dashboardSummary'
import { goalItem } from '@shared/interfaces/dtos/goal/goal'
import { scheduledJob } from '@shared/interfaces/dtos/scheduledJob/scheduledJob'
import { transactionListItem } from '@shared/interfaces/dtos/transaction/transactionListItem'
import { conceptUse } from '@shared/interfaces/dtos/transaction/concept'
import { changeMethod, financesSnapshot } from '@shared/interfaces/offline/offline'

// - Util's Imports
import { createMovement, createSnapshot } from '@testing/snapshot'
import { answerFrom, canAnswer } from './answers'
import { applyChange, canChange, ChangeRefusal } from './changes'
import { describeChange } from './describeChange'

describe('finances without the server', () => {
	let snapshot: financesSnapshot

	const NEW: number = -1
	const at = (year: number, month: number, day: number): string => new Date(year, month, day, 12).toISOString()
	const change = (method: changeMethod, path: string, body: Record<string, unknown> | null = null, id: number = NEW): void => {
		snapshot = applyChange(snapshot, { method, path, body, madeAt: at(2026, 11, 29) }, 1, id).snapshot
	}
	const refusal = (method: changeMethod, path: string, body: Record<string, unknown> | null = null): string => {
		try {
			change(method, path, body)
		} catch (error: unknown) {
			if (error instanceof ChangeRefusal) return error.message
		}

		return ''
	}
	/** Balance of the debit account and debt of the card. */
	const amounts = (): (number | undefined)[] => [snapshot.accounts[0].balance, snapshot.accounts[1].creditUsed]
	const expense = (changes: Record<string, unknown> = {}): Record<string, unknown> => ({
		idAccount: 1,
		idCategory: 7,
		idTransactionType: 1,
		amount: 50.1,
		transactionDate: new Date().toISOString(),
		thirdParties: false,
		concept: 'Tacos',
		description: '',
		...changes
	})

	beforeEach(() => (snapshot = createSnapshot()))

	it('should move the balances with every movement, the same as the server', () => {
		change('POST', 'transaction', expense())
		expect(amounts()).toEqual([949.9, 800])

		change('PUT', 'transaction/-1', expense({ idAccount: 2 }))
		expect(amounts()).toEqual([1000, 850.1])

		change('PUT', 'transaction/-1', expense({ idCategory: 1 }))
		expect(amounts()).toEqual([1050.1, 800])

		change('DELETE', 'transaction/-1')
		expect(amounts()).toEqual([1000, 800])

		change('POST', 'transfer', { idFromAccount: 1, idToAccount: 2, amount: 300, transferDate: at(2026, 11, 29), description: '' })
		expect(amounts()).toEqual([700, 500])
		expect(snapshot.transfers[0]).toEqual(jasmine.objectContaining({ fromAccountName: 'Nómina', toAccountName: 'Oro', isCardPayment: true }))

		change('DELETE', 'transfer/-1')
		expect(amounts()).toEqual([1000, 800])
	})

	it('should not touch the balance with the movements from before balances followed them', () => {
		snapshot = createSnapshot({ transactions: [createMovement({ movesBalance: false })] })
		change('DELETE', 'transaction/1')

		expect(amounts()).toEqual([1000, 800])
	})

	it('should leave the copy it starts from as it was', () => {
		const before: string = JSON.stringify(snapshot)
		applyChange(snapshot, { method: 'POST', path: 'transaction', body: expense(), madeAt: at(2026, 11, 29) }, 1, NEW)

		expect(JSON.stringify(snapshot)).toBe(before)
	})

	it('should refuse what the server would refuse, with its same words', () => {
		const goal = { name: 'Viaje', targetAmount: 100, targetDate: at(2030, 0, 1) }
		change('POST', 'goal', goal, -2)
		change('POST', 'budget', { idCategory: 7, amount: 500, startDate: at(2026, 11, 1), endDate: at(2026, 11, 31) }, -3)

		expect(refusal('DELETE', 'account/1')).toBe('the account has movements')
		expect(refusal('PUT', 'account/2', { accountNumber: '1234567890123456', name: 'x' })).toBe('account number is already registered')
		expect(refusal('POST', 'transaction', expense({ idAccount: 99 }))).toBe('account not found')
		expect(refusal('DELETE', 'category/7')).toBe('the category is in use')
		expect(refusal('POST', 'goal', goal)).toBe('a goal with that name already exists')
		expect(refusal('POST', 'goal/-2/contribution', { amount: 101 })).toBe('the contribution exceeds the target amount')
		expect(refusal('POST', 'budget', { idCategory: 7, amount: 1, startDate: at(2026, 11, 15), endDate: at(2027, 0, 15) })).toBe(
			'category is already budgeted for that period'
		)
	})

	/** What the only goal holds, and its movements. */
	const goal = (): unknown[] => {
		const [{ currentAmount, movements, accountName }] = answerFrom('goal', {}, snapshot) as goalItem[]

		return [currentAmount, movements.map(({ amount }) => amount), accountName]
	}

	it('should keep the movements of a goal, and what they add up to', () => {
		change('POST', 'goal', { name: 'Viaje', targetAmount: 1000, currentAmount: 300, targetDate: at(2030, 0, 1) }, -2)
		change('POST', 'goal/-2/contribution', { amount: 200, note: '', movementDate: at(2026, 11, 1) }, -3)
		change('POST', 'goal/-2/contribution', { amount: -50, note: 'Una llanta', movementDate: at(2026, 11, 29) }, -4)
		expect(goal()).toEqual([450, [-50, 300, 200], null])

		change('PUT', 'goal/-2/contribution/-4', { amount: -400, note: 'Cuatro llantas' })
		expect(goal()).toEqual([100, [-400, 300, 200], null])
		expect(refusal('DELETE', 'goal/-2/contribution/-3')).toBe('the goal cannot hold a negative balance')
		expect(refusal('DELETE', 'goal/-2/contribution/99')).toBe('goal movement not found')

		change('DELETE', 'goal/-2/contribution/-4')
		expect(goal()).toEqual([500, [300, 200], null])
	})

	it('should make a goal follow its account, and leave it what it had', () => {
		change('POST', 'goal', { name: 'Casa', targetAmount: 5000, targetDate: at(2030, 0, 1), idAccount: 1 }, -2)
		change('POST', 'transaction', expense())
		expect(goal()).toEqual([949.9, [], 'Nómina'])
		expect(refusal('POST', 'goal/-2/contribution', { amount: 1 })).toBe('the goal follows an account')

		change('PUT', 'goal/-2', { idAccount: null })
		change('DELETE', 'transaction/-1')
		expect(goal()).toEqual([949.9, [949.9], null])
	})

	it('should let the accounts without a number be as many as needed', () => {
		const cash = { name: 'Cartera', idBank: 17, idAccountType: 3, balance: 10, accountNumber: null }
		change('POST', 'account', cash, -2)

		expect(refusal('POST', 'account', { ...cash, name: 'Alcancía' })).toBe('')
	})

	it('should archive an account only while nothing is scheduled in it', () => {
		const job = {
			idAccount: 2,
			idCategory: 7,
			idTransactionType: 1,
			name: 'Luz',
			amount: 10,
			frequency: 'monthly',
			dayOfMonth: 5,
			startDate: '2026-01-01'
		}
		change('POST', 'scheduledJob', { ...job, advanceWeekend: false })
		expect(refusal('PUT', 'account/2', { isArchived: true })).toBe('the account has scheduled movements')

		change('PUT', 'scheduledJob/-1/active', { isActive: false })
		change('PUT', 'account/2', { isArchived: true })
		expect(snapshot.accounts[1].isArchived).toBeTrue()
	})

	it('should carry a new name to everything that shows it', () => {
		change('PUT', 'account/1', { name: 'Ahorro' })
		change('POST', 'category', { name: 'Gatos', idCategoryType: 2 }, -5)
		change('POST', 'transaction', expense({ idCategory: -5 }))
		change('PUT', 'category/-5', { name: 'Mascotas', idCategoryType: 2 })

		expect(snapshot.transactions.map(({ accountName }) => accountName)).toEqual(['Ahorro', 'Ahorro'])
		expect(snapshot.transactions[0]).toEqual(jasmine.objectContaining({ categoryName: 'Mascotas', isOwnCategory: true }))
	})

	it('should work out the summary of a month', () => {
		const list: transactionListItem[] = [
			createMovement({ id: 1, amount: 100.1, transactionDate: at(2026, 11, 3) }),
			createMovement({ id: 2, amount: 50.2, transactionDate: at(2026, 11, 31) }),
			createMovement({ id: 3, amount: 900, isIncome: true, idCategory: 1, transactionDate: at(2026, 11, 15) }),
			createMovement({ id: 4, amount: 70, transactionDate: at(2026, 10, 30) }),
			createMovement({ id: 5, amount: 10, transactionDate: at(2026, 6, 1) })
		]
		const range = { from: new Date(2026, 11, 1).toISOString(), to: new Date(2026, 11, 31, 23, 59, 59, 999).toISOString() }
		const { totals, byCategory, flow } = answerFrom('summary', range, createSnapshot({ transactions: list })) as dashboardSummary

		expect(totals).toEqual({ income: 900, expense: 150.3, net: 749.7, previousIncome: 0, previousExpense: 70 })
		expect(byCategory).toEqual([{ idCategory: 7, name: 'Food', isOwnCategory: false, idCategoryType: 2, amount: 150.3 }])
		expect(flow.map(({ month, expense: spent }) => [month, spent])).toEqual([
			['2026-07', 10],
			['2026-08', 0],
			['2026-09', 0],
			['2026-10', 0],
			['2026-11', 70],
			['2026-12', 150.3]
		])
	})

	it('should charge the expenses to the budgets, and suggest the rest', () => {
		snapshot = createSnapshot({
			transactions: [createMovement({ transactionDate: at(2026, 11, 3) }), createMovement({ id: 2, amount: 90, transactionDate: at(2026, 9, 3) })]
		})
		const range = { from: new Date(2026, 11, 1).toISOString(), to: new Date(2026, 11, 31).toISOString() }
		const without = answerFrom('budget', range, snapshot) as budgetOverview
		expect(without.unbudgeted).toEqual([jasmine.objectContaining({ idCategory: 7, spent: 100, suggested: 30 })])

		change('POST', 'budget', { idCategory: 7, amount: 500, startDate: range.from, endDate: range.to })
		const { budgets, unbudgeted } = answerFrom('budget', range, snapshot) as budgetOverview
		expect(budgets).toEqual([jasmine.objectContaining({ id: NEW, categoryName: 'Food', amount: 500, spent: 100 })])
		expect(unbudgeted).toEqual([])
	})

	it('should project the month without the archived accounts', () => {
		jasmine.clock().install()
		try {
			jasmine.clock().mockDate(new Date(2026, 11, 20, 12))
			const job = { idAccount: 1, isActive: true, frequency: 'semimonthly', dayOfMonth: null, startDate: '2026-01-01', advanceWeekend: false }
			snapshot = createSnapshot({
				jobs: [
					{ ...job, id: 1, name: 'Nómina', amount: 500, isIncome: true, upcoming: ['2026-12-31'] },
					{ ...job, id: 2, name: 'Renta', amount: 1200, isIncome: false, frequency: 'monthly', dayOfMonth: 25, upcoming: ['2026-12-25'] }
				] as scheduledJob[]
			})
			const { until, balance, projected, lowest } = answerFrom('summary/projection', {}, snapshot) as balanceProjection
			expect({ until, balance, projected, lowest }).toEqual({
				until: '2026-12-31',
				balance: 1000,
				projected: 300,
				lowest: { day: '2026-12-25', balance: -200 }
			})

			snapshot.accounts[0].isArchived = true
			expect((answerFrom('summary/projection', {}, snapshot) as balanceProjection).balance).toBe(0)
		} finally {
			jasmine.clock().uninstall()
		}
	})

	it('should list like the server: by date, within the range and up to a limit', () => {
		snapshot = createSnapshot({ transactions: [1, 2, 3].map((day) => createMovement({ id: day, transactionDate: at(2026, 11, day) })) })
		const ids = (filters: Record<string, string>): number[] =>
			(answerFrom('transaction', filters, snapshot) as transactionListItem[]).map(({ id }) => id)

		expect(ids({ limit: '2' })).toEqual([3, 2])
		expect(ids({ order: 'asc' })).toEqual([1, 2, 3])
		expect(ids({ from: at(2026, 11, 2), to: at(2026, 11, 2) })).toEqual([2])
	})

	it('should know what needs the server', () => {
		expect(['user/1/accounts', 'transaction', 'user/profile'].every(canAnswer)).toBeTrue()
		expect(['transaction/3/receipt', 'nothing'].some(canAnswer)).toBeFalse()
		expect(canChange('PUT', 'transaction/-3/receipt')).toBeTrue()
		expect(canChange('POST', 'installmentPlan') || canChange('PUT', 'user/password') || canChange('POST', 'transaction/import')).toBeFalse()
	})

	it('should offer the concepts written with the server off', () => {
		change('POST', 'transaction', expense({ concept: ' tacos ' }))
		change('POST', 'transaction', expense())

		expect(canAnswer('transaction/concept')).toBeTrue()
		const concepts = answerFrom('transaction/concept', {}, snapshot) as conceptUse[]
		expect(concepts.map(({ concept, uses }) => [concept, uses])).toContain(['Tacos', 2])
		// It touches every month, and this device does not have them all
		expect(canChange('PUT', 'transaction/concept')).toBeFalse()
	})

	it('should describe a change in words', () => {
		const of = (method: changeMethod, path: string, body: Record<string, unknown> | null): string[] => {
			const { title, detail } = describeChange({ method, path, body }, snapshot)

			return [title, detail]
		}

		expect(of('POST', 'transaction', expense())).toEqual(['Movimiento nuevo', 'Tacos · $50.10'])
		expect(of('POST', 'transaction', expense({ concept: '' }))).toEqual(['Movimiento nuevo', 'Comida · $50.10'])
		expect(of('DELETE', 'transaction/1', null)).toEqual(['Movimiento eliminado', 'Despensa · $100.00'])
		expect(of('POST', 'transfer', { idFromAccount: 1, idToAccount: 2, amount: 5 })).toEqual(['Transferencia nueva', 'Nómina → Oro · $5.00'])
		expect(of('PUT', 'account/2', { isArchived: true })).toEqual(['Cuenta editada', 'Oro'])
	})
})
