// - Angular Imports
import { CommonModule } from '@angular/common'
import { Component, ElementRef, inject, Input, OnChanges, OnDestroy } from '@angular/core'
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms'
import { Router } from '@angular/router'
import { Subscription } from 'rxjs'

// - FontAwesome Imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import { faAngleLeft, faAngleRight, faArrowRight, faChartPie, faPen } from '@fortawesome/free-solid-svg-icons'

// - PrimeNG Imports
import { TooltipModule } from 'primeng/tooltip'

// - Component's Imports
import { DoughnutChartComponent } from '@shared/components/chart/doughnut-chart/doughnut-chart.component'

// - Constant's Imports
import { FIELD_LIMITS } from '@shared/constants/global/forms/fieldLimits'
import { CURRENCY_CODE } from '@shared/constants/global/locale/locale'
import { APP_ROUTES } from '@shared/constants/global/routes/appRoutes'

// - Interface's Imports
import { doughnutSlice } from '@shared/interfaces/components/charts/dataDoughnutChart'
import { periodRange } from '@shared/interfaces/dtos/dashboard/dashboardSummary'
import { categorySpendRow, conceptSpendRow, spendRow, weekSplit } from '@shared/interfaces/dtos/dashboard/spending'
import { conceptUse } from '@shared/interfaces/dtos/transaction/concept'
import { transactionListItem } from '@shared/interfaces/dtos/transaction/transactionListItem'

// - Util's Imports
import { toInputDate } from '@shared/utils/date/date'
import { slicesOf, spendByCategory, spendByConcept, splitByWeek } from '@shared/utils/finance/spending'
import { conceptKey, tidyConcept } from '@shared/utils/text/concept'

// - Service's Imports
import { TransactionService } from '@core/services/api/transaction/transaction.service'
import { DataEventsService } from '@core/services/events/data-events.service'
import { ToastMessageService } from '@core/services/messageService/toast-message.service'

/**
 * Where the money of the period went: a doughnut of the categories that opens,
 * in the same place, into the concepts of the one that is clicked. A concept
 * leads to its movements, and the ones written in several ways can be joined.
 *
 * @component
 * @example
 * <app-spending-breakdown [expenses]="expenses" [previous]="previousExpenses" [period]="period" />
 */
@Component({
	selector: 'app-spending-breakdown',
	standalone: true,
	imports: [CommonModule, DoughnutChartComponent, FontAwesomeModule, ReactiveFormsModule, TooltipModule],
	templateUrl: './spending-breakdown.component.html'
})
export class SpendingBreakdownComponent implements OnChanges, OnDestroy {
	//+====================== INPUT ======================+\\
	/** Expenses of the period. */
	@Input({ required: true }) expenses!: transactionListItem[]

	/** Expenses of the period before it, to compare. */
	@Input({ required: true }) previous!: transactionListItem[]

	@Input({ required: true }) period!: periodRange

	//+==================== SERVICES =====================+\\
	private readonly router: Router = inject(Router)
	private readonly host: ElementRef<HTMLElement> = inject(ElementRef)
	private readonly transactionService: TransactionService = inject(TransactionService)
	private readonly dataEvents: DataEventsService = inject(DataEventsService)
	private readonly toastMessage: ToastMessageService = inject(ToastMessageService)

	//+================ TEMPLATE CONSTANTS ===============+\\
	public readonly currencyCode: string = CURRENCY_CODE
	public readonly icons = { chart: faChartPie, back: faAngleLeft, open: faAngleRight, goTo: faArrowRight, organize: faPen }

	//+====================== STATE ======================+\\
	public categories: categorySpendRow[] = []

	/** The category that is open; null while all of them are shown. */
	public category: categorySpendRow | null = null

	/** What the list and the doughnut show. */
	public rows: spendRow[] = []
	public slices: doughnutSlice[] = []
	public total: number = 0
	public week: weekSplit = { weekdays: 0, weekend: 0 }

	//+================= JOINING CONCEPTS ================+\\
	public isOrganizing: boolean = false
	public isSaving: boolean = false

	/** The concepts of the category, of any month. */
	public concepts: conceptUse[] = []
	public chosen: conceptUse[] = []
	public readonly name: FormControl<string> = new FormControl<string>('', {
		nonNullable: true,
		validators: [Validators.required, Validators.maxLength(FIELD_LIMITS.name), Validators.pattern(/\S/)]
	})

	private readonly subscriptions: Subscription = new Subscription()

	//&==================== LIFECYCLE ====================&\\
	/**
	 * Works everything out again. The open category stays open while it has
	 * expenses, so changing the month compares the same thing.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnChanges(): void {
		this.categories = spendByCategory(this.expenses, this.previous)
		this.show(this.categories.find(({ key }) => key === this.category?.key) ?? null)
	}

	/**
	 * @public
	 * @returns {void}
	 */
	public ngOnDestroy(): void {
		this.subscriptions.unsubscribe()
	}

	//&=================== NAVIGATION ====================&\\
	/**
	 * Goes into what was clicked: a category opens, a concept leads to its
	 * movements.
	 *
	 * @public
	 * @param {string} key - The row, or its piece of the doughnut.
	 * @returns {void}
	 */
	public open(key: string): void {
		if (this.category !== null) {
			const row = this.rows.find((item: spendRow) => item.key === key) as conceptSpendRow | undefined
			if (row !== undefined) this.goToMovements(this.category.idCategory, row.concept)
			return
		}

		this.show(this.categories.find((item: categorySpendRow) => item.key === key) ?? null)
		this.focus('[data-back]')
	}

	/**
	 * Goes back to all the categories.
	 *
	 * @public
	 * @returns {void}
	 */
	public back(): void {
		const key: string = this.category?.key ?? ''
		this.show(null)
		this.focus(`[data-row="${key}"]`)
	}

	/**
	 * Movements of a concept in the month on screen.
	 *
	 * @private
	 * @param {number} idCategory - Its category.
	 * @param {string} concept - The concept; empty for the ones without any.
	 * @returns {void}
	 */
	private goToMovements(idCategory: number, concept: string): void {
		this.router.navigate([APP_ROUTES.transactions], {
			queryParams: { month: toInputDate(this.period.from).slice(0, 7), idCategory, concept }
		})
	}

	//&================ JOINING CONCEPTS =================&\\
	/**
	 * Shows the concepts of the category, to join or rename them.
	 *
	 * @public
	 * @returns {void}
	 */
	public organize(): void {
		const idCategory: number | undefined = this.category?.idCategory

		this.subscriptions.add(
			this.transactionService.getConcepts().subscribe((concepts: conceptUse[]) => {
				// While it was on its way the user may have gone back
				if (this.category?.idCategory !== idCategory) return

				this.concepts = concepts.filter((item: conceptUse) => item.idCategory === idCategory)
				this.chosen = []
				this.name.reset()
				this.isOrganizing = true
			})
		)
	}

	/**
	 * Chooses a concept, or leaves it out. The name offered is the one of the
	 * most used, unless the user already wrote another.
	 *
	 * @public
	 * @param {conceptUse} concept - The concept.
	 * @returns {void}
	 */
	public toggle(concept: conceptUse): void {
		const isChosen: boolean = this.chosen.includes(concept)
		this.chosen = this.concepts.filter((item: conceptUse) => (item === concept ? !isChosen : this.chosen.includes(item)))
		if (!this.name.dirty) this.name.setValue(this.chosen[0]?.concept ?? '')
	}

	/** How many movements change, of any month. */
	public get affected(): number {
		return this.chosen.reduce((sum: number, { uses }: conceptUse) => sum + uses, 0)
	}

	/** Whether there is something to save: joining several, or another name for one. */
	public get canSave(): boolean {
		return (
			!this.isSaving &&
			this.name.valid &&
			(this.chosen.length > 1 || (this.chosen.length === 1 && this.chosen[0].concept !== tidyConcept(this.name.value)))
		)
	}

	/** Another concept that already has the name and was not chosen: it is joined too. */
	public get joined(): conceptUse | undefined {
		return this.concepts.find((item: conceptUse) => !this.chosen.includes(item) && conceptKey(item.concept) === conceptKey(this.name.value))
	}

	/**
	 * Gives the name to the chosen concepts.
	 *
	 * @public
	 * @returns {void}
	 */
	public save(): void {
		if (!this.canSave || this.category === null) return

		this.isSaving = true
		const concept: string = tidyConcept(this.name.value)
		this.subscriptions.add(
			this.transactionService
				.renameConcept({ idCategory: this.category.idCategory, concepts: this.chosen.map((item: conceptUse) => item.concept), concept })
				.subscribe((count: number | null) => {
					this.isSaving = false
					if (count === null) return

					this.isOrganizing = false
					this.toastMessage.add('success', $localize`Conceptos actualizados`, $localize`Movimientos que ahora dicen "${concept}": ${count}.`)
					this.dataEvents.notify()
				})
		)
	}

	//&================= TEMPLATE HELPERS ================&\\
	/** What the figure in the middle of the doughnut is of. */
	public get totalTitle(): string {
		return this.category?.name ?? $localize`Total gastado`
	}

	/**
	 * How it changed against the month before, with its sign.
	 *
	 * @public
	 * @param {spendRow} row - The row.
	 * @returns {string} Empty when there is nothing to compare.
	 */
	public changeOf({ percent }: spendRow): string {
		return percent === null ? '' : `${percent > 0 ? '+' : ''}${percent}%`
	}

	/**
	 * Spending more than before is a warning, and less is good news.
	 *
	 * @public
	 * @param {spendRow} row - The row.
	 * @returns {string}
	 */
	public changeClass({ percent }: spendRow): string {
		return !percent ? '' : percent > 0 ? 'text-danger' : 'text-success'
	}

	//&===================== PRIVATE =====================&\\
	/**
	 * Shows the concepts of a category, or every category.
	 *
	 * @private
	 * @param {categorySpendRow | null} category - The one to open; null for all of them.
	 * @returns {void}
	 */
	private show(category: categorySpendRow | null): void {
		const inside = ({ idCategory }: transactionListItem): boolean => category === null || idCategory === category.idCategory
		const items: transactionListItem[] = this.expenses.filter(inside)

		if (category?.key !== this.category?.key) this.isOrganizing = false
		this.category = category
		this.rows = category === null ? this.categories : spendByConcept(items, this.previous.filter(inside), category.color)
		this.slices = slicesOf(this.rows)
		this.week = splitByWeek(items)
		this.total = this.week.weekdays + this.week.weekend
	}

	/**
	 * Moves the focus to where the user would go on, once it is drawn: what had
	 * it is no longer there.
	 *
	 * @private
	 * @param {string} selector - Where to.
	 * @returns {void}
	 */
	private focus(selector: string): void {
		setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true }))
	}
}
