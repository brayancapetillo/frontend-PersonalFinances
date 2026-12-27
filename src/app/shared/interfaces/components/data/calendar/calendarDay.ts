/** A type of category that had movement on a day, as the calendar shows it. */
export interface calendarMark {
	name: string
	/** CSS colour of the type. */
	color: string
}

/** What the calendar shows of a day. */
export interface calendarDay {
	/** The day, as `yyyy-MM-dd`. */
	start: string
	/** Short figure under the number of the day. */
	title: string
	/** Whether the day added money. */
	isPositive: boolean
	/** The types of category of the day, the ones with more money first. */
	marks: calendarMark[]
}
