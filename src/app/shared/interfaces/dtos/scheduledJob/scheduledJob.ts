/** How often a job repeats. `semimonthly` is the 15th and the last day of the month, like a payroll. */
export type jobFrequency = 'semimonthly' | 'weekly' | 'biweekly' | 'monthly'

/** What the user decides about a job. */
export interface saveScheduledJob {
	idAccount: number
	idCategory: number
	idTransactionType: number
	name: string
	amount: number
	frequency: jobFrequency
	/** Only for a monthly job; past the end of a month it means its last day. */
	dayOfMonth: number | null
	/** As `yyyy-MM-dd`. */
	startDate: string
	/** Whether a Saturday or a Sunday is moved to the Friday before. */
	advanceWeekend: boolean
}

/** A movement that registers itself. Its dates are calendar days, as `yyyy-MM-dd`. */
export interface scheduledJob extends saveScheduledJob {
	id: number
	accountName: string
	categoryName: string
	/** True when the user created the category: it reads as they wrote it, in any language */
	isOwnCategory: boolean
	/** Its type, which is what gives it a colour */
	idCategoryType: number
	isIncome: boolean
	isActive: boolean
	lastRunDate: string | null
	/** Next days it will run; empty while it is paused. */
	upcoming: string[]
}
