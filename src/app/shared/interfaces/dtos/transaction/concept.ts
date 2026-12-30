/** A concept the user has given to the movements of a category. */
export interface conceptUse {
	idCategory: number
	/** As it is written most of the times. */
	concept: string
	/** How many movements have it, of any month. */
	uses: number
	/** Serialised as an ISO string over the wire. */
	lastUsed: string
}

/** One or several concepts of a category that get the same name. */
export interface renameConcept {
	idCategory: number
	concepts: string[]
	concept: string
}
