// - Interface's Imports
import { transactionListItem } from '@shared/interfaces/dtos/transaction/transactionListItem'
import { transferListItem } from '@shared/interfaces/dtos/transfer/transfer'
import { financesSnapshot } from '@shared/interfaces/offline/offline'

// - Util's Imports
import { conceptsOf } from '@shared/utils/text/concept'
import { budgetsOf, projectionOf, summaryOf, within } from '@shared/utils/offline/totals'

/** What a request asks for besides its path. */
export type answerFilters = Partial<Record<'from' | 'to' | 'limit' | 'order', string>>

/** Paths whose answer is only repeated: this device cannot work them out. */
export const REPEATED_PATHS: readonly string[] = ['installmentPlan', 'user/profile', 'user/sexes', 'push/key']

/** Lists of the copy that are answered whole. */
const LISTS: Record<string, (snapshot: financesSnapshot) => unknown> = {
	category: ({ categories }) => categories,
	categoryType: ({ categoryTypes }) => categoryTypes,
	accountType: ({ accountTypes }) => accountTypes,
	transactionType: ({ transactionTypes }) => transactionTypes,
	bank: ({ banks }) => banks,
	goal: ({ goals }) => goals,
	scheduledJob: ({ jobs }) => jobs,
	'summary/projection': projectionOf,
	'transaction/concept': ({ transactions }) => conceptsOf(transactions)
}

/** Accounts of a user: the copy only holds the ones of who is signed in. */
const ACCOUNTS_PATH: RegExp = /^user\/\d+\/accounts$/

/**
 * Entries of a list the way the API filters them, newest first unless it is
 * asked otherwise.
 *
 * @param {T[]} items - The list.
 * @param {(item: T) => string} dateOf - Where each entry has its date.
 * @param {answerFilters} filters - What was asked for.
 * @returns {T[]}
 */
const filtered = <T>(items: T[], dateOf: (item: T) => string, { from, to, limit, order }: answerFilters): T[] => {
	const direction: number = order === 'asc' ? 1 : -1

	return within(items, dateOf, new Date(from ?? 0), to === undefined ? new Date(8.64e15) : new Date(to))
		.sort((first: T, second: T) => direction * (Date.parse(dateOf(first)) - Date.parse(dateOf(second))))
		.slice(0, limit === undefined ? undefined : Number(limit))
}

/**
 * Whether the copy of this device can answer a request.
 *
 * @param {string} path - Path in the API, without its address.
 * @returns {boolean}
 */
export const canAnswer = (path: string): boolean =>
	path in LISTS || ['transaction', 'transfer', 'summary', 'budget', ...REPEATED_PATHS].includes(path) || ACCOUNTS_PATH.test(path)

/**
 * What the server would answer, worked out from the copy of this device.
 *
 * @param {string} path - Path in the API, without its address.
 * @param {answerFilters} filters - What was asked for.
 * @param {financesSnapshot} snapshot - The copy, with the pending changes in it.
 * @returns {unknown} Undefined when the copy does not have it.
 */
export const answerFrom = (path: string, filters: answerFilters, snapshot: financesSnapshot): unknown => {
	const from: Date = new Date(filters.from ?? 0)
	const to: Date = new Date(filters.to ?? Date.now())

	if (path in LISTS) return LISTS[path](snapshot)
	if (ACCOUNTS_PATH.test(path)) return snapshot.accounts
	if (path === 'transaction') return filtered(snapshot.transactions, (item: transactionListItem) => item.transactionDate, filters)
	if (path === 'transfer') return filtered(snapshot.transfers, (item: transferListItem) => item.transferDate, filters)
	if (path === 'summary') return summaryOf(snapshot, from, to)
	if (path === 'budget') return budgetsOf(snapshot, from, to)

	return snapshot.answers[path]
}
