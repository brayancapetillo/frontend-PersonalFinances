import { Account } from '@shared/models/account/account'

export type registerAccountDTO = Pick<
	Account,
	'name' | 'idBank' | 'idAccountType' | 'balance' | 'accountNumber' | 'creditUsed' | 'creditLimit' | 'cutOffDate' | 'paymentDueDate'
>
