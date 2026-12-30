/** A movement as it goes to a file. */
export interface reportRow {
	date: Date
	concept: string
	note: string
	category: string
	account: string
	/** Negative when it is an expense; a transfer is neither. */
	amount: number
	kind: 'income' | 'expense' | 'transfer'
}

/** What a file of movements says. */
export interface movementReport {
	title: string
	/** What was filtered, if anything. */
	detail: string
	/** Without the extension. */
	fileName: string
	rows: reportRow[]
	income: number
	expense: number
	net: number
}
