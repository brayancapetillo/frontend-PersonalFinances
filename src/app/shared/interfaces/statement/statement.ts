/** Meaning a column of a bank statement can have. */
export type statementField = 'day' | 'description' | 'amount' | 'charge' | 'deposit'

/** Column where each thing is; -1 when the statement does not have it. */
export type statementColumns = Record<statementField, number>

/** What was understood of a file before the user confirms it. */
export interface statementGuess {
	/** Names of the columns, as the file has them. */
	headers: string[]
	/** Lines below the names. */
	rows: string[][]
	columns: statementColumns
}
