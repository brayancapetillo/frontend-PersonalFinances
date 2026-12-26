// - Constant's Imports
import { EAccountType } from '@shared/constants/enums/accountType/enumAccountType'

// - Model's Imports
import { Account } from '@shared/models/account/account'

/**
 * A debit account of the user 1, with whatever the test needs to be different.
 *
 * @param {Partial<Account>} changes - What to change.
 * @returns {Account}
 */
export const createAccount = (changes: Partial<Account> = {}): Account => ({
	id: 1,
	idUser: 1,
	name: 'Nómina',
	idBank: 1,
	idAccountType: EAccountType.Debit,
	balance: 1000,
	accountNumber: '1234567890123456',
	createdAt: new Date(),
	updatedAt: new Date(),
	...changes
})

/**
 * A credit card of the user 1.
 *
 * @param {Partial<Account>} changes - What to change.
 * @returns {Account}
 */
export const createCard = (changes: Partial<Account> = {}): Account =>
	createAccount({ id: 2, name: 'Oro', idAccountType: EAccountType.Credit, balance: 0, creditUsed: 800, creditLimit: 2000, ...changes })
