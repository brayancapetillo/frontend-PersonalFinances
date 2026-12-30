// - Interface's Imports
import { transactionListItem } from '@shared/interfaces/dtos/transaction/transactionListItem'
import { financesSnapshot } from '@shared/interfaces/offline/offline'

// - Util's Imports
import { createAccount, createCard } from '@testing/account'

/**
 * A transaction as the API lists it: an expense in food of 100 from the
 * account 1, with whatever the test needs to be different.
 *
 * @param {Partial<transactionListItem>} changes - What to change.
 * @returns {transactionListItem}
 */
export const createMovement = (changes: Partial<transactionListItem> = {}): transactionListItem => ({
	id: 1,
	amount: 100,
	transactionDate: new Date().toISOString(),
	concept: 'Despensa',
	description: '',
	idTransactionType: 1,
	thirdParties: false,
	createdAt: new Date().toISOString(),
	idCategory: 7,
	categoryName: 'Food',
	isOwnCategory: false,
	idCategoryType: 2,
	categoryTypeName: 'Expense',
	isIncome: false,
	movesBalance: true,
	installment: null,
	hasReceipt: false,
	idAccount: 1,
	accountName: 'Nómina',
	bankName: 'Banorte',
	...changes
})

/**
 * The finances of the user 1: a debit account with 1000, a card that owes 800
 * and one expense.
 *
 * @param {Partial<financesSnapshot>} changes - What to change.
 * @returns {financesSnapshot}
 */
export const createSnapshot = (changes: Partial<financesSnapshot> = {}): financesSnapshot => ({
	accounts: [createAccount(), createCard()],
	transactions: [createMovement()],
	transfers: [],
	categories: [
		{ id: 1, name: 'Salary', idCategoryType: 1, idUser: null },
		{ id: 7, name: 'Food', idCategoryType: 2, idUser: null }
	],
	categoryTypes: [
		{ id: 1, name: 'Income' },
		{ id: 2, name: 'Expense' }
	],
	accountTypes: [
		{ id: 1, name: 'Debit' },
		{ id: 2, name: 'Credit' }
	],
	transactionTypes: [{ id: 1, name: 'required' }],
	banks: [{ id: 1, name: 'Banorte' }],
	budgets: [],
	goals: [],
	jobs: [],
	answers: {},
	...changes
})
