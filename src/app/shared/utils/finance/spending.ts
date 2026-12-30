// - Constant's Imports
import { GRAY_SCALE } from '@shared/constants/colors/themeColors'

// - Interface's Imports
import { doughnutSlice } from '@shared/interfaces/components/charts/dataDoughnutChart'
import { categorySpendRow, conceptSpendRow, spendRow, weekSplit } from '@shared/interfaces/dtos/dashboard/spending'
import { transactionListItem } from '@shared/interfaces/dtos/transaction/transactionListItem'

// - Util's Imports
import { categoryColor } from '@shared/utils/color/categoryColor'
import { roundMoney } from '@shared/utils/format/money'
import { conceptKey, tidyConcept } from '@shared/utils/text/concept'

/** Tones of the concepts of a category, the most expensive one the strongest. What has none left is grey. */
const TONES: readonly number[] = [1, 0.8, 0.63, 0.49, 0.37, 0.27, 0.19]

/** What is not one thing: the small pieces together, and what has no concept. */
const NEUTRAL_COLOR: string = GRAY_SCALE[4]

/** Pieces a doughnut can have and still be read. */
const MAX_SLICES: number = TONES.length

/** Key of the piece that gathers the small ones. */
export const OTHERS_KEY: string = 'others'

/** Movements that share something, with what was spent on it the period before. */
interface spendGroup {
	key: string
	items: transactionListItem[]
	amount: number
	previous: number
}

const sumOf = (items: transactionListItem[]): number => roundMoney(items.reduce((sum: number, { amount }) => sum + amount, 0))

/**
 * @param {transactionListItem[]} current - Expenses of the period.
 * @param {transactionListItem[]} previous - Expenses of the period before it.
 * @param {(item: transactionListItem) => string} keyOf - What they share.
 * @returns {spendGroup[]} The most expensive first.
 */
const groupsOf = (current: transactionListItem[], previous: transactionListItem[], keyOf: (item: transactionListItem) => string): spendGroup[] => {
	const groups = new Map<string, transactionListItem[]>()
	for (const item of current) groups.set(keyOf(item), [...(groups.get(keyOf(item)) ?? []), item])

	return Array.from(groups.entries())
		.map(([key, items]) => ({ key, items, amount: sumOf(items), previous: sumOf(previous.filter((item) => keyOf(item) === key)) }))
		.sort((first: spendGroup, second: spendGroup) => second.amount - first.amount)
}

/**
 * The figures every row has, whatever it adds up.
 *
 * @param {spendGroup} group - Its movements.
 * @param {number} total - What the whole adds up.
 * @returns {Omit<spendRow, 'name' | 'color' | 'opacity'>}
 */
const figuresOf = ({ key, items, amount, previous }: spendGroup, total: number): Omit<spendRow, 'name' | 'color' | 'opacity'> => ({
	key,
	amount,
	share: total > 0 ? Math.round((amount / total) * 100) : 0,
	uses: items.length,
	average: roundMoney(amount / items.length),
	percent: previous > 0 ? Math.round(((amount - previous) / previous) * 100) : null
})

/**
 * What was spent on each category.
 *
 * @param {transactionListItem[]} current - Expenses of the period.
 * @param {transactionListItem[]} previous - Expenses of the period before it.
 * @returns {categorySpendRow[]} The most expensive first.
 */
export const spendByCategory = (current: transactionListItem[], previous: transactionListItem[]): categorySpendRow[] => {
	const total: number = sumOf(current)

	return groupsOf(current, previous, ({ idCategory }) => String(idCategory)).map((group: spendGroup) => {
		const [{ idCategory, idCategoryType, categoryName, isOwnCategory }] = group.items

		return {
			...figuresOf(group, total),
			name: categoryName,
			color: categoryColor(idCategoryType),
			opacity: 1,
			idCategory,
			idCategoryType,
			isOwn: isOwnCategory
		}
	})
}

/**
 * What was spent on each concept of a category, in tones of its colour. What
 * has no concept is grey: it is not one of them.
 *
 * @param {transactionListItem[]} current - Expenses of the category in the period.
 * @param {transactionListItem[]} previous - The ones of the period before it.
 * @param {string} color - Colour of the category.
 * @returns {conceptSpendRow[]} The most expensive first.
 */
export const spendByConcept = (current: transactionListItem[], previous: transactionListItem[], color: string): conceptSpendRow[] => {
	const total: number = sumOf(current)
	let tone: number = 0

	return groupsOf(current, previous, ({ concept }) => conceptKey(concept)).map((group: spendGroup) => {
		const concept: string = tidyConcept(group.items[0].concept)

		return {
			...figuresOf(group, total),
			...(concept === ''
				? { name: $localize`Sin concepto`, color: NEUTRAL_COLOR, opacity: 1 }
				: { name: concept, color, opacity: TONES[Math.min(tone++, TONES.length - 1)] }),
			concept
		}
	})
}

/**
 * The rows as pieces of a doughnut. Past a few, the smallest are a single one:
 * they would be too thin to see or to touch, and the list has them all.
 *
 * @param {spendRow[]} rows - What was spent, the most expensive first.
 * @returns {doughnutSlice[]}
 */
export const slicesOf = (rows: spendRow[]): doughnutSlice[] => {
	const toSlice = ({ key, name, amount, color, opacity }: spendRow): doughnutSlice => ({
		key,
		name,
		value: amount,
		color,
		opacity,
		isClickable: true
	})
	if (rows.length <= MAX_SLICES) return rows.map(toSlice)

	const small: spendRow[] = rows.slice(MAX_SLICES - 1)

	return [
		...rows.slice(0, MAX_SLICES - 1).map(toSlice),
		{
			key: OTHERS_KEY,
			name: $localize`Otros (${small.length})`,
			value: roundMoney(small.reduce((sum: number, { amount }) => sum + amount, 0)),
			color: NEUTRAL_COLOR,
			opacity: 0.5,
			isClickable: false
		}
	]
}

/**
 * How much was spent from Monday to Friday, and how much on the weekend.
 *
 * @param {transactionListItem[]} items - Expenses to split.
 * @returns {weekSplit}
 */
export const splitByWeek = (items: transactionListItem[]): weekSplit => {
	const isWeekend = ({ transactionDate }: transactionListItem): boolean => [0, 6].includes(new Date(transactionDate).getDay())

	return { weekdays: sumOf(items.filter((item) => !isWeekend(item))), weekend: sumOf(items.filter(isWeekend)) }
}
