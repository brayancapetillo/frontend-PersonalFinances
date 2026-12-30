// - Constant's Imports
import { EAccountType } from '@shared/constants/enums/accountType/enumAccountType'
import { clientErrorStatusCodes } from '@shared/constants/http/clientErroStatusCode'

// - Interface's Imports
import { budgetListItem } from '@shared/interfaces/dtos/budget/budget'
import { goalItem, goalMovement, goalMovementKind } from '@shared/interfaces/dtos/goal/goal'
import { saveScheduledJob, scheduledJob } from '@shared/interfaces/dtos/scheduledJob/scheduledJob'
import { transactionListItem } from '@shared/interfaces/dtos/transaction/transactionListItem'
import { transferListItem } from '@shared/interfaces/dtos/transfer/transfer'
import { changeMethod, financesSnapshot, pendingOperation } from '@shared/interfaces/offline/offline'

// - Model's Imports
import { Account } from '@shared/models/account/account'
import { category } from '@shared/models/category/category'

// - Util's Imports
import { upcomingRuns } from '@shared/utils/date/schedule'
import { roundMoney } from '@shared/utils/format/money'
import { goalsOf, labelsOf } from '@shared/utils/offline/totals'
import { tidyConcept } from '@shared/utils/text/concept'

/** Something the server would refuse, with the words it would use. */
export class ChangeRefusal extends Error {
	constructor(
		message: string,
		public readonly status: clientErrorStatusCodes = clientErrorStatusCodes.CONFLICT
	) {
		super(message)
	}
}

/** What a change leaves. */
export interface changeResult {
	snapshot: financesSnapshot
	/** What the server would answer. */
	data: unknown
}

/** What is needed to make a change. */
type change = Pick<pendingOperation, 'method' | 'path' | 'body' | 'madeAt'>

/**
 * What a change can carry. Each one brings its own part: the form that sent it
 * already checked it, the same as if it went to the server.
 */
interface changeBody {
	name: string
	/** Missing in the changes kept before there were concepts */
	concept?: string
	description?: string
	amount: number
	/** Null only in a goal, when it stops following an account */
	idAccount: number
	idFromAccount: number
	idToAccount: number
	idCategory: number
	idCategoryType: number
	idTransactionType: number
	thirdParties?: boolean
	transactionDate: string
	movementDate?: string
	note?: string
	targetAmount?: number
	transferDate: string
	startDate: string
	endDate: string
	accountNumber?: string | null
	isArchived?: boolean
	isActive: boolean
}

/** A change with its path already read. */
interface changeContext {
	snapshot: financesSnapshot
	/** What it changes; the new identifier when it creates something. */
	id: number
	/** What it changes inside of that. */
	partId: number
	/** Identifier for what it creates. */
	createdId: number
	body: changeBody
	madeAt: string
	idUser: number
}

type changeMaker = (context: changeContext) => changeResult

/** Dates of a job shown ahead, the same as the server. */
const UPCOMING_RUNS: number = 3

/** Kind of category that brings money, as the server names it. */
const INCOME: string = 'Income'

//&==================== HELPERS =====================&\\
/**
 * An entry of a list.
 *
 * @param {T[]} items - The list.
 * @param {number} id - What to look for.
 * @param {string} message - What the server says when it is not there.
 * @returns {T}
 * @throws {ChangeRefusal} When it is not there.
 */
const find = <T extends { id: number }>(items: T[], id: number, message: string): T => {
	const item: T | undefined = items.find((entry: T) => entry.id === id)
	if (item === undefined) throw new ChangeRefusal(message, clientErrorStatusCodes.NOT_FOUND)

	return item
}

const replace = <T extends { id: number }>(items: T[], changed: T): T[] => items.map((item: T) => (item.id === changed.id ? changed : item))
const without = <T extends { id: number }>(items: T[], id: number): T[] => items.filter((item: T) => item.id !== id)

/**
 * Leaves out what a request does not say, so it does not erase what there was.
 *
 * @param {changeBody} body - What was sent.
 * @returns {Partial<changeBody>}
 */
const written = (body: changeBody): Partial<changeBody> =>
	Object.fromEntries(Object.entries(body).filter(([, value]: [string, unknown]) => value !== undefined))

/**
 * Whether a category brings money.
 *
 * @param {financesSnapshot} snapshot - The copy.
 * @param {number} idCategory - The category.
 * @returns {boolean}
 */
const bringsMoney = ({ categories, categoryTypes }: financesSnapshot, idCategory: number): boolean =>
	categoryTypes.find(({ id }) => id === categories.find((item: category) => item.id === idCategory)?.idCategoryType)?.name === INCOME

/**
 * Moves money in an account. A card owes less when it receives.
 *
 * @param {Account[]} accounts - Every account.
 * @param {number} idAccount - The one that changes.
 * @param {number} delta - Money that enters; negative when it leaves.
 * @returns {Account[]}
 */
const move = (accounts: Account[], idAccount: number, delta: number): Account[] =>
	accounts.map((account: Account) => {
		if (account.id !== idAccount) return account

		return account.idAccountType === EAccountType.Credit
			? { ...account, creditUsed: roundMoney((account.creditUsed ?? 0) - delta) }
			: { ...account, balance: roundMoney(account.balance + delta) }
	})

/**
 * What a transaction does to its account.
 *
 * @param {transactionListItem} item - The transaction.
 * @returns {number}
 */
const effectOf = (item: transactionListItem): number => (item.movesBalance ? (item.isIncome ? item.amount : -item.amount) : 0)

//&================== TRANSACTIONS ==================&\\
const toTransaction = ({ snapshot, id, body, madeAt }: changeContext, previous?: transactionListItem): transactionListItem => {
	const account: Account = find(snapshot.accounts, body.idAccount, 'account not found')
	const labels = labelsOf(snapshot.categories, body.idCategory)
	if (labels.idCategoryType === 0) throw new ChangeRefusal('category not found', clientErrorStatusCodes.NOT_FOUND)

	return {
		id,
		amount: Number(body.amount),
		transactionDate: new Date(body.transactionDate).toISOString(),
		concept: tidyConcept(body.concept),
		description: body.description ?? '',
		idTransactionType: body.idTransactionType,
		thirdParties: body.thirdParties ?? false,
		createdAt: previous?.createdAt ?? madeAt,
		...labels,
		categoryTypeName: snapshot.categoryTypes.find((type) => type.id === labels.idCategoryType)?.name ?? '—',
		isIncome: bringsMoney(snapshot, labels.idCategory),
		movesBalance: previous?.movesBalance ?? true,
		installment: null,
		hasReceipt: previous?.hasReceipt ?? false,
		idAccount: account.id,
		accountName: account.name,
		bankName: account.bank?.name ?? '—'
	}
}

const createTransaction: changeMaker = (context: changeContext) => {
	const { snapshot } = context
	const created: transactionListItem = toTransaction(context)

	return {
		snapshot: {
			...snapshot,
			transactions: [created, ...snapshot.transactions],
			accounts: move(snapshot.accounts, created.idAccount, effectOf(created))
		},
		data: created
	}
}

const updateTransaction: changeMaker = (context: changeContext) => {
	const { snapshot, id } = context
	const previous: transactionListItem = find(snapshot.transactions, id, 'transaction not found')
	const updated: transactionListItem = toTransaction(context, previous)

	return {
		snapshot: {
			...snapshot,
			transactions: replace(snapshot.transactions, updated),
			accounts: move(move(snapshot.accounts, previous.idAccount, -effectOf(previous)), updated.idAccount, effectOf(updated))
		},
		data: updated
	}
}

const deleteTransaction: changeMaker = ({ snapshot, id }: changeContext) => {
	const previous: transactionListItem = find(snapshot.transactions, id, 'transaction not found')

	return {
		snapshot: {
			...snapshot,
			transactions: without(snapshot.transactions, id),
			accounts: move(snapshot.accounts, previous.idAccount, -effectOf(previous))
		},
		data: id
	}
}

/** Only whether there is a photo: the photo itself waits with the change. */
const markReceipt =
	(hasReceipt: boolean): changeMaker =>
	({ snapshot, id }: changeContext) => ({
		snapshot: {
			...snapshot,
			transactions: replace(snapshot.transactions, { ...find(snapshot.transactions, id, 'transaction not found'), hasReceipt })
		},
		data: null
	})

//&=================== TRANSFERS ====================&\\
const createTransfer: changeMaker = ({ snapshot, id, body, madeAt }: changeContext) => {
	const [from, to]: Account[] = [body.idFromAccount, body.idToAccount].map((account: number) => find(snapshot.accounts, account, 'account not found'))
	const created: transferListItem = {
		id,
		idFromAccount: from.id,
		fromAccountName: from.name,
		idToAccount: to.id,
		toAccountName: to.name,
		amount: Number(body.amount),
		transferDate: new Date(body.transferDate).toISOString(),
		description: body.description ?? '',
		isCardPayment: to.idAccountType === EAccountType.Credit,
		createdAt: madeAt
	}

	return {
		snapshot: {
			...snapshot,
			transfers: [created, ...snapshot.transfers],
			accounts: move(move(snapshot.accounts, from.id, -created.amount), to.id, created.amount)
		},
		data: created
	}
}

const deleteTransfer: changeMaker = ({ snapshot, id }: changeContext) => {
	const { idFromAccount, idToAccount, amount }: transferListItem = find(snapshot.transfers, id, 'transfer not found')

	return {
		snapshot: {
			...snapshot,
			transfers: without(snapshot.transfers, id),
			accounts: move(move(snapshot.accounts, idFromAccount, amount), idToAccount, -amount)
		},
		data: id
	}
}

//&==================== ACCOUNTS ====================&\\
const refuseTakenNumber = ({ snapshot, id, body }: changeContext): void => {
	// Cash and some vouchers have none
	if (!body.accountNumber) return
	if (snapshot.accounts.some((account: Account) => account.id !== id && account.accountNumber === body.accountNumber)) {
		throw new ChangeRefusal('account number is already registered')
	}
}

/** Joins an account with the names of its bank and its type, as the API does. */
const withNames = ({ banks, accountTypes }: financesSnapshot, account: Account): Account => ({
	...account,
	bank: banks.find(({ id }) => id === account.idBank),
	accountType: accountTypes.find(({ id }) => id === account.idAccountType)
})

const createAccount: changeMaker = (context: changeContext) => {
	const { snapshot, id, body, madeAt, idUser } = context
	refuseTakenNumber(context)

	const created: Account = withNames(snapshot, {
		...written(body),
		id,
		idUser,
		isArchived: false,
		createdAt: madeAt,
		updatedAt: madeAt
	} as unknown as Account)

	return { snapshot: { ...snapshot, accounts: [...snapshot.accounts, created] }, data: created }
}

const updateAccount: changeMaker = (context: changeContext) => {
	const { snapshot, id, body } = context
	const previous: Account = find(snapshot.accounts, id, 'account not found')
	refuseTakenNumber(context)

	const plans = (snapshot.answers['installmentPlan'] ?? []) as { idAccount: number; nextChargeDate: string | null }[]
	const hasUpcoming: boolean =
		snapshot.jobs.some((job: scheduledJob) => job.idAccount === id && job.isActive) ||
		plans.some((plan) => plan.idAccount === id && plan.nextChargeDate !== null)
	if (body.isArchived === true && !previous.isArchived && hasUpcoming) throw new ChangeRefusal('the account has scheduled movements')

	const updated: Account = withNames(snapshot, { ...previous, ...written(body) } as Account)

	return {
		snapshot: {
			...snapshot,
			accounts: replace(snapshot.accounts, updated),
			transactions: snapshot.transactions.map((item: transactionListItem) =>
				item.idAccount === id ? { ...item, accountName: updated.name, bankName: updated.bank?.name ?? '—' } : item
			),
			transfers: snapshot.transfers.map((item: transferListItem) => ({
				...item,
				fromAccountName: item.idFromAccount === id ? updated.name : item.fromAccountName,
				toAccountName: item.idToAccount === id ? updated.name : item.toAccountName
			})),
			jobs: snapshot.jobs.map((job: scheduledJob) => (job.idAccount === id ? { ...job, accountName: updated.name } : job)),
			goals: snapshot.goals.map((goal: goalItem) => (goal.idAccount === id ? { ...goal, accountName: updated.name } : goal))
		},
		data: updated
	}
}

const deleteAccount: changeMaker = ({ snapshot, id, madeAt }: changeContext) => {
	find(snapshot.accounts, id, 'account not found')
	const isUsed: boolean =
		snapshot.transactions.some((item: transactionListItem) => item.idAccount === id) ||
		snapshot.transfers.some((item: transferListItem) => item.idFromAccount === id || item.idToAccount === id)
	if (isUsed) throw new ChangeRefusal('the account has movements')

	return {
		snapshot: {
			...snapshot,
			accounts: without(snapshot.accounts, id),
			jobs: snapshot.jobs.filter((job: scheduledJob) => job.idAccount !== id),
			// The ones that followed it keep what it had
			goals: goalsOf(snapshot).map((goal: goalItem) => (goal.idAccount === id ? keepBalance(goal, goal.targetAmount, madeAt) : goal))
		},
		data: id
	}
}

//&=================== CATEGORIES ===================&\\
const saveCategory: changeMaker = ({ snapshot, id, body, idUser }: changeContext) => {
	const isNew: boolean = !snapshot.categories.some((item: category) => item.id === id)
	const saved: category = {
		id,
		name: body.name,
		idCategoryType: body.idCategoryType,
		idUser,
		categoryType: snapshot.categoryTypes.find((type) => type.id === body.idCategoryType)
	}
	const isTaken: boolean = snapshot.categories.some(
		(item: category) => item.id !== id && item.idUser === idUser && item.name.toLowerCase() === saved.name.toLowerCase()
	)
	if (isTaken) throw new ChangeRefusal('a category with that name already exists')

	const categories: category[] = isNew ? [...snapshot.categories, saved] : replace(snapshot.categories, saved)
	const rename = <T extends { idCategory: number }>(item: T): T => (item.idCategory === id ? { ...item, ...labelsOf(categories, id) } : item)

	return {
		snapshot: {
			...snapshot,
			categories,
			transactions: snapshot.transactions.map(rename),
			budgets: snapshot.budgets.map(rename),
			jobs: snapshot.jobs.map(rename)
		},
		data: saved
	}
}

const deleteCategory: changeMaker = ({ snapshot, id }: changeContext) => {
	find(snapshot.categories, id, 'category not found')
	const isUsed: boolean = [...snapshot.transactions, ...snapshot.budgets, ...snapshot.jobs].some((item) => item.idCategory === id)
	if (isUsed) throw new ChangeRefusal('the category is in use')

	return { snapshot: { ...snapshot, categories: without(snapshot.categories, id) }, data: id }
}

//&==================== BUDGETS =====================&\\
const refuseOverlap = ({ budgets }: financesSnapshot, budget: budgetListItem): void => {
	const isTaken: boolean = budgets.some(
		(item: budgetListItem) =>
			item.id !== budget.id &&
			item.idCategory === budget.idCategory &&
			Date.parse(item.startDate) <= Date.parse(budget.endDate) &&
			Date.parse(item.endDate) >= Date.parse(budget.startDate)
	)
	if (isTaken) throw new ChangeRefusal('category is already budgeted for that period')
}

const createBudget: changeMaker = ({ snapshot, id, body }: changeContext) => {
	const created: budgetListItem = {
		id,
		...labelsOf(snapshot.categories, body.idCategory),
		amount: Number(body.amount),
		spent: 0,
		startDate: body.startDate,
		endDate: body.endDate
	}
	refuseOverlap(snapshot, created)

	return { snapshot: { ...snapshot, budgets: [...snapshot.budgets, created] }, data: created }
}

const updateBudget: changeMaker = ({ snapshot, id, body }: changeContext) => {
	const updated: budgetListItem = { ...find(snapshot.budgets, id, 'budget not found'), ...written(body) }
	refuseOverlap(snapshot, updated)

	return { snapshot: { ...snapshot, budgets: replace(snapshot.budgets, updated) }, data: updated }
}

const deleteBudget: changeMaker = ({ snapshot, id }: changeContext) => ({
	snapshot: { ...snapshot, budgets: without(snapshot.budgets, id) },
	data: id
})

//&===================== GOALS ======================&\\
/**
 * A movement of a goal that the server has not seen: it has no identifier yet,
 * so it cannot be changed until it does.
 */
const ownMovement = (idGoal: number, amount: number, kind: goalMovementKind, madeAt: string): goalMovement => ({
	id: 0,
	idGoal,
	amount,
	kind,
	note: '',
	movementDate: madeAt,
	createdAt: madeAt
})

/**
 * Leaves a goal with what its account had, as one more of its movements: from
 * then on it no longer follows anything.
 */
const keepBalance = (goal: goalItem, targetAmount: number, madeAt: string): goalItem => {
	const currentAmount: number = roundMoney(Math.min(goal.currentAmount, targetAmount))
	const movements: goalMovement[] = goal.movements ?? []
	const difference: number = roundMoney(currentAmount - movements.reduce((sum: number, { amount }: goalMovement) => sum + amount, 0))

	return {
		...goal,
		idAccount: null,
		accountName: null,
		currentAmount,
		movements: difference === 0 ? movements : [ownMovement(goal.id, difference, 'adjustment', madeAt), ...movements]
	}
}

/** Replaces a goal, or adds it when it is new. */
const withGoal = (snapshot: financesSnapshot, goal: goalItem): financesSnapshot => ({
	...snapshot,
	goals: snapshot.goals.some(({ id }: goalItem) => id === goal.id) ? replace(snapshot.goals, goal) : [...snapshot.goals, goal]
})

/**
 * The money a goal holds can only change inside of it.
 *
 * @param {goalItem} goal - The goal.
 * @param {number} delta - Money that enters; negative when it leaves.
 * @returns {number} What it holds after.
 * @throws {ChangeRefusal} When it does not fit.
 */
const amountAfter = (goal: goalItem, delta: number): number => {
	const currentAmount: number = roundMoney(goal.currentAmount + delta)
	if (delta < 0 && currentAmount < 0) throw new ChangeRefusal('the goal cannot hold a negative balance', clientErrorStatusCodes.BAD_REQUEST)
	if (delta > 0 && currentAmount > goal.targetAmount) {
		throw new ChangeRefusal('the contribution exceeds the target amount', clientErrorStatusCodes.BAD_REQUEST)
	}

	return currentAmount
}

/** A goal whose movements are its own. */
const goalWithMovements = (snapshot: financesSnapshot, id: number): goalItem => {
	const goal: goalItem = find(snapshot.goals, id, 'goal not found')
	if (goal.idAccount) throw new ChangeRefusal('the goal follows an account')

	return { ...goal, movements: goal.movements ?? [] }
}

const saveGoal: changeMaker = ({ snapshot, id, body, madeAt, idUser }: changeContext) => {
	const previous: goalItem | undefined = goalsOf(snapshot).find((goal: goalItem) => goal.id === id)
	const isLeavingAccount: boolean = !!previous?.idAccount && body.idAccount === null
	const base: goalItem | undefined =
		previous !== undefined && isLeavingAccount ? keepBalance(previous, body.targetAmount ?? previous.targetAmount, madeAt) : previous
	const saved: goalItem = {
		id,
		idUser,
		currentAmount: 0,
		createdAt: madeAt,
		idAccount: null,
		accountName: null,
		movements: [],
		...base,
		...written(body)
	} as goalItem

	if (snapshot.goals.some((goal: goalItem) => goal.id !== id && goal.name === saved.name)) {
		throw new ChangeRefusal('a goal with that name already exists')
	}
	if (saved.idAccount) {
		saved.accountName = find(snapshot.accounts, saved.idAccount, 'account not found').name
	} else if (saved.currentAmount > saved.targetAmount) {
		throw new ChangeRefusal('currentAmount cannot exceed targetAmount', clientErrorStatusCodes.BAD_REQUEST)
	}
	if (previous === undefined && !saved.idAccount && saved.currentAmount > 0) {
		saved.movements = [ownMovement(id, saved.currentAmount, 'opening', madeAt)]
	}

	return { snapshot: withGoal(snapshot, saved), data: saved }
}

/** By when they happened, the newest first, as the server gives them. */
const sorted = (movements: goalMovement[]): goalMovement[] =>
	[...movements].sort((first: goalMovement, second: goalMovement) => Date.parse(second.movementDate) - Date.parse(first.movementDate))

const contributeGoal: changeMaker = ({ snapshot, id, createdId, body, madeAt }: changeContext) => {
	const goal: goalItem = goalWithMovements(snapshot, id)
	const amount: number = Number(body.amount)
	const created: goalMovement = {
		...ownMovement(id, amount, 'manual', madeAt),
		id: createdId,
		note: body.note ?? '',
		movementDate: body.movementDate ?? madeAt
	}

	return {
		snapshot: withGoal(snapshot, { ...goal, currentAmount: amountAfter(goal, amount), movements: sorted([created, ...goal.movements]) }),
		data: created
	}
}

const updateGoalMovement: changeMaker = ({ snapshot, id, partId, body }: changeContext) => {
	const goal: goalItem = goalWithMovements(snapshot, id)
	const previous: goalMovement = find(goal.movements, partId, 'goal movement not found')
	const updated: goalMovement = {
		...previous,
		amount: Number(body.amount),
		note: body.note ?? '',
		movementDate: body.movementDate ?? previous.movementDate
	}
	const currentAmount: number = amountAfter(goal, updated.amount - previous.amount)

	return { snapshot: withGoal(snapshot, { ...goal, currentAmount, movements: sorted(replace(goal.movements, updated)) }), data: updated }
}

const deleteGoalMovement: changeMaker = ({ snapshot, id, partId }: changeContext) => {
	const goal: goalItem = goalWithMovements(snapshot, id)
	const { amount }: goalMovement = find(goal.movements, partId, 'goal movement not found')

	return {
		snapshot: withGoal(snapshot, { ...goal, currentAmount: amountAfter(goal, -amount), movements: without(goal.movements, partId) }),
		data: partId
	}
}

const deleteGoal: changeMaker = ({ snapshot, id }: changeContext) => ({ snapshot: { ...snapshot, goals: without(snapshot.goals, id) }, data: id })

//&====================== JOBS ======================&\\
const saveJob: changeMaker = ({ snapshot, id, body }: changeContext) => {
	const previous: scheduledJob | undefined = snapshot.jobs.find((job: scheduledJob) => job.id === id)
	const values: saveScheduledJob = body as unknown as saveScheduledJob
	const isActive: boolean = previous?.isActive ?? true
	const saved: scheduledJob = {
		...values,
		...labelsOf(snapshot.categories, values.idCategory),
		id,
		accountName: find(snapshot.accounts, values.idAccount, 'account not found').name,
		isIncome: bringsMoney(snapshot, values.idCategory),
		isActive,
		lastRunDate: previous?.lastRunDate ?? null,
		upcoming: isActive ? upcomingRuns(values, UPCOMING_RUNS) : []
	}

	return { snapshot: { ...snapshot, jobs: previous === undefined ? [...snapshot.jobs, saved] : replace(snapshot.jobs, saved) }, data: saved }
}

const setJobActive: changeMaker = ({ snapshot, id, body }: changeContext) => {
	const previous: scheduledJob = find(snapshot.jobs, id, 'scheduled job not found')
	const isActive: boolean = body.isActive
	const updated: scheduledJob = { ...previous, isActive, upcoming: isActive ? upcomingRuns(previous, UPCOMING_RUNS) : [] }

	return { snapshot: { ...snapshot, jobs: replace(snapshot.jobs, updated) }, data: updated }
}

const deleteJob: changeMaker = ({ snapshot, id }: changeContext) => ({ snapshot: { ...snapshot, jobs: without(snapshot.jobs, id) }, data: id })

//&==================== CHANGES =====================&\\
/** What this device can change by itself. The first group of each path is what it changes, and the second a part of that. */
const CHANGES: readonly { method: changeMethod; path: RegExp; make: changeMaker }[] = [
	{ method: 'POST', path: /^transaction$/, make: createTransaction },
	{ method: 'PUT', path: /^transaction\/(-?\d+)$/, make: updateTransaction },
	{ method: 'DELETE', path: /^transaction\/(-?\d+)$/, make: deleteTransaction },
	{ method: 'PUT', path: /^transaction\/(-?\d+)\/receipt$/, make: markReceipt(true) },
	{ method: 'DELETE', path: /^transaction\/(-?\d+)\/receipt$/, make: markReceipt(false) },
	{ method: 'POST', path: /^transfer$/, make: createTransfer },
	{ method: 'DELETE', path: /^transfer\/(-?\d+)$/, make: deleteTransfer },
	{ method: 'POST', path: /^account$/, make: createAccount },
	{ method: 'PUT', path: /^account\/(-?\d+)$/, make: updateAccount },
	{ method: 'DELETE', path: /^account\/(-?\d+)$/, make: deleteAccount },
	{ method: 'POST', path: /^category$/, make: saveCategory },
	{ method: 'PUT', path: /^category\/(-?\d+)$/, make: saveCategory },
	{ method: 'DELETE', path: /^category\/(-?\d+)$/, make: deleteCategory },
	{ method: 'POST', path: /^budget$/, make: createBudget },
	{ method: 'PUT', path: /^budget\/(-?\d+)$/, make: updateBudget },
	{ method: 'DELETE', path: /^budget\/(-?\d+)$/, make: deleteBudget },
	{ method: 'POST', path: /^goal$/, make: saveGoal },
	{ method: 'PUT', path: /^goal\/(-?\d+)$/, make: saveGoal },
	{ method: 'POST', path: /^goal\/(-?\d+)\/contribution$/, make: contributeGoal },
	{ method: 'PUT', path: /^goal\/(-?\d+)\/contribution\/(-?\d+)$/, make: updateGoalMovement },
	{ method: 'DELETE', path: /^goal\/(-?\d+)\/contribution\/(-?\d+)$/, make: deleteGoalMovement },
	{ method: 'DELETE', path: /^goal\/(-?\d+)$/, make: deleteGoal },
	{ method: 'POST', path: /^scheduledJob$/, make: saveJob },
	{ method: 'PUT', path: /^scheduledJob\/(-?\d+)$/, make: saveJob },
	{ method: 'PUT', path: /^scheduledJob\/(-?\d+)\/active$/, make: setJobActive },
	{ method: 'DELETE', path: /^scheduledJob\/(-?\d+)$/, make: deleteJob }
]

/**
 * Whether this device can make a change by itself, to send it later.
 *
 * @param {string} method - Method of the request.
 * @param {string} path - Path in the API, without its address.
 * @returns {boolean}
 */
export const canChange = (method: string, path: string): boolean => CHANGES.some((item) => item.method === method && item.path.test(path))

/**
 * Whether a change creates something, which will need an identifier.
 *
 * @param {string} method - Method of the request.
 * @param {string} path - Path in the API, without its address.
 * @returns {boolean}
 */
export const isCreation = (method: string, path: string): boolean => method === 'POST' && (!path.includes('/') || path.endsWith('/contribution'))

/**
 * Makes a change in the copy of this device, the same way the server would.
 *
 * @param {financesSnapshot} snapshot - The copy; it is not modified.
 * @param {change} operation - What to change.
 * @param {number} idUser - Who makes it.
 * @param {number} createdId - Identifier of what it creates.
 * @returns {changeResult}
 * @throws {ChangeRefusal} When the server would refuse it.
 */
export const applyChange = (snapshot: financesSnapshot, { method, path, body, madeAt }: change, idUser: number, createdId: number): changeResult => {
	const found = CHANGES.find((item) => item.method === method && item.path.test(path))
	if (found === undefined) throw new ChangeRefusal('not available without connection')

	const [, id, partId]: (string | undefined)[] = found.path.exec(path) ?? []

	return found.make({
		snapshot,
		id: id === undefined ? createdId : Number(id),
		partId: Number(partId ?? 0),
		createdId,
		body: (body ?? {}) as unknown as changeBody,
		madeAt,
		idUser
	})
}
