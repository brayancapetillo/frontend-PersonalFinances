// -Interface's Imports
import { userSummaryDTO } from '@shared/interfaces/dtos/user/userSummary.dto'

// -Model's Imports
import { UserPF } from '@shared/models/user/userPF'

/** What signing up answers. */
export interface signUpResultDTO extends userSummaryDTO {
	/** Whether the email with the link went out */
	emailSent: boolean
}

export type signUpDTO = Omit<UserPF, 'id' | 'verify' | 'createdAt' | 'updatedAt'>
