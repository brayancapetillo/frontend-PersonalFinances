// - FontAwesome Imports
import { IconDefinition } from '@fortawesome/free-solid-svg-icons'

// - Model's Imports
import { Account } from '@shared/models/account/account'

// - Type's Imports
import { AccountDetails } from '@shared/types/global/account/accountTypeType'

/**
 * Date range the dashboard is currently showing.
 * Every figure on the screen is scoped to this range.
 */
export interface periodRange {
	/** First day of the period, at 00:00:00.000 */
	from: Date
	/** Last day of the period, at 23:59:59.999 */
	to: Date
	/** Label for the period selector, e.g. 'diciembre 2026' */
	label: string
}

/**
 * Income and expense totals for a period, plus the previous period so the
 * KPI tiles can show a comparison instead of a hardcoded percentage.
 */
export interface periodTotals {
	income: number
	expense: number
	/** income - expense */
	net: number
	previousIncome: number
	previousExpense: number
}

/** One row of the "expenses by category" block. */
export interface categoryExpense {
	idCategory: number
	name: string
	/** True when the user created the category: it reads as they wrote it, in any language */
	isOwnCategory: boolean
	/** Its type, which is what gives it a colour */
	idCategoryType: number
	amount: number
}

/**
 * One month of the income versus expense series.
 *
 * `month` arrives as YYYY-MM rather than as a finished label: the API has no
 * idea which locale the user reads in, so the screen formats it.
 */
export interface monthlyFlowPoint {
	month: string
	income: number
	expense: number
}

/** Everything the dashboard needs that cannot be derived from the accounts. */
export interface dashboardSummary {
	totals: periodTotals
	byCategory: categoryExpense[]
	flow: monthlyFlowPoint[]
}

/**
 * Credit card state for one account. Every field here is derived from the
 * account itself (`creditUsed`, `creditLimit`, `cutOffDate`, `paymentDueDate`),
 * so it needs no extra endpoint.
 */
export interface creditCardStatus {
	account: Account
	name: string
	bankName: string
	/** Bank artwork, so the payment card can carry the same logo as the plastic */
	details: AccountDetails
	used: number
	limit: number
	/** limit - used, never below zero */
	available: number
	/** Share of the limit already used, 0-100 */
	usagePercent: number
	cutOffDate?: Date
	paymentDueDate?: Date
	/** Days from today to `paymentDueDate`, which is always the next one */
	daysToDue?: number
	urgency: creditUrgency
}

/** How close the payment due date is. Drives the colour of the card. */
export type creditUrgency = 'soon' | 'ok' | 'unknown'

/** The figures of the month in the home. */
export type monthKpi = 'income' | 'expense' | 'net' | 'debt'

/** One month of the bars of a KPI. */
export interface kpiBar {
	/** What it says under the pointer */
	label: string
	/** Against the biggest one, in percent */
	height: number
	isNegative: boolean
}

/** A single KPI tile at the top of the dashboard. */
export interface kpiTile {
	key: string
	icon: IconDefinition
	label: string
	amount: number
	/** Secondary line under the amount, e.g. available credit */
	caption?: string
	/** Change against the previous period; null when there is nothing to compare */
	percent: number | null
	/** True when a rise is bad news (expenses, debt) */
	inverse: boolean
	/** How it has been moving: a curve, a bar for each month, or a share in percent */
	trend?: number[]
	bars?: kpiBar[]
	meter?: number
}
