/** Where the user lives. Every part is optional on its own. */
export interface userAddress {
	/** Street and number */
	street: string | null
	neighborhood: string | null
	city: string | null
	state: string | null
	zipCode: string | null
}

/** One option of the sex field, as `GET /_api/v/user/sexes` returns it. */
export interface sexOption {
	id: number
	name: string
}

/** The signed in user as `GET /_api/v/user/profile` returns it. */
export interface userProfile extends userAddress {
	id: number
	email: string
	idSex: number
	/** Square picture as a data URL, null when the user has not chosen one */
	photo: string | null
	name: string
	lastName: string | null
	/** Serialised as an ISO string over the wire, at midnight UTC */
	birthday: string | null
	phone: string | null
	/** Whether signing in also asks for a code */
	twoFactorEnabled: boolean
	/** Serialised as an ISO string over the wire */
	createdAt: string
}

/** Body of `PUT /_api/v/user/profile`. Optional data travels as null. */
export interface updateProfile extends userAddress {
	idSex: number
	name: string
	lastName: string | null
	/** `yyyy-MM-dd` */
	birthday: string | null
	phone: string | null
}

/** Body of `PUT /_api/v/user/password`. */
export interface changePassword {
	currentPassword: string
	newPassword: string
}
