// - Interface's Imports
import { registerAccountDTO } from '@shared/interfaces/dtos/account/registerAccountDTO'

/** What changes of an account. Its type cannot: what its movements did depends on it. */
export type updateAccountDTO = Partial<Omit<registerAccountDTO, 'idAccountType'>> & { isArchived?: boolean }
