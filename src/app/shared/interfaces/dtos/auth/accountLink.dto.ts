/** What the page that confirms an email is told by the page before it. */
export interface verifyEmailState {
	email: string
	/** Whether the email went out */
	isSent: boolean
}

/** Body of `POST /_api/v/auth/resetPassword`. */
export interface resetPasswordDTO {
	/** Comes in the address of the link */
	token: string
	password: string
}
