// - Constant's Imports
import { APP_LOCALE } from '@shared/constants/global/locale/locale'

// - Interface's Imports
import { periodRange } from '@shared/interfaces/dtos/dashboard/dashboardSummary'

/**
 * The whole month a date falls in.
 *
 * @param {Date} reference - Any date inside the wanted month.
 * @returns {periodRange}
 */
export const buildMonthPeriod = (reference: Date): periodRange => {
	const from: Date = new Date(reference.getFullYear(), reference.getMonth(), 1, 0, 0, 0, 0)
	const to: Date = new Date(reference.getFullYear(), reference.getMonth() + 1, 0, 23, 59, 59, 999)

	return { from, to, label: from.toLocaleDateString(APP_LOCALE, { month: 'long', year: 'numeric' }) }
}

/**
 * Short name of a month, for the axis of a chart.
 *
 * @param {Date} month - Any date inside the month.
 * @returns {string}
 */
export const monthLabel = (month: Date): string => month.toLocaleDateString(APP_LOCALE, { month: 'short' })

/**
 * Turns the key the API gives a month into a date. The API stays locale
 * agnostic on purpose, so naming the month is up to the screen.
 *
 * @param {string} key - Month, as `yyyy-MM`.
 * @returns {Date} First day of the month, in local time.
 */
export const parseMonthKey = (key: string): Date => {
	const [year, month] = key.split('-').map(Number)

	return new Date(year, month - 1, 1)
}

/**
 * The day of a native date input as a moment, for what the API stores with its
 * time. Today keeps the current time, so it sorts with what was registered
 * today; any other day is taken at noon, far from both of its edges.
 *
 * @param {string} day - The day, as `yyyy-MM-dd`.
 * @returns {Date}
 */
export const fromInputDate = (day: string): Date => {
	const now: Date = new Date()
	if (day === toInputDate(now)) return now

	const [year, month, date] = day.split('-').map(Number)

	return new Date(year, month - 1, date, 12)
}

/**
 * The end of a chosen day, for a deadline: one of the 31st includes the 31st.
 *
 * @param {string} day - The day, as `yyyy-MM-dd`.
 * @returns {Date}
 */
export const endOfInputDate = (day: string): Date => {
	const [year, month, date] = day.split('-').map(Number)

	return new Date(year, month - 1, date, 23, 59, 59, 999)
}

/**
 * A date as a native date input writes it, in local time.
 *
 * @param {Date} date - Date to write.
 * @returns {string} The day, as `yyyy-MM-dd`.
 */
export const toInputDate = (date: Date): string => {
	const month: string = String(date.getMonth() + 1).padStart(2, '0')
	const day: string = String(date.getDate()).padStart(2, '0')

	return `${date.getFullYear()}-${month}-${day}`
}

/**
 * Names of the days of the week, from Sunday.
 *
 * @param {'long' | 'short' | 'narrow'} width - How much of each name.
 * @returns {string[]}
 */
export const weekdayNames = (width: 'long' | 'short' | 'narrow'): string[] =>
	// The first of February of 2026 is a Sunday
	Array.from({ length: 7 }, (_: unknown, day: number) => new Date(2026, 1, day + 1).toLocaleDateString(APP_LOCALE, { weekday: width }))

/**
 * Names of the months, from January.
 *
 * @param {'long' | 'short'} width - How much of each name.
 * @returns {string[]}
 */
export const monthNames = (width: 'long' | 'short'): string[] =>
	Array.from({ length: 12 }, (_: unknown, month: number) => new Date(2026, month, 1).toLocaleDateString(APP_LOCALE, { month: width }))
