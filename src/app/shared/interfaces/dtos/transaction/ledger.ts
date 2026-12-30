// - Model's Imports
import { Account } from '@shared/models/account/account'
import { category } from '@shared/models/category/category'

// - Interface's Imports
import { transactionListItem } from '@shared/interfaces/dtos/transaction/transactionListItem'
import { transferListItem } from '@shared/interfaces/dtos/transfer/transfer'

/** Which side of the ledger is being shown. */
export type transactionDirection = 'all' | 'income' | 'expense' | 'transfer'

/** One row of the ledger: a transaction, or a transfer between own accounts. */
export type ledgerEntry = { kind: 'transaction'; item: transactionListItem; date: Date } | { kind: 'transfer'; item: transferListItem; date: Date }

/**
 * Everything narrowing the ledger right now.
 *
 * All of it is applied in the browser over the period already fetched: the
 * API filters by date only, so anything finer would cost a round trip for a
 * list that is already in memory.
 */
export interface ledgerFilters {
	/** Free text, matched against concept, note, category and account. */
	search: string
	/** Account to restrict to, or null for every account. */
	idAccount: number | null
	/** Category to restrict to, or null for every category. */
	idCategory: number | null
	/** Concept to restrict to, set by the analysis; empty for the ones without any, null for every one. */
	concept: string | null
	direction: transactionDirection
	/** Single day to restrict to, set by clicking the calendar. */
	day: Date | null
}

/** Totals over whatever the filters left visible, not over the whole period. Transfers only add to the count. */
export interface ledgerTotals {
	income: number
	expense: number
	/** Income less expense: positive means the period added money. */
	net: number
	/** How many movements are being shown. */
	count: number
}

/** The responses the screen loads together. */
export interface ledgerPayload {
	movements: transactionListItem[]
	transfers: transferListItem[]
	accounts: Account[]
	categories: category[]
}
