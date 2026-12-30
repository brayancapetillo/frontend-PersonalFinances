/**
 * How a movement of a goal came to be: what it had when it was created, what
 * the user put in or took out, or what was left when it stopped following an
 * account.
 */
export type goalMovementKind = 'opening' | 'manual' | 'adjustment'

/** Money that went into a goal, or out of it. */
export interface goalMovement {
	/** Zero while the server has not given it one: until then it cannot be changed */
	id: number
	idGoal: number
	/** Negative when it is a withdrawal */
	amount: number
	/** Why; a withdrawal always says it */
	note: string
	kind: goalMovementKind
	/** Serialised as an ISO string over the wire */
	movementDate: string
	createdAt: string
}

/** Body of a movement of a goal, for a new one or to correct it. */
export interface saveGoalMovement {
	amount: number
	note: string
	movementDate: string
}

/** One goal as `GET /_api/v/goal` returns it. */
export interface goalItem {
	id: number
	idUser: number
	name: string
	targetAmount: number
	/** Sum of its movements, or the balance of the account it follows */
	currentAmount: number
	/** Serialised as an ISO string over the wire */
	targetDate: string
	/** Serialised as an ISO string over the wire */
	createdAt: string
	/** Account whose balance it follows; null when it has movements of its own */
	idAccount: number | null
	accountName: string | null
	/** Its own movements, the newest first */
	movements: goalMovement[]
}

/** Body of `POST /_api/v/goal`. */
export interface createGoal {
	name: string
	targetAmount: number
	/** What it starts with; not for one that follows an account */
	currentAmount?: number
	targetDate: string
	idAccount?: number | null
}

/** Body of `PUT /_api/v/goal/:id`. */
export interface updateGoal {
	name?: string
	targetAmount?: number
	targetDate?: string
	/** Null to go back to movements of its own */
	idAccount?: number | null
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
	/** The goal itself, for the windows that change it. */
	goal: goalItem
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

/** Which way the money of a goal moves. */
export type goalDirection = 'deposit' | 'withdrawal'

/** What the window of the movements of a goal needs to open. */
export interface goalMovementsData {
	goal: goalItem
	/** To register one movement and close; without it, all of them are listed. */
	direction?: goalDirection
}

/** A movement as the list of a goal shows it, its own or of the account it follows. */
export interface goalMovementRow {
	key: string
	date: string
	title: string
	amount: number
	/** The movement to change; undefined when it cannot be changed from here. */
	movement?: goalMovement
}
