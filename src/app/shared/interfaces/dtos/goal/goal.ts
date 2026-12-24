/** One goal as `GET /_api/v/goal` returns it. */
export interface goalItem {
	id: number
	idUser: number
	name: string
	targetAmount: number
	currentAmount: number
	/** Serialised as an ISO string over the wire */
	targetDate: string
	/** Serialised as an ISO string over the wire */
	createdAt: string
}

/** Body of `POST /_api/v/goal`. */
export interface createGoal {
	name: string
	targetAmount: number
	currentAmount?: number
	targetDate: string
}

/** Body of `PUT /_api/v/goal/:id`. */
export interface updateGoal {
	name?: string
	targetAmount?: number
	currentAmount?: number
	targetDate?: string
}

/**
 * How a goal is doing.
 *
 * `atRisk` is not the same as being far from the target: a goal can be at 10%
 * and perfectly fine with eleven months to go, and at 80% and in trouble with
 * a week left. The state compares the saving against the time, not against the
 * target.
 */
export type goalState = 'achieved' | 'overdue' | 'atRisk' | 'onTrack'

/** A goal with everything the card needs already worked out. */
export interface goalCard {
	id: number
	name: string
	targetAmount: number
	currentAmount: number
	/** What is still missing, floored at zero. */
	remaining: number
	/** Share of the target already saved, as a percentage, capped at 100. */
	progress: number
	/** Share of the goal's own timeline already elapsed, as a percentage. */
	elapsed: number
	/** Whole days to the deadline, today included; zero once it has passed. */
	daysLeft: number
	/** Days since the deadline; zero while it is still ahead. */
	daysOverdue: number
	/** What has to be set aside each month to arrive on time. */
	requiredMonthly: number
	state: goalState
	targetDate: Date
}

/** The headline figures across every goal that is still open. */
export interface goalsSummary {
	/** Total saved across open goals. */
	saved: number
	/** Total still missing across open goals. */
	remaining: number
	/** Total targeted across open goals. */
	target: number
	/** Share of the combined target already saved, as a percentage. */
	progress: number
	/** What has to be set aside each month to meet every open goal on time. */
	requiredMonthly: number
	/** Goals still open. */
	active: number
	/** Goals already met. */
	achieved: number
	/** Goals behind their own pace, or already past their deadline. */
	atRisk: number
}
