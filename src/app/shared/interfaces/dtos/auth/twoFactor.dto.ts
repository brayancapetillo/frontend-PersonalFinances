/** What signing in answers when the password was right and a code is still missing. */
export interface twoFactorChallengeDTO {
	/** Proves for a few minutes that the password was right */
	twoFactorToken: string
}

/** Body of `POST /_api/v/auth/signInTwoFactor`. */
export interface signInTwoFactorDTO extends twoFactorChallengeDTO {
	/** Six digits of the app, or a recovery code */
	code: string
}

/** What the page that asks for the code is told by the sign in screen. */
export interface twoFactorState extends twoFactorChallengeDTO {
	/** Whether the session will outlive the browser */
	isRemembered: boolean
}

/** What is needed to add the account to an authenticator app. */
export interface twoFactorSetup {
	/** For whoever cannot read the QR code */
	secret: string
	/** Picture as a data URL */
	qrCode: string
}

/** Body of `POST /_api/v/twoFactor/disable`. */
export interface disableTwoFactor {
	password: string
	code: string
}
