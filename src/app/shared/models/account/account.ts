// -Model's Imports
import { AccountType } from '@shared/models/accountType/accountType'
import { Bank } from '@shared/models/bank/bank'

export interface Account {
	readonly id: number
	idUser: number
	name: string
	idBank: number
	idAccountType: number
	balance: number
	/** Null for cash, and for the vouchers whose card has none */
	accountNumber: string | null
	creditUsed?: number
	creditLimit?: number
	cutOffDate?: Date
	paymentDueDate?: Date
	createdAt: Date
	updatedAt: Date
	bank?: Bank
	accountType?: AccountType
	/** Put away: its movements still count, but it is no longer offered or added up */
	isArchived?: boolean
}
