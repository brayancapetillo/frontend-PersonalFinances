// - FontAwesome Imports
import { IconDefinition } from '@fortawesome/free-solid-svg-icons'

// - Interface's Imports
import { dashboardSummary } from '@shared/interfaces/dtos/dashboard/dashboardSummary'
import { transactionListItem } from '@shared/interfaces/dtos/transaction/transactionListItem'

/**
 * A share of a total, with how it moved against the previous period.
 *
 * The same shape serves the split by category and the split by account: they
 * are the same calculation over a different column.
 */
export interface breakdownRow {
	key: string
	label: string
	amount: number
	/** Share of the period's expense, 0-100 */
	share: number
	/** Change against the previous period; null when there is nothing to compare */
	percent: number | null
}

/**
 * A single headline figure at the top of the analytics screen.
 *
 * `value` arrives already formatted because these are not all amounts: one is
 * a rate, another a count, and formatting them in the template would need a
 * different pipe per tile.
 */
export interface analyticsTile {
	key: string
	icon: IconDefinition
	label: string
	value: string
	caption: string
}

/** The three responses the analytics screen is built from. */
export interface analyticsPayload {
	summary: dashboardSummary
	current: transactionListItem[]
	previous: transactionListItem[]
}
