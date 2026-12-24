import { transaction } from '@shared/models/transaction/transaction'

export type createTransactionPFDTO = Omit<transaction, 'id' | 'createdAt' | 'category' | 'account'>
