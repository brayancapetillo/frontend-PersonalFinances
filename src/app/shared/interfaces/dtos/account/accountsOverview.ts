// - Model's Imports
import { Account } from '@shared/models/account/account'

// - Interface's Imports
import { transactionListItem } from '@shared/interfaces/dtos/transaction/transactionListItem'

/**
 * One slice of the "where is the money standing" split: debit, cash,
 * vouchers and what is owed on the cards.
 */
export interface wealthSlice {
	key: string
	label: string
	amount: number
	/** Share of the gross assets, 0-100 */
	share: number
	/**
	 * Literal Tailwind class for the bar. Kept as a finished class name rather
	 * than a colour token so Tailwind's scanner sees the whole utility.
	 */
	colorClass: string
}

/** The two responses the accounts screen is built from. */
export interface accountsPayload {
	accounts: Account[]
	history: transactionListItem[]
}
