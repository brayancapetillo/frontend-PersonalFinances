// - Interface's Imports
import { budgetListItem, budgetOverview, unbudgetedCategory } from '@shared/interfaces/dtos/budget/budget'
import { balanceProjection, projectedMovement } from '@shared/interfaces/dtos/dashboard/balanceProjection'
import { categoryExpense, dashboardSummary, monthlyFlowPoint } from '@shared/interfaces/dtos/dashboard/dashboardSummary'
import { goalItem } from '@shared/interfaces/dtos/goal/goal'
import { scheduledJob } from '@shared/interfaces/dtos/scheduledJob/scheduledJob'
import { transactionListItem } from '@shared/interfaces/dtos/transaction/transactionListItem'
import { financesSnapshot } from '@shared/interfaces/offline/offline'

// - Constant's Imports
import { EAccountType } from '@shared/constants/enums/accountType/enumAccountType'

// - Model's Imports
import { Account } from '@shared/models/account/account'
import { category } from '@shared/models/category/category'

// - Util's Imports
import { currentDay, nextRunAfter, toDay, toDayString } from '@shared/utils/date/schedule'
import { roundMoney } from '@shared/utils/format/money'

/**
 * The figures the server works out, worked out here from the copy of this
 * device. They follow the same rules as its use cases: a change there has to be
 * made here too.
 */

/** Months of the flow chart, including the selected one. */
const FLOW_MONTHS: number = 6

/** Months averaged to suggest a budget. */
const SUGGESTION_MONTHS: number = 3

/**
 * @param {Date} reference - Any day of a month.
 * @param {number} offset - Months to add; negative goes back.
 * @returns {Date} The first moment of the resulting month.
 */
const startOfMonth = (reference: Date, offset: number = 0): Date => new Date(reference.getFullYear(), reference.getMonth() + offset, 1)

/**
 * @param {Date} date - Any day of a month.
 * @returns {string} The month as `yyyy-MM`.
 */
const monthKey = (date: Date): string => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`

/**
 * Entries of a list within a range, both ends included.
 *
 * @param {T[]} items - The list.
 * @param {(item: T) => string} dateOf - Where each entry has its date.
 * @param {Date} from - Start of the range.
 * @param {Date} to - End of the range.
 * @returns {T[]}
 */
export const within = <T>(items: T[], dateOf: (item: T) => string, from: Date, to: Date): T[] =>
	items.filter((item: T) => {
		const moment: number = Date.parse(dateOf(item))

		return moment >= from.getTime() && moment <= to.getTime()
	})

const dateOfTransaction = (item: transactionListItem): string => item.transactionDate

/**
 * Expense of a range by category.
 *
 * @param {transactionListItem[]} transactions - Where to look.
 * @param {Date} from - Start of the range.
 * @param {Date} to - End of the range.
 * @returns {Map<number, number>}
 */
const expenseByCategory = (transactions: transactionListItem[], from: Date, to: Date): Map<number, number> => {
	const totals: Map<number, number> = new Map<number, number>()

	for (const item of within(transactions, dateOfTransaction, from, to)) {
		if (!item.isIncome) totals.set(item.idCategory, (totals.get(item.idCategory) ?? 0) + item.amount)
	}

	return totals
}

/**
 * Everything the home page needs of a period.
 *
 * @param {financesSnapshot} snapshot - The copy.
 * @param {Date} from - First moment of the period.
 * @param {Date} to - Last moment of the period.
 * @returns {dashboardSummary}
 */
export const summaryOf = ({ transactions, categories }: financesSnapshot, from: Date, to: Date): dashboardSummary => {
	const sum = (items: transactionListItem[], isIncome: boolean): number =>
		roundMoney(items.filter((item) => item.isIncome === isIncome).reduce((total: number, item) => total + item.amount, 0))

	const current: transactionListItem[] = within(transactions, dateOfTransaction, from, to)
	const previous: transactionListItem[] = within(transactions, dateOfTransaction, startOfMonth(from, -1), new Date(startOfMonth(from).getTime() - 1))
	const [income, expense]: number[] = [sum(current, true), sum(current, false)]

	const byCategory: categoryExpense[] = [...expenseByCategory(transactions, from, to)]
		.map(([idCategory, amount]: [number, number]) => ({ ...labelsOf(categories, idCategory), amount: roundMoney(amount) }))
		.map(({ categoryName, ...item }) => ({ ...item, name: categoryName }))
		.sort((first: categoryExpense, second: categoryExpense) => second.amount - first.amount)

	const flow: monthlyFlowPoint[] = Array.from({ length: FLOW_MONTHS }, (_: unknown, index: number) => {
		const month: string = monthKey(startOfMonth(from, index - FLOW_MONTHS + 1))
		const items: transactionListItem[] = transactions.filter(
			(item) => monthKey(new Date(item.transactionDate)) === month && Date.parse(item.transactionDate) <= to.getTime()
		)

		return { month, income: sum(items, true), expense: sum(items, false) }
	})

	return {
		totals: { income, expense, net: roundMoney(income - expense), previousIncome: sum(previous, true), previousExpense: sum(previous, false) },
		byCategory,
		flow
	}
}

/**
 * The goals, and in the ones that follow an account what it has now: never
 * less than nothing, the same as the server.
 *
 * @param {financesSnapshot} snapshot - The copy.
 * @returns {goalItem[]}
 */
export const goalsOf = ({ goals, accounts }: financesSnapshot): goalItem[] =>
	goals.map((goal: goalItem) => {
		const account: Account | undefined = accounts.find(({ id }: Account) => id === goal.idAccount)

		return account === undefined ? goal : { ...goal, currentAmount: Math.max(roundMoney(Number(account.balance)), 0) }
	})

/**
 * The budgets of a period with what was spent of each, and what was spent
 * without one.
 *
 * @param {financesSnapshot} snapshot - The copy.
 * @param {Date} from - Start of the period.
 * @param {Date} to - End of the period.
 * @returns {budgetOverview}
 */
export const budgetsOf = ({ budgets, transactions, categories }: financesSnapshot, from: Date, to: Date): budgetOverview => {
	const spent: Map<number, number> = expenseByCategory(transactions, from, to)
	const history: Map<number, number> = expenseByCategory(transactions, startOfMonth(from, -SUGGESTION_MONTHS), from)
	const inPeriod: budgetListItem[] = budgets
		.filter((budget: budgetListItem) => Date.parse(budget.startDate) <= to.getTime() && Date.parse(budget.endDate) >= from.getTime())
		.sort((first: budgetListItem, second: budgetListItem) => first.idCategory - second.idCategory)
	const budgeted: Set<number> = new Set<number>(inPeriod.map((budget: budgetListItem) => budget.idCategory))

	return {
		budgets: inPeriod.map((budget: budgetListItem) => ({ ...budget, spent: roundMoney(spent.get(budget.idCategory) ?? 0) })),
		unbudgeted: [...spent]
			.filter(([idCategory]: [number, number]) => !budgeted.has(idCategory))
			.map(([idCategory, total]: [number, number]) => {
				const past: number | undefined = history.get(idCategory)

				return {
					...labelsOf(categories, idCategory),
					spent: roundMoney(total),
					suggested: roundMoney(past === undefined ? total : past / SUGGESTION_MONTHS)
				}
			})
			.sort((first: unbudgetedCategory, second: unbudgetedCategory) => second.spent - first.spent)
	}
}

/**
 * How the month ends with what is scheduled. On the same day the expenses go
 * first, so the lowest point is the worst case.
 *
 * @param {financesSnapshot} snapshot - The copy.
 * @returns {balanceProjection}
 */
export const projectionOf = ({ accounts, jobs }: financesSnapshot): balanceProjection => {
	const today: Date = currentDay()
	const until: Date = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 0))
	const inUse: Account[] = accounts.filter((account: Account) => !account.isArchived)
	const isOnCard = (idAccount: number): boolean =>
		inUse.some(({ id, idAccountType }: Account) => id === idAccount && idAccountType === EAccountType.Credit)

	const runs = jobs
		.filter((job: scheduledJob) => job.isActive && job.upcoming.length > 0)
		.flatMap((job: scheduledJob) => {
			const days: Date[] = []
			for (let day: Date = toDay(job.upcoming[0]); day <= until; day = nextRunAfter(job, day)) days.push(day)

			return days.map((day: Date) => ({
				day: toDayString(day),
				name: job.name,
				amount: job.isIncome ? job.amount : -job.amount,
				isOnCard: isOnCard(job.idAccount)
			}))
		})
		.sort((first, second) => first.day.localeCompare(second.day) || first.amount - second.amount)

	const balance: number = roundMoney(
		inUse
			.filter((account: Account) => account.idAccountType !== EAccountType.Credit)
			.reduce((total: number, account: Account) => total + account.balance, 0)
	)
	let running: number = balance
	const movements: projectedMovement[] = runs
		.filter((run) => !run.isOnCard)
		.map(({ day, name, amount }) => ({ day, name, amount, balance: (running = roundMoney(running + amount)) }))
	const [lowest]: projectedMovement[] = [...movements].sort((first, second) => first.balance - second.balance)

	return {
		until: toDayString(until),
		balance,
		projected: running,
		lowest: lowest !== undefined && lowest.balance < balance ? { day: lowest.day, balance: lowest.balance } : null,
		cardCharges: roundMoney(runs.filter((run) => run.isOnCard).reduce((total: number, run) => total - run.amount, 0)),
		movements
	}
}

/** What a list says about the category of an entry. */
export interface categoryLabels {
	idCategory: number
	categoryName: string
	isOwnCategory: boolean
	idCategoryType: number
}

/**
 * @param {category[]} categories - The catalogue.
 * @param {number} idCategory - Category of an entry.
 * @returns {categoryLabels}
 */
export const labelsOf = (categories: category[], idCategory: number): categoryLabels => {
	const found: category | undefined = categories.find(({ id }: category) => id === idCategory)

	return {
		idCategory,
		categoryName: found?.name ?? '—',
		isOwnCategory: (found?.idUser ?? null) !== null,
		idCategoryType: found?.idCategoryType ?? 0
	}
}
