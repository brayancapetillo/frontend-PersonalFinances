// -Model's Imports
import { UserPF } from '@shared/models/user/userPF'

export type signInDTO = Pick<UserPF, 'email' | 'password'> & {
	/** Whether the session outlives the browser */
	remember: boolean
}

export type signInSummary = Pick<UserPF, 'id' | 'name'>
