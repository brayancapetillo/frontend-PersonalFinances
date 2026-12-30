// - Interface's Imports
import { periodRange } from '@shared/interfaces/dtos/dashboard/dashboardSummary'

// - Model's Imports
import { category } from '@shared/models/category/category'

/** One budget as `GET /_api/v/budget` returns it, with its consumption. */
export interface budgetListItem {
	id: number
	idCategory: number
	categoryName: string
	/** True when the user created the category: it reads as they wrote it, in any language */
	isOwnCategory: boolean
	/** Its type, which is what gives it a colour */
	idCategoryType: number
	amount: number
	spent: number
	/** Serialised as an ISO string over the wire */
	startDate: string
	/** Serialised as an ISO string over the wire */
	endDate: string
}

/**
 * A category being spent on with no budget covering it.
 *
 * `suggested` is the average monthly spend of the preceding months, so the
 * screen can offer an amount instead of asking the user to invent one.
 */
export interface unbudgetedCategory {
	idCategory: number
	categoryName: string
	/** True when the user created the category: it reads as they wrote it, in any language */
	isOwnCategory: boolean
	/** Its type, which is what gives it a colour */
	idCategoryType: number
	spent: number
	suggested: number
}

/** The whole response of `GET /_api/v/budget`. */
export interface budgetOverview {
	budgets: budgetListItem[]
	unbudgeted: unbudgetedCategory[]
}

/** Body of `POST /_api/v/budget`. */
export interface createBudget {
	idCategory: number
	amount: number
	startDate: string
	endDate: string
}

/** Body of `PUT /_api/v/budget/:id`. */
export interface updateBudget {
	amount?: number
	startDate?: string
	endDate?: string
}

/**
 * How a budget is doing.
 *
 * `onTrack` is deliberately separate from `warning`: a category can be at 90%
 * of its amount and still be fine on the last day of the month, and at 40% and
 * already in trouble on the third. The state answers how much is left, the
 * pace answers whether that is a problem.
 */
export type budgetState = 'onTrack' | 'warning' | 'exceeded'

/** A budget with everything the card needs already worked out. */
export interface budgetCard {
	id: number
	idCategory: number
	categoryName: string
	/** True when the user created the category: it reads as they wrote it, in any language */
	isOwnCategory: boolean
	/** Its type, which is what gives it a colour */
	idCategoryType: number
	amount: number
	spent: number
	/** What is left, floored at zero. */
	remaining: number
	/** How much was spent past the amount; zero when inside it. */
	overspent: number
	/** Share of the amount already used, as a percentage, uncapped. */
	usage: number
	/** `usage` clamped to 100, for the width of the meter. */
	usageBar: number
	state: budgetState
	/** What can still be spent per day for the rest of the period. */
	dailyAllowance: number
}

/** The headline figures of the period. */
export interface budgetPace {
	budgeted: number
	spent: number
	/** Budgeted less spent; negative when the plan was exceeded. */
	available: number
	/** Share of the plan already used, as a percentage, uncapped. */
	usage: number
	/** `usage` clamped to 100, for the width of the meter. */
	usageBar: number
	/** Share of the period already elapsed, as a percentage. */
	elapsed: number
	/** Whole days left in the period, today included. */
	daysLeft: number
	/** What can still be spent per day without breaking the plan. */
	dailyAllowance: number
	/** How the spending compares with the time elapsed. */
	verdict: budgetVerdict
}

/** Reading of the pace, in plain terms. */
export type budgetVerdict = 'noPlan' | 'exceeded' | 'overspending' | 'onPace' | 'under'

/** The three responses the screen loads together. */
export interface budgetPayload {
	overview: budgetOverview
	categories: category[]
}

/** What the form of a budget needs to open. */
export interface budgetDialogData {
	/** Month it applies to. */
	period: periodRange
	/** Expense categories without a budget in that month. */
	categories: category[]
	/** Budget to correct; undefined for a new one. */
	budget?: budgetCard
}
