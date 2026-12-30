/**
 * One row of `GET /_api/v/transaction`, already flattened by the API: the
 * category, its type and the account's bank come resolved, so the table needs
 * no further lookups.
 */
export interface transactionListItem {
	id: number
	amount: number
	/** Serialised as an ISO string over the wire */
	transactionDate: string
	/** What it was spent on; empty when nobody said. */
	concept: string
	/** Free note, or the text of the bank. */
	description: string
	idTransactionType: number
	thirdParties: boolean
	createdAt: string
	idCategory: number
	categoryName: string
	/** True when the user created the category: it reads as they wrote it, in any language */
	isOwnCategory: boolean
	idCategoryType: number
	categoryTypeName: string
	/** True when the movement adds money, derived from the category type */
	isIncome: boolean
	/** False for the ones registered before balances followed the movements */
	movesBalance: boolean
	idAccount: number
	accountName: string
	bankName: string
	/** Which payment it is of a purchase in installments; null in the rest. */
	installment: { number: number; months: number } | null
	hasReceipt: boolean
}
