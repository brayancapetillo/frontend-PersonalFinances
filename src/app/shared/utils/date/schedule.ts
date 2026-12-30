// - Constant's Imports
import { MS_PER_DAY } from '@shared/constants/global/date/date'

// - Interface's Imports
import { jobFrequency } from '@shared/interfaces/dtos/scheduledJob/scheduledJob'

// - Util's Imports
import { toInputDate } from '@shared/utils/date/date'

/**
 * The calendar of the scheduled movements. The server is who registers them;
 * these are the same rules, to know the dates without asking it. The days are
 * at midnight UTC, so no time zone moves them.
 */

/** What decides the days a job runs on. */
export interface scheduleRule {
	frequency: jobFrequency
	/** Day of a monthly job; past the end of a month it means its last day. */
	dayOfMonth: number | null
	/** Nothing runs before this day, as `yyyy-MM-dd`, and weekly jobs count from it. */
	startDate: string
	/** Whether a Saturday or a Sunday is moved to the Friday before. */
	advanceWeekend: boolean
}

/**
 * @param {string} day - Day as `yyyy-MM-dd`, with or without a time after it.
 * @returns {Date}
 */
export const toDay = (day: string): Date => new Date(`${day.slice(0, 10)}T00:00:00.000Z`)

/**
 * @param {Date} date - Day at midnight UTC.
 * @returns {string} The day as `yyyy-MM-dd`.
 */
export const toDayString = (date: Date): string => date.toISOString().slice(0, 10)

/**
 * @param {Date} date - Day to start from.
 * @param {number} days - Days to add; negative goes back.
 * @returns {Date}
 */
export const addDays = (date: Date, days: number): Date => new Date(date.getTime() + days * MS_PER_DAY)

/** @returns {Date} The day it is where the user is. */
export const currentDay = (): Date => toDay(toInputDate(new Date()))

/**
 * Moves a day of a weekend to the Friday before.
 *
 * @param {Date} date - Day to move.
 * @returns {Date}
 */
const beforeWeekend = (date: Date): Date => {
	const weekday: number = date.getUTCDay()

	if (weekday === 6) return addDays(date, -1)

	return weekday === 0 ? addDays(date, -2) : date
}

/**
 * Days of a month a job runs on.
 *
 * @param {scheduleRule} rule - What decides them.
 * @param {number} year - Year of the month.
 * @param {number} month - The month, from zero; past the end of the year it goes on to the next one.
 * @returns {Date[]}
 */
const daysOfMonth = (rule: scheduleRule, year: number, month: number): Date[] => {
	// Day 0 of a month is the last one of the month before
	const lastDay: number = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
	const days: number[] = rule.frequency === 'semimonthly' ? [15, lastDay] : [Math.min(rule.dayOfMonth ?? lastDay, lastDay)]

	return days.map((day: number) => new Date(Date.UTC(year, month, day)))
}

/**
 * The first day a job runs after another one.
 *
 * @param {scheduleRule} rule - What decides the days.
 * @param {Date} after - Day to look after, not included.
 * @returns {Date}
 */
export const nextRunAfter = (rule: scheduleRule, after: Date): Date => {
	const start: Date = toDay(rule.startDate)
	// The start date itself is a valid day, so the search begins the day before
	const from: Date = new Date(Math.max(after.getTime(), addDays(start, -1).getTime()))

	if (rule.frequency === 'weekly' || rule.frequency === 'biweekly') {
		const step: number = rule.frequency === 'weekly' ? 7 : 14
		const elapsed: number = Math.round((from.getTime() - start.getTime()) / MS_PER_DAY)

		return addDays(start, (Math.floor(elapsed / step) + 1) * step)
	}

	// Three months always hold the answer, even when a weekend moves the 1st into the month before
	return [0, 1, 2]
		.flatMap((offset: number) => daysOfMonth(rule, from.getUTCFullYear(), from.getUTCMonth() + offset))
		.map((date: Date) => (rule.advanceWeekend ? beforeWeekend(date) : date))
		.find((date: Date) => date > from) as Date
}

/**
 * The next days a job will run, from today on.
 *
 * @param {scheduleRule} rule - What decides the days.
 * @param {number} count - How many.
 * @returns {string[]} As `yyyy-MM-dd`.
 */
export const upcomingRuns = (rule: scheduleRule, count: number): string[] => {
	const runs: Date[] = [nextRunAfter(rule, addDays(currentDay(), -1))]
	while (runs.length < count) runs.push(nextRunAfter(rule, runs[runs.length - 1]))

	return runs.map(toDayString)
}

/**
 * The next time a date that repeats every month arrives. A card is given its
 * dates once, and every month they mean the following ones.
 *
 * The API keeps only the day, at midnight UTC: read as a moment, in America it
 * would be the evening of the day before.
 *
 * @param {Date | string | null | undefined} date - The date it was given.
 * @returns {Date | undefined} Midnight where the user is; undefined without a date.
 */
export const nextMonthly = (date: Date | string | null | undefined): Date | undefined => {
	if (date === null || date === undefined) return undefined

	const given: string = new Date(date).toISOString().slice(0, 10)
	const today: Date = currentDay()
	const next: Date =
		toDay(given) >= today
			? toDay(given)
			: nextRunAfter({ frequency: 'monthly', dayOfMonth: Number(given.slice(8)), startDate: given, advanceWeekend: false }, addDays(today, -1))

	return new Date(next.getUTCFullYear(), next.getUTCMonth(), next.getUTCDate())
}

/**
 * A day the user chose, the way the API keeps it.
 *
 * @param {Date} date - Any moment of the day, where the user is.
 * @returns {Date} The same day at midnight UTC.
 */
export const toApiDay = (date: Date): Date => toDay(toInputDate(date))
