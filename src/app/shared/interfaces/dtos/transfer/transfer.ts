/** What the user decides about a transfer, as `POST /_api/v/transfer` takes it. */
export interface saveTransfer {
	idFromAccount: number
	idToAccount: number
	amount: number
	transferDate: Date
	description: string
}

/** One row of `GET /_api/v/transfer`: money moved between two accounts of the user. */
export interface transferListItem {
	id: number
	idFromAccount: number
	fromAccountName: string
	idToAccount: number
	toAccountName: string
	amount: number
	/** Serialised as an ISO string over the wire */
	transferDate: string
	description: string
	/** True when it goes to a credit card */
	isCardPayment: boolean
	createdAt: string
}
