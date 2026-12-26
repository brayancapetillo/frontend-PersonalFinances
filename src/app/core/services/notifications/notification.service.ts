// - Angular Imports
import { inject, Injectable } from '@angular/core'
import { CurrencyPipe } from '@angular/common'
import { BehaviorSubject, forkJoin, map, Observable, Subscription } from 'rxjs'

// -FontAwesome imports
import { faBullseye, faCalendarCheck, faCreditCard, faHandHoldingDollar } from '@fortawesome/free-solid-svg-icons'

// - Constant's Imports
import { BUDGET_WARNING_USAGE } from '@shared/constants/global/budget/budgetUsage'

// - Interface's Imports
import { appNotification } from '@shared/interfaces/components/navbar/navbar'
import { budgetListItem, budgetOverview } from '@shared/interfaces/dtos/budget/budget'
import { creditCardStatus, periodRange } from '@shared/interfaces/dtos/dashboard/dashboardSummary'
import { goalItem } from '@shared/interfaces/dtos/goal/goal'
import { scheduledJob } from '@shared/interfaces/dtos/scheduledJob/scheduledJob'

// - Model's Imports
import { Account } from '@shared/models/account/account'

// - Service's Imports
import { BudgetService } from '@core/services/api/budget/budget.service'
import { GoalService } from '@core/services/api/goal/goal.service'
import { ScheduledJobService } from '@core/services/api/scheduledJob/scheduled-job.service'
import { UserAPIService } from '@core/services/api/user/user-api.service'
import { AccountMetricsService } from '@shared/services/finance/account-metrics.service'

/** How many days before its deadline an unfinished goal is announced. */
const GOAL_SOON_DAYS: number = 15

/** How many days a movement that registered itself stays announced. */
const JOB_NEWS_DAYS: number = 3

/** Milliseconds in a day, for the day countdown. */
const MS_PER_DAY: number = 86400000

/** Currency of the amounts in the notices. */
const CURRENCY_CODE: string = 'MXN'

/** The most pressing first. */
const SEVERITY_ORDER: Record<appNotification['severity'], number> = { danger: 0, warning: 1, info: 2 }

/**
 * Notices about the finances of the user: card payments that are due, budgets
 * that ran out, goals that are about to expire and movements that registered
 * themselves.
 *
 * They are worked out from the same data the screens show, so a notice can
 * never contradict its screen, and it goes away by itself once it is solved.
 * Which ones were read is remembered in this browser.
 */
@Injectable({
	providedIn: 'root'
})
export class NotificationService {
	//+===================== SERVICES =====================+\\
	private readonly userApiService: UserAPIService = inject(UserAPIService)
	private readonly budgetService: BudgetService = inject(BudgetService)
	private readonly goalService: GoalService = inject(GoalService)
	private readonly scheduledJobService: ScheduledJobService = inject(ScheduledJobService)
	private readonly accountMetrics: AccountMetricsService = inject(AccountMetricsService)

	private readonly currencyPipe: CurrencyPipe = new CurrencyPipe('es-MX')

	//+===================== SUBJECTS =====================+\\
	private readonly notifications$: BehaviorSubject<appNotification[]> = new BehaviorSubject<appNotification[]>([])

	private idUser: number = 0
	private request: Subscription | null = null

	/**
	 * The current notices, the most pressing first.
	 *
	 * @public
	 * @returns {Observable<appNotification[]>}
	 */
	public get notifications(): Observable<appNotification[]> {
		return this.notifications$.asObservable()
	}

	/**
	 * How many notices have not been read.
	 *
	 * @public
	 * @returns {Observable<number>}
	 */
	public get unread(): Observable<number> {
		return this.notifications$.pipe(map((items: appNotification[]) => items.filter((item: appNotification) => !item.isRead).length))
	}

	/**
	 * Works out the notices again.
	 *
	 * @public
	 * @param {number} idUser - The signed in user.
	 * @returns {void}
	 */
	public refresh(idUser: number): void {
		// The notices of one user must not stay on screen for the next one
		if (idUser !== this.idUser) this.notifications$.next([])

		this.idUser = idUser
		this.request?.unsubscribe()

		if (idUser === 0) return

		this.request = forkJoin({
			accounts: this.userApiService.getAccountsUser(idUser),
			budgets: this.budgetService.getBudgets(this.currentMonth()),
			goals: this.goalService.getGoals(),
			jobs: this.scheduledJobService.getJobs(true)
		}).subscribe(
			({ accounts, budgets, goals, jobs }: { accounts: Account[]; budgets: budgetOverview; goals: goalItem[]; jobs: scheduledJob[] | null }) => {
				const read: string[] = this.loadRead()

				this.notifications$.next(
					[...this.fromCards(accounts), ...this.fromBudgets(budgets.budgets), ...this.fromGoals(goals), ...this.fromJobs(jobs ?? [])]
						.map((item: appNotification) => ({ ...item, isRead: read.includes(item.id) }))
						.sort((first: appNotification, second: appNotification) => SEVERITY_ORDER[first.severity] - SEVERITY_ORDER[second.severity])
				)
			}
		)
	}

	/**
	 * Marks one notice as read.
	 *
	 * @public
	 * @param {string} id - Notice to mark.
	 * @returns {void}
	 */
	public markAsRead(id: string): void {
		this.update(this.notifications$.value.map((item: appNotification) => (item.id === id ? { ...item, isRead: true } : item)))
	}

	/**
	 * Marks every notice as read.
	 *
	 * @public
	 * @returns {void}
	 */
	public markAllAsRead(): void {
		this.update(this.notifications$.value.map((item: appNotification) => ({ ...item, isRead: true })))
	}

	//&====================== SOURCES ======================&\\
	/**
	 * Cards with a payment that is late or close.
	 *
	 * @private
	 * @param {Account[]} accounts - Accounts of the user.
	 * @returns {appNotification[]}
	 */
	private fromCards(accounts: Account[]): appNotification[] {
		return this.accountMetrics
			.creditCards(accounts)
			.filter((card: creditCardStatus) => card.used > 0 && (card.urgency === 'overdue' || card.urgency === 'soon'))
			.map((card: creditCardStatus) => ({
				id: `card-${card.account.id}-${card.paymentDueDate?.toISOString().slice(0, 10)}-${card.urgency}`,
				icon: faCreditCard,
				severity: card.urgency === 'overdue' ? 'danger' : 'warning',
				title: card.urgency === 'overdue' ? `Pago vencido de ${card.name}` : `Pago próximo de ${card.name}`,
				detail: `Debes ${this.money(card.used)} · ${this.dueLabel(card.daysToDue ?? 0)}`,
				link: '/dashboard/cards',
				isRead: false
			}))
	}

	/**
	 * Budgets of the month that ran out or are about to.
	 *
	 * @private
	 * @param {budgetListItem[]} budgets - Budgets of the month.
	 * @returns {appNotification[]}
	 */
	private fromBudgets(budgets: budgetListItem[]): appNotification[] {
		return budgets
			.filter((budget: budgetListItem) => budget.amount > 0 && (budget.spent / budget.amount) * 100 >= BUDGET_WARNING_USAGE)
			.map((budget: budgetListItem) => {
				const isExceeded: boolean = budget.spent > budget.amount

				return {
					id: `budget-${budget.id}-${isExceeded ? 'exceeded' : 'warning'}`,
					icon: faHandHoldingDollar,
					severity: isExceeded ? 'danger' : 'warning',
					title: isExceeded ? `Te pasaste en ${budget.categoryName}` : `${budget.categoryName} está cerca del límite`,
					detail: `Llevas ${this.money(budget.spent)} de ${this.money(budget.amount)}`,
					link: '/dashboard/budgets',
					isRead: false
				}
			})
	}

	/**
	 * Unfinished goals whose deadline passed or is close.
	 *
	 * @private
	 * @param {goalItem[]} goals - Goals of the user.
	 * @returns {appNotification[]}
	 */
	private fromGoals(goals: goalItem[]): appNotification[] {
		return goals
			.map((goal: goalItem) => ({ goal, days: this.daysUntil(new Date(goal.targetDate)) }))
			.filter(({ goal, days }: { goal: goalItem; days: number }) => goal.currentAmount < goal.targetAmount && days <= GOAL_SOON_DAYS)
			.map(({ goal, days }: { goal: goalItem; days: number }) => ({
				id: `goal-${goal.id}-${goal.targetDate.slice(0, 10)}-${days < 0 ? 'overdue' : 'soon'}`,
				icon: faBullseye,
				severity: days < 0 ? 'danger' : 'info',
				title: days < 0 ? `Venció tu meta ${goal.name}` : `Tu meta ${goal.name} está por vencer`,
				detail: `Faltan ${this.money(goal.targetAmount - goal.currentAmount)} · ${this.dueLabel(days)}`,
				link: '/dashboard/goals',
				isRead: false
			}))
	}

	/**
	 * Movements that registered themselves a moment ago, so the user knows
	 * where they came from.
	 *
	 * @private
	 * @param {scheduledJob[]} jobs - Scheduled movements of the user.
	 * @returns {appNotification[]}
	 */
	private fromJobs(jobs: scheduledJob[]): appNotification[] {
		return jobs
			.map((job: scheduledJob) => ({ job, days: job.lastRunDate !== null ? -this.daysUntil(new Date(`${job.lastRunDate}T00:00:00`)) : Infinity }))
			.filter(({ days }: { days: number }) => days <= JOB_NEWS_DAYS)
			.map(({ job, days }: { job: scheduledJob; days: number }) => ({
				id: `job-${job.id}-${job.lastRunDate}`,
				icon: faCalendarCheck,
				severity: 'info',
				title: `Se registró ${job.name}`,
				detail: `${this.money(job.isIncome ? job.amount : -job.amount)} · ${days <= 0 ? 'hoy' : days === 1 ? 'ayer' : `hace ${days} días`}`,
				link: '/dashboard/transactions',
				isRead: false
			}))
	}

	//&======================= UTILS =======================&\\
	/**
	 * Publishes the notices and remembers which ones were read.
	 *
	 * Only the ones that still exist are kept, so the list does not grow forever.
	 *
	 * @private
	 * @param {appNotification[]} items - Notices to publish.
	 * @returns {void}
	 */
	private update(items: appNotification[]): void {
		this.notifications$.next(items)

		try {
			const read: string[] = items.filter((item: appNotification) => item.isRead).map((item: appNotification) => item.id)

			localStorage.setItem(this.storageKey, JSON.stringify(read))
		} catch {
			// Private windows can refuse the storage: the notices stay read until the page reloads
		}
	}

	/**
	 * Reads which notices were already read.
	 *
	 * @private
	 * @returns {string[]}
	 */
	private loadRead(): string[] {
		// What is on screen counts too, in case the storage is not available
		const current: string[] = this.notifications$.value.filter((item: appNotification) => item.isRead).map((item: appNotification) => item.id)

		try {
			const saved: unknown = JSON.parse(localStorage.getItem(this.storageKey) ?? '[]')

			return Array.isArray(saved) ? [...saved, ...current] : current
		} catch {
			return current
		}
	}

	/**
	 * Where the read notices are kept. One list per user, since two people can
	 * share the browser.
	 *
	 * @private
	 * @returns {string}
	 */
	private get storageKey(): string {
		return `readNotifications-${this.idUser}`
	}

	/**
	 * The month we are in, which is the period the budgets screen opens on.
	 *
	 * @private
	 * @returns {periodRange}
	 */
	private currentMonth(): periodRange {
		const today: Date = new Date()

		return {
			from: new Date(today.getFullYear(), today.getMonth(), 1),
			to: new Date(today.getFullYear(), today.getMonth() + 1, 0, 23, 59, 59, 999),
			label: ''
		}
	}

	/**
	 * Whole days from today to a date, ignoring the time of day.
	 *
	 * @private
	 * @param {Date} date - Target date.
	 * @returns {number} Negative when it already passed.
	 */
	private daysUntil(date: Date): number {
		const today: Date = new Date()

		return Math.round(
			(new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() -
				new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()) /
				MS_PER_DAY
		)
	}

	/**
	 * A deadline in words.
	 *
	 * @private
	 * @param {number} days - Days left; negative when it passed.
	 * @returns {string}
	 */
	private dueLabel(days: number): string {
		if (days === 0) return 'vence hoy'
		if (days === 1) return 'vence mañana'
		if (days === -1) return 'venció ayer'

		return days > 0 ? `vence en ${days} días` : `venció hace ${Math.abs(days)} días`
	}

	/**
	 * An amount of money, written the way the screens write it.
	 *
	 * @private
	 * @param {number} value - Amount to format.
	 * @returns {string}
	 */
	private money(value: number): string {
		return this.currencyPipe.transform(value, CURRENCY_CODE, 'symbol-narrow', '1.2-2') ?? ''
	}
}
