// - Angular Imports
import { Component, inject, OnDestroy, OnInit } from '@angular/core'
import { CommonModule } from '@angular/common'
import { FormsModule } from '@angular/forms'
import { distinctUntilChanged, filter, Observable, Subscription, switchMap } from 'rxjs'

// - FontAwesome Imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import {
	faCheck,
	faCircleCheck,
	faFlagCheckered,
	faMinus,
	faPenToSquare,
	faPiggyBank,
	faPlus,
	faTrash,
	faTriangleExclamation,
	faXmark
} from '@fortawesome/free-solid-svg-icons'

// - PrimeNG Imports
import { SkeletonModule } from 'primeng/skeleton'
import { ToastModule } from 'primeng/toast'
import { TooltipModule } from 'primeng/tooltip'

// - Component's Imports
import { DateFieldComponent } from '@shared/components/form/date-field/date-field.component'
import { CardComponent } from '@shared/components/panel/card/card.component'

// - Util's Imports
import { formatMoney, roundMoney } from '@shared/utils/format/money'
import { toInputDate } from '@shared/utils/date/date'

// - Constant's Imports
import { CURRENCY_CODE } from '@shared/constants/global/locale/locale'
import { MS_PER_DAY } from '@shared/constants/global/date/date'
import { FIELD_LIMITS } from '@shared/constants/global/forms/fieldLimits'

// - Service's Imports
import { UnsavedChangesService } from '@core/services/forms/unsaved-changes.service'
import { UserService } from '@core/services/auth/user/user.service'
import { DataEventsService } from '@core/services/events/data-events.service'
import { GoalService } from '@core/services/api/goal/goal.service'
import { ToastMessageService } from '@core/services/messageService/toast-message.service'

// - Interface's Imports
import { signInSummary } from '@shared/interfaces/dtos/auth/signIn.dto'
import { goalCard, goalItem, goalsSummary, goalState } from '@shared/interfaces/dtos/goal/goal'

/** Average days in a month, used to turn a deadline into monthly instalments. */
const DAYS_PER_MONTH: number = 30.44

/**
 * How far the saving may lag the elapsed time, in percentage points, before a
 * goal is called out as at risk.
 *
 * Without a band, a goal would read as failing the day after it is created,
 * when no time has passed and nothing has been saved yet.
 */
const PACE_TOLERANCE: number = 15

/**
 * Goals screen.
 *
 * A goal is a target plus a deadline, so the question it has to answer is not
 * "how much have I saved" but "how much do I have to put aside each month to
 * arrive on time". That figure is on every card, and the total of it is the
 * headline: it is the only number here the user can act on this week.
 *
 * Progress is read against the goal's own timeline rather than against the
 * target alone, which is why each meter carries a marker at the share of the
 * time already spent. 20% saved is excellent in the first month of a year-long
 * goal and a problem in the eleventh.
 *
 * Money is moved through a contribution rather than by writing the balance:
 * the screen sends the movement and the server adds it, so two contributions
 * from two tabs both land.
 */
@Component({
	selector: 'app-goals',
	standalone: true,
	imports: [CommonModule, FormsModule, FontAwesomeModule, CardComponent, DateFieldComponent, SkeletonModule, ToastModule, TooltipModule],
	templateUrl: './goals.component.html',
	styleUrl: './goals.component.scss'
})
export class GoalsComponent implements OnInit, OnDestroy {
	//+===================== SERVICES =====================+\\
	private readonly userService: UserService = inject(UserService)
	private readonly dataEvents: DataEventsService = inject(DataEventsService)
	private readonly unsavedChanges: UnsavedChangesService = inject(UnsavedChangesService)
	private readonly goalService: GoalService = inject(GoalService)
	private readonly toastMessage: ToastMessageService = inject(ToastMessageService)

	//+================ TEMPLATE CONSTANTS ================+\\
	public readonly currencyCode: string = CURRENCY_CODE
	public readonly limits = FIELD_LIMITS

	public readonly icons = {
		add: faPlus,
		contribute: faPlus,
		withdraw: faMinus,
		edit: faPenToSquare,
		remove: faTrash,
		confirm: faCheck,
		cancel: faXmark,
		goal: faPiggyBank,
		achieved: faCircleCheck,
		atRisk: faTriangleExclamation,
		finish: faFlagCheckered
	}

	/** Fixed length list so the template can repeat a skeleton. */
	public readonly skeletonSlots: readonly number[] = [1, 2, 3]

	//+====================== STATE =======================+\\
	public isLoading: boolean = true

	public summary: goalsSummary = this.emptySummary()
	public cards: goalCard[] = []

	//+==================== FORM STATE =====================+\\
	public isFormOpen: boolean = false
	public formName: string = ''
	public formTarget: number | null = null
	public formCurrent: number | null = null
	public formDate: string = ''
	public isSaving: boolean = false

	/** Goal receiving a contribution right now, if any. */
	public contributingId: number | null = null
	public contributionAmount: number | null = null

	/** Goal whose name, target or deadline is being edited, if any. */
	public editingId: number | null = null
	public editName: string = ''
	public editTarget: number | null = null
	public editDate: string = ''

	/** Goal awaiting delete confirmation, if any. */
	public pendingRemoval: number | null = null
	public removingGoal: number | null = null

	private idUser: number = 0
	private readonly subscriptions: Subscription = new Subscription()

	//&==================== LIFE CYCLES ====================&\\
	constructor() {
		this.unsavedChanges.watch(() => this.hasChanges)
	}

	/**
	 * Resolves the signed in user, then loads the goals.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnInit(): void {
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
				.subscribe((goals: goalItem[]) => this.apply(goals))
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

	//&==================== TEMPLATE =======================&\\
	/**
	 * Background utility for a meter fill, by state.
	 *
	 * @public
	 * @param {goalState} state - State of the goal.
	 * @returns {string}
	 */
	public meterClass(state: goalState): string {
		if (state === 'achieved') return 'bg-success'
		if (state === 'overdue') return 'bg-danger'
		if (state === 'atRisk') return 'bg-warning'

		return 'bg-primary-400'
	}

	/**
	 * Text colour for a figure, by state.
	 *
	 * @public
	 * @param {goalState} state - State of the goal.
	 * @returns {string}
	 */
	public stateTextClass(state: goalState): string {
		if (state === 'achieved') return 'text-success'
		if (state === 'overdue') return 'text-danger'
		if (state === 'atRisk') return 'text-warning'

		return 'text-base-color-secundary'
	}

	/**
	 * Label of a goal's state.
	 *
	 * @public
	 * @param {goalState} state - State of the goal.
	 * @returns {string}
	 */
	public stateLabel(state: goalState): string {
		if (state === 'achieved') return $localize`Cumplida`
		if (state === 'overdue') return $localize`Vencida`
		if (state === 'atRisk') return $localize`Atrasada`

		return $localize`En curso`
	}

	/**
	 * What the goal still needs, in words, so the card says what to do rather
	 * than only how it is going.
	 *
	 * @public
	 * @param {goalCard} card - Goal being rendered.
	 * @returns {string}
	 */
	public requirementLabel(card: goalCard): string {
		if (card.state === 'achieved') return $localize`Meta cumplida`
		if (card.daysOverdue > 0) return $localize`Venció hace ${card.daysOverdue} ${card.daysOverdue === 1 ? $localize`día` : $localize`días`}`
		if (card.daysLeft === 0) return $localize`Vence hoy`
		if (card.daysLeft <= Math.round(DAYS_PER_MONTH)) return $localize`Último mes para completarla`

		return $localize`Aparta ${formatMoney(card.requiredMonthly, 0)} al mes para llegar`
	}

	//&====================== ACTIONS ======================&\\
	/**
	 * Opens the new goal form, with the deadline defaulted a year out.
	 *
	 * @public
	 * @returns {void}
	 */
	public openForm(): void {
		this.closeAllRows()

		this.isFormOpen = true
		this.formName = ''
		this.formTarget = null
		this.formCurrent = null
		this.formDate = this.defaultDeadline
	}

	/**
	 * Closes the new goal form without saving.
	 *
	 * @public
	 * @returns {void}
	 */
	public closeForm(): void {
		this.isFormOpen = false
		this.formName = ''
		this.formTarget = null
		this.formCurrent = null
		this.formDate = ''
	}

	/**
	 * Whether the new goal form can be submitted.
	 *
	 * @public
	 * @returns {boolean}
	 */
	public get isFormValid(): boolean {
		if (this.formName.trim() === '' || this.formTarget === null || this.formTarget <= 0 || this.formDate === '') return false
		if (this.formCurrent !== null && this.formCurrent > this.formTarget) return false

		return new Date(this.formDate).getTime() > Date.now()
	}

	/**
	 * Creates the goal described by the form.
	 *
	 * @public
	 * @returns {void}
	 */
	public saveForm(): void {
		if (!this.isFormValid || this.isSaving || this.formTarget === null) return

		this.isSaving = true

		const payload = {
			name: this.formName.trim(),
			targetAmount: this.formTarget,
			currentAmount: this.formCurrent ?? 0,
			targetDate: this.fromInputDate(this.formDate).toISOString()
		}

		this.subscriptions.add(
			this.goalService.createGoal(payload).subscribe((done: boolean) => {
				this.isSaving = false
				if (!done) return

				this.toastMessage.add('success', $localize`Meta creada`, $localize`Se registró la meta ${payload.name}.`)
				this.closeForm()
				this.dataEvents.notify()
			})
		)
	}

	/**
	 * Opens the contribution field of a goal.
	 *
	 * @public
	 * @param {goalCard} card - Goal to move money into.
	 * @returns {void}
	 */
	public startContribution(card: goalCard): void {
		this.closeAllRows()

		this.contributingId = card.id
		this.contributionAmount = null
	}

	/**
	 * Abandons the contribution.
	 *
	 * @public
	 * @returns {void}
	 */
	public cancelContribution(): void {
		this.contributingId = null
		this.contributionAmount = null
	}

	/**
	 * Registers the contribution.
	 *
	 * @public
	 * @param {goalCard} card - Goal receiving the money.
	 * @returns {void}
	 */
	public saveContribution(card: goalCard): void {
		if (this.contributionAmount === null || this.contributionAmount === 0 || this.isSaving) return

		const amount: number = this.contributionAmount
		this.isSaving = true

		this.subscriptions.add(
			this.goalService.contribute(card.id, amount).subscribe((done: boolean) => {
				this.isSaving = false
				if (!done) return

				const verb: string = amount > 0 ? $localize`Abono registrado` : $localize`Retiro registrado`
				this.toastMessage.add('success', verb, $localize`${formatMoney(Math.abs(amount), 0)} en ${card.name}.`)
				this.cancelContribution()
				this.dataEvents.notify()
			})
		)
	}

	/**
	 * Starts editing a goal's name, target and deadline.
	 *
	 * @public
	 * @param {goalCard} card - Goal to edit.
	 * @returns {void}
	 */
	public startEdit(card: goalCard): void {
		this.closeAllRows()

		this.editingId = card.id
		this.editName = card.name
		this.editTarget = card.targetAmount
		this.editDate = toInputDate(card.targetDate)
	}

	/**
	 * Abandons the edit.
	 *
	 * @public
	 * @returns {void}
	 */
	public cancelEdit(): void {
		this.editingId = null
		this.editName = ''
		this.editTarget = null
		this.editDate = ''
	}

	/**
	 * Whether the edit of a goal can be submitted.
	 *
	 * @public
	 * @param {goalCard} card - Goal being edited.
	 * @returns {boolean}
	 */
	public isEditValid(card: goalCard): boolean {
		if (this.editName.trim() === '' || this.editTarget === null || this.editTarget <= 0 || this.editDate === '') return false

		// The API refuses a target below what is already saved, so the button
		// is disabled here rather than letting the request come back as an error.
		return this.editTarget >= card.currentAmount
	}

	/**
	 * Saves the edited goal.
	 *
	 * @public
	 * @param {goalCard} card - Goal being edited.
	 * @returns {void}
	 */
	public saveEdit(card: goalCard): void {
		if (!this.isEditValid(card) || this.isSaving || this.editTarget === null) return

		this.isSaving = true

		const payload = {
			name: this.editName.trim(),
			targetAmount: this.editTarget,
			targetDate: this.fromInputDate(this.editDate).toISOString()
		}

		this.subscriptions.add(
			this.goalService.updateGoal(card.id, payload).subscribe((done: boolean) => {
				this.isSaving = false
				if (!done) return

				this.toastMessage.add('success', $localize`Meta actualizada`, $localize`Se actualizó ${payload.name}.`)
				this.cancelEdit()
				this.dataEvents.notify()
			})
		)
	}

	/**
	 * Asks for confirmation before deleting a goal.
	 *
	 * @public
	 * @param {number} id - Goal to delete.
	 * @returns {void}
	 */
	public askRemove(id: number): void {
		this.closeAllRows()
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
	 * Deletes a goal.
	 *
	 * @public
	 * @param {goalCard} card - Goal to delete.
	 * @returns {void}
	 */
	public confirmRemove(card: goalCard): void {
		this.removingGoal = card.id

		this.subscriptions.add(
			this.goalService.deleteGoal(card.id).subscribe((done: boolean) => {
				this.removingGoal = null
				this.pendingRemoval = null
				if (!done) return

				this.toastMessage.add('success', $localize`Meta eliminada`, $localize`Se eliminó ${card.name}.`)
				this.dataEvents.notify()
			})
		)
	}

	//&====================== PRIVATE ======================&\\
	/**
	 * Deadline the form starts with: a year from today.
	 *
	 * @private
	 * @returns {string}
	 */
	private get defaultDeadline(): string {
		return toInputDate(new Date(Date.now() + 365 * MS_PER_DAY))
	}

	/**
	 * Whether something typed, in the form or in any row, is not saved yet.
	 *
	 * @private
	 * @returns {boolean}
	 */
	private get hasChanges(): boolean {
		if (this.contributionAmount !== null) return true
		if (
			this.isFormOpen &&
			(this.formName !== '' || this.formTarget !== null || this.formCurrent !== null || this.formDate !== this.defaultDeadline)
		) {
			return true
		}

		const edited: goalCard | undefined = this.cards.find((card: goalCard) => card.id === this.editingId)
		if (edited === undefined) return false

		return this.editName !== edited.name || this.editTarget !== edited.targetAmount || this.editDate !== toInputDate(edited.targetDate)
	}

	/**
	 * Requests the goals.
	 *
	 * @private
	 * @returns {Observable<goalItem[]>}
	 */
	private request(): Observable<goalItem[]> {
		this.isLoading = true

		return this.goalService.getGoals()
	}

	/**
	 * Stores the response and recomputes everything derived from it.
	 *
	 * @private
	 * @param {goalItem[]} goals - The goals of the user.
	 * @returns {void}
	 */
	private apply(goals: goalItem[]): void {
		this.cards = this.toCards(goals)
		this.summary = this.toSummary(this.cards)

		this.isLoading = false
	}

	/**
	 * Reloads the goals after a change.
	 *
	 * @private
	 * @returns {void}
	 */
	private reload(): void {
		if (this.idUser === 0) return

		this.subscriptions.add(this.request().subscribe((goals: goalItem[]) => this.apply(goals)))
	}

	/**
	 * Closes every row level control, so only one is ever open at a time.
	 *
	 * @private
	 * @returns {void}
	 */
	private closeAllRows(): void {
		this.contributingId = null
		this.contributionAmount = null
		this.editingId = null
		this.pendingRemoval = null
	}

	/**
	 * Works out, for each goal, everything the card shows.
	 *
	 * Open goals keep the order the API gave them, which is by deadline, and
	 * the ones already met sink to the bottom: a finished goal is a record, not
	 * something to act on.
	 *
	 * @private
	 * @param {goalItem[]} goals - Goals of the user.
	 * @returns {goalCard[]}
	 */
	private toCards(goals: goalItem[]): goalCard[] {
		return goals
			.map((goal: goalItem) => {
				const targetDate: Date = new Date(goal.targetDate)
				const createdAt: Date = new Date(goal.createdAt)

				const remaining: number = Math.max(goal.targetAmount - goal.currentAmount, 0)
				const progress: number = goal.targetAmount > 0 ? Math.min((goal.currentAmount / goal.targetAmount) * 100, 100) : 0
				const daysLeft: number = this.daysBetween(new Date(), targetDate)
				const daysOverdue: number = this.daysBetween(targetDate, new Date())
				const elapsed: number = this.elapsedShare(createdAt, targetDate)
				const monthsLeft: number = Math.max(daysLeft / DAYS_PER_MONTH, 1)

				return {
					id: goal.id,
					name: goal.name,
					targetAmount: goal.targetAmount,
					currentAmount: goal.currentAmount,
					remaining: roundMoney(remaining),
					progress: Math.round(progress),
					elapsed: Math.round(elapsed),
					daysLeft: daysLeft,
					daysOverdue: daysOverdue,
					requiredMonthly: roundMoney(remaining / monthsLeft),
					state: this.stateOf(remaining, progress, elapsed, daysOverdue),
					targetDate: targetDate
				}
			})
			.sort((first: goalCard, second: goalCard) => {
				if (first.state === 'achieved' && second.state !== 'achieved') return 1
				if (second.state === 'achieved' && first.state !== 'achieved') return -1

				return first.targetDate.getTime() - second.targetDate.getTime()
			})
	}

	/**
	 * The headline figures across the goals that are still open.
	 *
	 * Met goals are left out of the totals on purpose: adding them would make
	 * the combined progress look healthier every time one is finished, which is
	 * the opposite of what the number is for.
	 *
	 * @private
	 * @param {goalCard[]} cards - Goals of the user.
	 * @returns {goalsSummary}
	 */
	private toSummary(cards: goalCard[]): goalsSummary {
		const open: goalCard[] = cards.filter((card: goalCard) => card.state !== 'achieved')

		const saved: number = roundMoney(open.reduce((sum: number, card: goalCard) => sum + card.currentAmount, 0))
		const target: number = roundMoney(open.reduce((sum: number, card: goalCard) => sum + card.targetAmount, 0))

		return {
			saved: saved,
			remaining: roundMoney(target - saved),
			target: target,
			progress: target > 0 ? Math.round((saved / target) * 100) : 0,
			requiredMonthly: roundMoney(open.reduce((sum: number, card: goalCard) => sum + card.requiredMonthly, 0)),
			active: open.length,
			achieved: cards.length - open.length,
			atRisk: cards.filter((card: goalCard) => card.state === 'atRisk' || card.state === 'overdue').length
		}
	}

	/**
	 * State of a goal: the saving read against its own timeline.
	 *
	 * @private
	 * @param {number} remaining - What is still missing.
	 * @param {number} progress - Share of the target saved.
	 * @param {number} elapsed - Share of the timeline spent.
	 * @param {number} daysOverdue - Days since the deadline; zero on the day itself, which still counts.
	 * @returns {goalState}
	 */
	private stateOf(remaining: number, progress: number, elapsed: number, daysOverdue: number): goalState {
		if (remaining <= 0) return 'achieved'
		if (daysOverdue > 0) return 'overdue'
		if (progress < elapsed - PACE_TOLERANCE) return 'atRisk'

		return 'onTrack'
	}

	/**
	 * Share of a goal's own timeline already elapsed, as a percentage.
	 *
	 * @private
	 * @param {Date} createdAt - When the goal was set.
	 * @param {Date} targetDate - When it is due.
	 * @returns {number}
	 */
	private elapsedShare(createdAt: Date, targetDate: Date): number {
		const total: number = targetDate.getTime() - createdAt.getTime()
		if (total <= 0) return 100

		const spent: number = Date.now() - createdAt.getTime()

		return Math.min(Math.max((spent / total) * 100, 0), 100)
	}

	/**
	 * Whole days from one date to another, floored at zero.
	 *
	 * Both ends are reduced to their calendar day first, so the count does not
	 * change with the time of day the screen happens to be open.
	 *
	 * @private
	 * @param {Date} from - Earlier date.
	 * @param {Date} to - Later date.
	 * @returns {number}
	 */
	private daysBetween(from: Date, to: Date): number {
		const start: Date = new Date(from.getFullYear(), from.getMonth(), from.getDate())
		const end: Date = new Date(to.getFullYear(), to.getMonth(), to.getDate())

		return Math.max(Math.round((end.getTime() - start.getTime()) / MS_PER_DAY), 0)
	}

	/**
	 * A `yyyy-MM-dd` input value as a local date at the end of that day.
	 *
	 * The end of the day rather than the start: a deadline of the 31st means
	 * the user has the 31st, not until its first second.
	 *
	 * @private
	 * @param {string} value - Value of a native date input.
	 * @returns {Date}
	 */
	private fromInputDate(value: string): Date {
		const [year, month, day] = value.split('-').map((part: string) => Number(part))

		return new Date(year, month - 1, day, 23, 59, 59, 999)
	}

	/**
	 * A summary with everything at zero, for the first render.
	 *
	 * @private
	 * @returns {goalsSummary}
	 */
	private emptySummary(): goalsSummary {
		return { saved: 0, remaining: 0, target: 0, progress: 0, requiredMonthly: 0, active: 0, achieved: 0, atRisk: 0 }
	}
}
