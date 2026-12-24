// - Model's Imports
import { Account } from '@shared/models/account/account'
import { category } from '@shared/models/category/category'

// - Interface's Imports
import { transactionListItem } from '@shared/interfaces/dtos/transaction/transactionListItem'

/** Which side of the ledger is being shown. */
export type transactionDirection = 'all' | 'income' | 'expense'

/**
 * Everything narrowing the ledger right now.
 *
 * All of it is applied in the browser over the period already fetched: the
 * API filters by date only, so anything finer would cost a round trip for a
 * list that is already in memory.
 */
export interface ledgerFilters {
	/** Free text, matched against description, category and account. */
	search: string
	/** Account to restrict to, or null for every account. */
	idAccount: number | null
	/** Category to restrict to, or null for every category. */
	idCategory: number | null
	direction: transactionDirection
	/** Single day to restrict to, set by clicking the calendar. */
	day: Date | null
}

/** Totals over whatever the filters left visible, not over the whole period. */
export interface ledgerTotals {
	income: number
	expense: number
	/** Income less expense: positive means the period added money. */
	net: number
	/** How many movements are being shown. */
	count: number
}

/** The three responses the screen loads together. */
export interface ledgerPayload {
	movements: transactionListItem[]
	accounts: Account[]
	categories: category[]
}
