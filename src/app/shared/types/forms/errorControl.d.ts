export interface ErrorDetails {
	title: string
	errors: Record<string, string>
}
type ErrorMessages = Record<'email' | 'password' | 'confirmPassword' | 'userName' | recordAccount, ErrorDetails>

type recordAccount =
	| 'nameAccount'
	| 'bank'
	| 'accountType'
	| 'numberCard'
	| 'balance'
	| 'creditUsed'
	| 'creditLimit'
	| 'cutOffDate'
	| 'paymentDueDate'
	| 'amount'
	| 'categoryType'
	| 'category'
	| 'account'
	| 'transactionDate'
	| 'TransactionType'
	| 'thirdParties'
	| 'concept'
	| 'description'

type controlSelector = keyof ErrorMessages
