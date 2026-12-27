/** A scheduled movement still to come this month. */
export interface projectedMovement {
	/** Calendar day, as `yyyy-MM-dd`. */
	day: string
	name: string
	/** Negative when it takes money. */
	amount: number
	/** Money in debit and cash once it happens. */
	balance: number
}

/** How much money there will be at the end of the month. */
export interface balanceProjection {
	/** Last day of the month, as `yyyy-MM-dd`. */
	until: string
	balance: number
	projected: number
	/** The least there will be on the way; null when it never goes below today. */
	lowest: { day: string; balance: number } | null
	/** What the scheduled movements will charge to credit cards. */
	cardCharges: number
	movements: projectedMovement[]
}
