// - Angular Imports
import { Component, inject, OnDestroy, OnInit } from '@angular/core'
import { CommonModule } from '@angular/common'
import { FormsModule } from '@angular/forms'
import { ActivatedRoute } from '@angular/router'
import { distinctUntilChanged, filter, forkJoin, Observable, Subscription, switchMap } from 'rxjs'

// - FontAwesome Imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import {
	faAngleLeft,
	faAngleRight,
	faCheck,
	faChartPie,
	faPenToSquare,
	faPiggyBank,
	faPlus,
	faTrash,
	faTriangleExclamation,
	faWallet,
	faXmark
} from '@fortawesome/free-solid-svg-icons'

// - PrimeNG Imports
import { SkeletonModule } from 'primeng/skeleton'
import { ToastModule } from 'primeng/toast'
import { TooltipModule } from 'primeng/tooltip'

// - Constant's Imports
import { QUICK_ACTION } from '@shared/constants/global/routes/quickAction'
import { CURRENCY_CODE } from '@shared/constants/global/locale/locale'
import { MS_PER_DAY } from '@shared/constants/global/date/date'
import { BUDGET_WARNING_USAGE } from '@shared/constants/global/budget/budgetUsage'

// - Component's Imports
import { CategoryLabelComponent } from '@shared/components/data/category-label/category-label.component'
import { CardComponent } from '@shared/components/panel/card/card.component'

// - Util's Imports
import { roundMoney } from '@shared/utils/format/money'
import { buildMonthPeriod } from '@shared/utils/date/date'

// - Service's Imports
import { UnsavedChangesService } from '@core/services/forms/unsaved-changes.service'
import { UserService } from '@core/services/auth/user/user.service'
import { DataEventsService } from '@core/services/events/data-events.service'
import { BudgetService } from '@core/services/api/budget/budget.service'
import { CategoryService } from '@core/services/api/category/category.service'
import { ToastMessageService } from '@core/services/messageService/toast-message.service'

// - Model's Imports
import { category } from '@shared/models/category/category'

// - Interface's Imports
import { signInSummary } from '@shared/interfaces/dtos/auth/signIn.dto'
import { periodRange } from '@shared/interfaces/dtos/dashboard/dashboardSummary'
import {
	budgetCard,
	budgetListItem,
	budgetPace,
	budgetPayload,
	budgetState,
	budgetVerdict,
	unbudgetedCategory
} from '@shared/interfaces/dtos/budget/budget'

// - Constant's Imports
import { isIncomeCategoryType } from '@shared/constants/enums/categoryType/enumCategoryType'

/**
 * How far the spending may run ahead of the elapsed time, in percentage
 * points, before the pace is called out.
 *
 * Without a band, a plan would read as broken on any day spending is not
 * perfectly linear, which is every day: rent leaves on the first.
 */
const PACE_TOLERANCE: number = 10

/**
 * Budgets screen.
 *
 * A budget screen has one question to answer, and it is not "how much have I
 * spent": it is "am I going to make it to the end of the month". So the
 * headline is the pace — what share of the plan is gone against what share of
 * the month — and every category card carries what can still be spent per day
 * rather than only a percentage.
 *
 * The second thing it owes the user is the gap in the plan: categories that
 * are being spent on with no budget capping them. Those come from the API with
 * a suggested amount drawn from the user's own history, so budgeting one is a
 * single click instead of a guess.
 */
@Component({
	selector: 'app-budgets',
	standalone: true,
	imports: [CommonModule, FormsModule, FontAwesomeModule, CardComponent, CategoryLabelComponent, SkeletonModule, ToastModule, TooltipModule],
	templateUrl: './budgets.component.html',
	styleUrl: './budgets.component.scss'
})
export class BudgetsComponent implements OnInit, OnDestroy {
	//+===================== SERVICES =====================+\\
	private readonly userService: UserService = inject(UserService)
	private readonly dataEvents: DataEventsService = inject(DataEventsService)
	private readonly unsavedChanges: UnsavedChangesService = inject(UnsavedChangesService)
	private readonly route: ActivatedRoute = inject(ActivatedRoute)
	private readonly budgetService: BudgetService = inject(BudgetService)
	private readonly categoryService: CategoryService = inject(CategoryService)
	private readonly toastMessage: ToastMessageService = inject(ToastMessageService)

	//+================ TEMPLATE CONSTANTS ================+\\
	public readonly currencyCode: string = CURRENCY_CODE

	public readonly icons = {
		previous: faAngleLeft,
		next: faAngleRight,
		add: faPlus,
		edit: faPenToSquare,
		remove: faTrash,
		confirm: faCheck,
		cancel: faXmark,
		plan: faPiggyBank,
		available: faWallet,
		exceeded: faTriangleExclamation,
		unbudgeted: faChartPie
	}

	/** Fixed length list so the template can repeat a skeleton. */
	public readonly skeletonSlots: readonly number[] = [1, 2, 3, 4]

	//+====================== STATE =======================+\\
	public isLoading: boolean = true

	/** Month the screen is scoped to. */
	public period!: periodRange

	public pace: budgetPace = this.emptyPace()
	public cards: budgetCard[] = []
	public unbudgeted: unbudgetedCategory[] = []

	/** Expense categories with no budget in this period, for the form. */
	public availableCategories: category[] = []

	//+==================== FORM STATE =====================+\\
	public isFormOpen: boolean = false
	public formCategory: number | null = null
	public formAmount: number | null = null
	public isSaving: boolean = false

	/** Budget whose amount is being edited in place, if any. */
	public editingId: number | null = null
	public editAmount: number | null = null

	/** Budget awaiting delete confirmation, if any. */
	public pendingRemoval: number | null = null
	public removingBudget: number | null = null

	private idUser: number = 0
	private allCategories: category[] = []
	private readonly subscriptions: Subscription = new Subscription()

	//&==================== LIFE CYCLES ====================&\\
	constructor() {
		this.unsavedChanges.watch(() => this.hasChanges)
	}

	/**
	 * Resolves the signed in user, then loads the current month.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnInit(): void {
		this.period = buildMonthPeriod(new Date())

		this.subscriptions.add(
			this.userService.getUser
				.pipe(
					filter((user: signInSummary) => user.id > 0),
					distinctUntilChanged((previous: signInSummary, current: signInSummary) => previous.id === current.id),
					switchMap((user: signInSummary) => {
						this.idUser = user.id
						return this.request()
					})
				)
				.subscribe((result: budgetPayload) => {
					this.apply(result)
					if (this.route.snapshot.queryParamMap.get(QUICK_ACTION.param) === QUICK_ACTION.create) this.openForm()
				})
		)
		this.subscriptions.add(this.dataEvents.changes.subscribe(() => this.reload()))
	}

	/**
	 * Releases every subscription opened by the screen.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnDestroy(): void {
		this.subscriptions.unsubscribe()
	}

	//&====================== PERIOD =======================&\\
	/**
	 * Whether the screen is showing the month we are currently in.
	 *
	 * @public
	 * @returns {boolean}
	 */
	public get isCurrentPeriod(): boolean {
		const today: Date = new Date()

		return this.period.from.getFullYear() === today.getFullYear() && this.period.from.getMonth() === today.getMonth()
	}

	/**
	 * Moves the screen one month back.
	 *
	 * @public
	 * @returns {void}
	 */
	public previousPeriod(): void {
		this.shiftPeriod(-1)
	}

	/**
	 * Moves the screen one month forward.
	 *
	 * Unlike the ledger, this one may go past the current month: budgeting next
	 * month before it starts is the normal way to use the screen.
	 *
	 * @public
	 * @returns {void}
	 */
	public nextPeriod(): void {
		this.shiftPeriod(1)
	}

	//&==================== TEMPLATE =======================&\\
	/**
	 * How many categories are over their amount.
	 *
	 * @public
	 * @returns {number}
	 */
	public get exceededCount(): number {
		return this.cards.filter((card: budgetCard) => card.state === 'exceeded').length
	}

	/**
	 * Background utility for a meter fill, by state.
	 *
	 * @public
	 * @param {budgetState} state - State of the budget.
	 * @returns {string}
	 */
	public meterClass(state: budgetState): string {
		if (state === 'exceeded') return 'bg-danger'
		if (state === 'warning') return 'bg-warning'

		return 'bg-success'
	}

	/**
	 * Text colour for a figure, by state.
	 *
	 * @public
	 * @param {budgetState} state - State of the budget.
	 * @returns {string}
	 */
	public stateTextClass(state: budgetState): string {
		if (state === 'exceeded') return 'text-danger'
		if (state === 'warning') return 'text-warning'

		return 'text-success'
	}

	/**
	 * Label of a budget's state.
	 *
	 * @public
	 * @param {budgetState} state - State of the budget.
	 * @returns {string}
	 */
	public stateLabel(state: budgetState): string {
		if (state === 'exceeded') return $localize`Excedido`
		if (state === 'warning') return $localize`Cerca del límite`

		return $localize`Al día`
	}

	/**
	 * The pace, in words.
	 *
	 * @public
	 * @param {budgetVerdict} verdict - Reading of the pace.
	 * @returns {string}
	 */
	public verdictLabel(verdict: budgetVerdict): string {
		if (verdict === 'noPlan') return $localize`Sin presupuesto definido`
		if (verdict === 'exceeded') return $localize`Excediste el plan`
		if (verdict === 'overspending') return $localize`Vas gastando de más`
		if (verdict === 'under') return $localize`Vas por debajo del plan`

		return $localize`Vas al ritmo`
	}

	/**
	 * Text colour of the pace verdict.
	 *
	 * @public
	 * @param {budgetVerdict} verdict - Reading of the pace.
	 * @returns {string}
	 */
	public verdictTextClass(verdict: budgetVerdict): string {
		if (verdict === 'exceeded' || verdict === 'overspending') return 'text-danger'
		if (verdict === 'under') return 'text-success'

		return 'text-base-color-secundary'
	}

	//&====================== ACTIONS ======================&\\
	/**
	 * Opens the new budget form.
	 *
	 * @public
	 * @returns {void}
	 */
	public openForm(): void {
		this.isFormOpen = true
		this.formCategory = null
		this.formAmount = null
	}

	/**
	 * Closes the new budget form without saving.
	 *
	 * @public
	 * @returns {void}
	 */
	public closeForm(): void {
		this.isFormOpen = false
		this.formCategory = null
		this.formAmount = null
	}

	/**
	 * Creates the budget described by the form.
	 *
	 * @public
	 * @returns {void}
	 */
	public saveForm(): void {
		if (this.formCategory === null || this.formAmount === null || this.formAmount <= 0 || this.isSaving) return

		this.create(this.formCategory, this.formAmount, () => this.closeForm())
	}

	/**
	 * Budgets a category that had none, at the suggested amount.
	 *
	 * @public
	 * @param {unbudgetedCategory} item - Category to budget.
	 * @returns {void}
	 */
	public budgetSuggested(item: unbudgetedCategory): void {
		const amount: number = item.suggested > 0 ? item.suggested : item.spent
		if (amount <= 0 || this.isSaving) return

		this.create(item.idCategory, amount)
	}

	/**
	 * Starts editing a budget's amount in place.
	 *
	 * @public
	 * @param {budgetCard} card - Budget to edit.
	 * @returns {void}
	 */
	public startEdit(card: budgetCard): void {
		this.pendingRemoval = null
		this.editingId = card.id
		this.editAmount = card.amount
	}

	/**
	 * Abandons the edit.
	 *
	 * @public
	 * @returns {void}
	 */
	public cancelEdit(): void {
		this.editingId = null
		this.editAmount = null
	}

	/**
	 * Saves the edited amount.
	 *
	 * @public
	 * @param {budgetCard} card - Budget being edited.
	 * @returns {void}
	 */
	public saveEdit(card: budgetCard): void {
		if (this.editAmount === null || this.editAmount <= 0 || this.isSaving) return

		if (this.editAmount === card.amount) {
			this.cancelEdit()
			return
		}

		this.isSaving = true

		this.subscriptions.add(
			this.budgetService.updateBudget(card.id, { amount: this.editAmount }).subscribe((done: boolean) => {
				this.isSaving = false
				if (!done) return

				this.toastMessage.add('success', $localize`Presupuesto actualizado`, $localize`Se actualizó el presupuesto de ${card.categoryName}.`)
				this.cancelEdit()
				this.dataEvents.notify()
			})
		)
	}

	/**
	 * Asks for confirmation before deleting a budget.
	 *
	 * @public
	 * @param {number} id - Budget to delete.
	 * @returns {void}
	 */
	public askRemove(id: number): void {
		this.cancelEdit()
		this.pendingRemoval = id
	}

	/**
	 * Drops the delete confirmation.
	 *
	 * @public
	 * @returns {void}
	 */
	public cancelRemove(): void {
		this.pendingRemoval = null
	}

	/**
	 * Deletes a budget.
	 *
	 * @public
	 * @param {budgetCard} card - Budget to delete.
	 * @returns {void}
	 */
	public confirmRemove(card: budgetCard): void {
		this.removingBudget = card.id

		this.subscriptions.add(
			this.budgetService.deleteBudget(card.id).subscribe((done: boolean) => {
				this.removingBudget = null
				this.pendingRemoval = null
				if (!done) return

				this.toastMessage.add('success', $localize`Presupuesto eliminado`, $localize`Se eliminó el presupuesto de ${card.categoryName}.`)
				this.dataEvents.notify()
			})
		)
	}

	//&====================== PRIVATE ======================&\\
	/**
	 * Whether something typed, in the form or in the row being edited, is not
	 * saved yet.
	 *
	 * @private
	 * @returns {boolean}
	 */
	private get hasChanges(): boolean {
		if (this.isFormOpen && (this.formCategory !== null || this.formAmount !== null)) return true

		const edited: budgetCard | undefined = this.cards.find((card: budgetCard) => card.id === this.editingId)

		return edited !== undefined && this.editAmount !== edited.amount
	}

	/**
	 * Requests the overview plus the category catalogue.
	 *
	 * @private
	 * @returns {Observable<budgetPayload>}
	 */
	private request(): Observable<budgetPayload> {
		this.isLoading = true

		return forkJoin({
			overview: this.budgetService.getBudgets(this.period),
			categories: this.categoryService.getCategories()
		})
	}

	/**
	 * Stores the responses and recomputes everything derived from them.
	 *
	 * @private
	 * @param {budgetPayload} result - The two responses.
	 * @returns {void}
	 */
	private apply(result: budgetPayload): void {
		this.allCategories = result.categories
		this.unbudgeted = result.overview.unbudgeted
		this.cards = this.toCards(result.overview.budgets)
		this.pace = this.toPace(result.overview.budgets)
		this.availableCategories = this.toAvailableCategories(result.overview.budgets)

		this.isLoading = false
	}

	/**
	 * Reloads the current period after a change.
	 *
	 * @private
	 * @returns {void}
	 */
	private reload(): void {
		if (this.idUser === 0) return

		this.subscriptions.add(this.request().subscribe((result: budgetPayload) => this.apply(result)))
	}

	/**
	 * Creates a budget for the period on screen.
	 *
	 * @private
	 * @param {number} idCategory - Category to budget.
	 * @param {number} amount - Amount of the budget.
	 * @param {() => void} [onDone] - Run after a successful create.
	 * @returns {void}
	 */
	private create(idCategory: number, amount: number, onDone?: () => void): void {
		this.isSaving = true

		const payload = {
			idCategory: idCategory,
			amount: amount,
			startDate: this.period.from.toISOString(),
			endDate: this.period.to.toISOString()
		}

		this.subscriptions.add(
			this.budgetService.createBudget(payload).subscribe((done: boolean) => {
				this.isSaving = false
				if (!done) return

				this.toastMessage.add('success', $localize`Presupuesto creado`, $localize`El presupuesto se registró correctamente.`)
				if (onDone !== undefined) onDone()
				this.dataEvents.notify()
			})
		)
	}

	/**
	 * Works out, for each budget, everything the card shows.
	 *
	 * Sorted by how much attention it needs: exceeded first, then by share
	 * used. A plan is read to find the problem, not alphabetically.
	 *
	 * @private
	 * @param {budgetListItem[]} budgets - Budgets of the period.
	 * @returns {budgetCard[]}
	 */
	private toCards(budgets: budgetListItem[]): budgetCard[] {
		return budgets
			.map((budget: budgetListItem) => {
				const usage: number = budget.amount > 0 ? (budget.spent / budget.amount) * 100 : 0
				const remaining: number = Math.max(budget.amount - budget.spent, 0)
				const daysLeft: number = this.daysLeftUntil(new Date(budget.endDate))

				return {
					id: budget.id,
					idCategory: budget.idCategory,
					categoryName: budget.categoryName,
					isOwnCategory: budget.isOwnCategory,
					idCategoryType: budget.idCategoryType,
					amount: budget.amount,
					spent: budget.spent,
					remaining: roundMoney(remaining),
					overspent: roundMoney(Math.max(budget.spent - budget.amount, 0)),
					usage: Math.round(usage),
					usageBar: Math.min(Math.round(usage), 100),
					state: this.stateOf(usage),
					dailyAllowance: daysLeft > 0 ? roundMoney(remaining / daysLeft) : 0
				}
			})
			.sort((first: budgetCard, second: budgetCard) => {
				if (first.state === 'exceeded' && second.state !== 'exceeded') return -1
				if (second.state === 'exceeded' && first.state !== 'exceeded') return 1

				return second.usage - first.usage
			})
	}

	/**
	 * The headline figures: how much of the plan is gone against how much of
	 * the month is gone.
	 *
	 * @private
	 * @param {budgetListItem[]} budgets - Budgets of the period.
	 * @returns {budgetPace}
	 */
	private toPace(budgets: budgetListItem[]): budgetPace {
		const budgeted: number = roundMoney(budgets.reduce((sum: number, budget: budgetListItem) => sum + budget.amount, 0))
		const spent: number = roundMoney(budgets.reduce((sum: number, budget: budgetListItem) => sum + budget.spent, 0))
		const available: number = roundMoney(budgeted - spent)

		const usage: number = budgeted > 0 ? (spent / budgeted) * 100 : 0
		const elapsed: number = this.elapsedShare()
		const daysLeft: number = this.daysLeftUntil(this.period.to)

		return {
			budgeted: budgeted,
			spent: spent,
			available: available,
			usage: Math.round(usage),
			usageBar: Math.min(Math.round(usage), 100),
			elapsed: Math.round(elapsed),
			daysLeft: daysLeft,
			dailyAllowance: available > 0 && daysLeft > 0 ? roundMoney(available / daysLeft) : 0,
			verdict: this.verdictOf(budgeted, usage, elapsed)
		}
	}

	/**
	 * Expense categories that have no budget in this period.
	 *
	 * Income categories are left out: a budget caps spending, so there is
	 * nothing for one to cap on a salary.
	 *
	 * @private
	 * @param {budgetListItem[]} budgets - Budgets of the period.
	 * @returns {category[]}
	 */
	private toAvailableCategories(budgets: budgetListItem[]): category[] {
		const budgeted: Set<number> = new Set(budgets.map((budget: budgetListItem) => budget.idCategory))

		return this.allCategories.filter((item: category) => !isIncomeCategoryType(item.idCategoryType) && !budgeted.has(item.id))
	}

	/**
	 * State of a budget from the share of it already used.
	 *
	 * @private
	 * @param {number} usage - Share used, as a percentage.
	 * @returns {budgetState}
	 */
	private stateOf(usage: number): budgetState {
		if (usage > 100) return 'exceeded'
		if (usage >= BUDGET_WARNING_USAGE) return 'warning'

		return 'onTrack'
	}

	/**
	 * Reads the pace: spending against time, inside a tolerance band.
	 *
	 * @private
	 * @param {number} budgeted - Total planned.
	 * @param {number} usage - Share of the plan used.
	 * @param {number} elapsed - Share of the period elapsed.
	 * @returns {budgetVerdict}
	 */
	private verdictOf(budgeted: number, usage: number, elapsed: number): budgetVerdict {
		if (budgeted <= 0) return 'noPlan'
		if (usage > 100) return 'exceeded'
		if (usage > elapsed + PACE_TOLERANCE) return 'overspending'
		if (usage < elapsed - PACE_TOLERANCE) return 'under'

		return 'onPace'
	}

	/**
	 * Share of the period already elapsed, as a percentage.
	 *
	 * A past month is wholly elapsed and a future one has not started, so the
	 * pace of a month that is not the current one is not a live reading.
	 *
	 * @private
	 * @returns {number}
	 */
	private elapsedShare(): number {
		const today: Date = new Date()

		if (today > this.period.to) return 100
		if (today < this.period.from) return 0

		const total: number = this.period.to.getTime() - this.period.from.getTime()
		if (total <= 0) return 100

		return ((today.getTime() - this.period.from.getTime()) / total) * 100
	}

	/**
	 * Whole days from today to a date, today included, floored at zero. A month
	 * that has not started is counted from its first day, not from today.
	 *
	 * @private
	 * @param {Date} end - Last day of the window.
	 * @returns {number}
	 */
	private daysLeftUntil(end: Date): number {
		const today: Date = new Date()
		const startOfToday: Date = new Date(today.getFullYear(), today.getMonth(), today.getDate())
		const start: Date = this.period.from > startOfToday ? this.period.from : startOfToday
		const endOfDay: Date = new Date(end.getFullYear(), end.getMonth(), end.getDate())

		const days: number = Math.round((endOfDay.getTime() - start.getTime()) / MS_PER_DAY) + 1

		return Math.max(days, 0)
	}

	/**
	 * Moves the period by a number of months and reloads it.
	 *
	 * @private
	 * @param {number} months - Months to add; negative goes back.
	 * @returns {void}
	 */
	private shiftPeriod(months: number): void {
		if (this.idUser === 0) return

		this.period = buildMonthPeriod(new Date(this.period.from.getFullYear(), this.period.from.getMonth() + months, 1))
		this.closeForm()
		this.cancelEdit()
		this.cancelRemove()

		this.subscriptions.add(this.request().subscribe((result: budgetPayload) => this.apply(result)))
	}

	/**
	 * A pace with everything at zero, for the first render.
	 *
	 * @private
	 * @returns {budgetPace}
	 */
	private emptyPace(): budgetPace {
		return {
			budgeted: 0,
			spent: 0,
			available: 0,
			usage: 0,
			usageBar: 0,
			elapsed: 0,
			daysLeft: 0,
			dailyAllowance: 0,
			verdict: 'noPlan'
		}
	}
}
