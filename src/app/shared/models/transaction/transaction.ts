// -Model's Imports
import { Account } from '@shared/models/account/account'
import { category } from '@shared/models/category/category'

export interface transaction {
	readonly id: number
	idCategory: number
	idAccount: number
	amount: number
	transactionDate: Date
	idTransactionType: number
	thirdParties: boolean
	/** What it was spent on: what the analysis adds up inside a category. */
	concept: string
	/** Free note. */
	description: string
	createdAt: Date
	category?: category
	account?: Account
}

export type propertyTransaction = keyof transaction
