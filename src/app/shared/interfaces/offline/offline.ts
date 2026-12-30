// - Interface's Imports
import { budgetListItem } from '@shared/interfaces/dtos/budget/budget'
import { goalItem } from '@shared/interfaces/dtos/goal/goal'
import { scheduledJob } from '@shared/interfaces/dtos/scheduledJob/scheduledJob'
import { transactionListItem } from '@shared/interfaces/dtos/transaction/transactionListItem'
import { transferListItem } from '@shared/interfaces/dtos/transfer/transfer'

// - Model's Imports
import { Account } from '@shared/models/account/account'
import { AccountType } from '@shared/models/accountType/accountType'
import { Bank } from '@shared/models/bank/bank'
import { category } from '@shared/models/category/category'
import { categoryType } from '@shared/models/categoryType/categoryType'
import { transactionType } from '@shared/models/transactionType/transactionType'

/**
 * Copy of the finances of the user, as the API gives them: the catalogues are
 * still in English, and the dates are text.
 */
export interface financesSnapshot {
	accounts: Account[]
	transactions: transactionListItem[]
	transfers: transferListItem[]
	categories: category[]
	categoryTypes: categoryType[]
	accountTypes: AccountType[]
	transactionTypes: transactionType[]
	banks: Bank[]
	budgets: budgetListItem[]
	goals: goalItem[]
	jobs: scheduledJob[]
	/** Answers that are only repeated, by their path. */
	answers: Record<string, unknown>
}

/** Ways to change something. */
export type changeMethod = 'POST' | 'PUT' | 'DELETE'

/** A change made without connection. */
export interface pendingOperation {
	/** Identifies it, so the server registers it once however many times it arrives. */
	key: string
	method: changeMethod
	/** Path in the API, without its address: `transaction/3`. */
	path: string
	body: Record<string, unknown> | null
	/** Identifier of what it creates until the server gives it one; always negative. */
	temporaryId?: number
	/** When it was made, as an ISO string. */
	madeAt: string
	title: string
	detail: string
	/** Times the server failed with it. */
	attempts: number
	/** Why the server did not accept it. */
	refusal?: string
	/** Whether it may have been registered without this device finding out. */
	isUncertain?: boolean
}

/** How this device is with the server. */
export interface syncStatus {
	isOnline: boolean
	isSyncing: boolean
	/** Changes on their way. */
	pending: pendingOperation[]
	/** Changes the server did not accept. */
	refused: pendingOperation[]
	/** When the copy was taken, as an ISO string; null while there is none. */
	takenAt: string | null
}
