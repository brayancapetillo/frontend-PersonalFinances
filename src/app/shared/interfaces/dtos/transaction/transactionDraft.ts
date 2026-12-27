/** What is known about a transaction before the user confirms it. Null is what is missing. */
export interface transactionDraft {
	amount: number | null
	idCategory: number | null
	idAccount: number | null
	date: Date
	description: string
}
