/** A line of a bank statement. The amount carries the sign: what left the account is negative. */
export interface statementLine {
	/** Calendar day, as `yyyy-MM-dd`. */
	day: string
	amount: number
	description: string
}

/** What the server knows about a line before importing it. */
export interface statementHint {
	/** Whether the account already has a movement like it. */
	isDuplicate: boolean
	/** Category given to the same description before. */
	idCategory: number | null
	/** Concept it had then; empty when it had none. */
	concept: string
}

/** A line as it is imported: its category says whether it adds or takes money. */
export interface importLine extends statementLine {
	concept: string
	idCategory: number
}

export interface importTransactions {
	idAccount: number
	idTransactionType: number
	/** False when the balance of the account already has them. */
	movesBalance: boolean
	lines: importLine[]
}
