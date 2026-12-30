// - Angular Imports
import { DatePipe } from '@angular/common'
import { Component, inject, OnDestroy } from '@angular/core'
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms'
import { Observable, Subscription } from 'rxjs'

// - PrimeNG Imports
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog'

// - Component's Imports
import { CategoryLabelComponent } from '@shared/components/data/category-label/category-label.component'
import { FormFieldComponent } from '@shared/components/form/form-field/form-field.component'
import { MoneyFieldComponent } from '@shared/components/form/money-field/money-field.component'
import { SelectFieldComponent } from '@shared/components/form/select-field/select-field.component'

// - Constant's Imports
import { FIELD_LIMITS } from '@shared/constants/global/forms/fieldLimits'

// - Interface's Imports
import { budgetDialogData } from '@shared/interfaces/dtos/budget/budget'

// - Service's Imports
import { BudgetService } from '@core/services/api/budget/budget.service'
import { UnsavedChangesService } from '@core/services/forms/unsaved-changes.service'
import { ToastMessageService } from '@core/services/messageService/toast-message.service'

/**
 * Form of a budget: how much can be spent on a category in a month. The month
 * is the one the screen shows, so it is said and not asked, and the category
 * of an existing one cannot change.
 *
 * @component
 * @example
 * dialogService.open(BudgetFormComponent, { header: 'Nuevo presupuesto', data: { period, categories } })
 * dialogService.open(BudgetFormComponent, { header: 'Editar presupuesto', data: { period, categories: [], budget } })
 */
@Component({
	selector: 'app-budget-form',
	standalone: true,
	imports: [DatePipe, ReactiveFormsModule, CategoryLabelComponent, FormFieldComponent, MoneyFieldComponent, SelectFieldComponent],
	templateUrl: './budget-form.component.html'
})
export class BudgetFormComponent implements OnDestroy {
	//+===================== SERVICES =====================+\\
	private readonly formBuilder: FormBuilder = inject(FormBuilder)
	private readonly dialog: DynamicDialogRef = inject(DynamicDialogRef)
	private readonly dialogConfig: DynamicDialogConfig<budgetDialogData> = inject(DynamicDialogConfig)
	private readonly budgetService: BudgetService = inject(BudgetService)
	private readonly unsavedChanges: UnsavedChangesService = inject(UnsavedChangesService)
	private readonly toastMessage: ToastMessageService = inject(ToastMessageService)

	//+====================== STATE =======================+\\
	/** The month, the categories without a budget, and the budget to correct if there is one. */
	public readonly data: budgetDialogData = this.dialogConfig.data!
	public isSaving: boolean = false

	/** Whether it was sent with something wrong. Until then a field that was only visited says nothing. */
	private hasTried: boolean = false
	private readonly subscriptions: Subscription = new Subscription()

	//+======================= FORM =======================+\\
	public readonly form = this.formBuilder.nonNullable.group({
		idCategory: [this.data.budget?.idCategory ?? 0, Validators.min(1)],
		amount: [
			this.data.budget?.amount ?? (null as number | null),
			[Validators.required, Validators.min(FIELD_LIMITS.minAmount), Validators.max(FIELD_LIMITS.amount)]
		]
	})

	//&==================== LIFE CYCLES ====================&\\
	constructor() {
		this.unsavedChanges.watch(() => this.form.dirty, 'dialog')
	}

	/**
	 * Releases every subscription opened by the form.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnDestroy(): void {
		this.subscriptions.unsubscribe()
	}

	//&===================== ACTIONS ======================&\\
	/**
	 * Saves the budget and closes the dialog.
	 *
	 * @public
	 * @returns {void}
	 */
	public save(): void {
		if (this.form.invalid || this.isSaving) {
			this.hasTried = true
			return
		}

		const { period, budget } = this.data
		const { idCategory, amount } = this.form.getRawValue()
		const values = { amount: amount ?? 0 }
		const request: Observable<boolean> =
			budget === undefined
				? this.budgetService.createBudget({ ...values, idCategory, startDate: period.from.toISOString(), endDate: period.to.toISOString() })
				: this.budgetService.updateBudget(budget.id, values)

		this.isSaving = true
		this.subscriptions.add(
			request.subscribe((done: boolean) => {
				this.isSaving = false
				if (!done) return

				if (budget === undefined) {
					this.toastMessage.add('success', $localize`Presupuesto creado`, $localize`El presupuesto se registró correctamente.`)
				} else {
					this.toastMessage.add('success', $localize`Presupuesto actualizado`, $localize`Se actualizó el presupuesto de ${budget.categoryName}.`)
				}
				this.dialog.close({ register: true })
			})
		)
	}

	/**
	 * Closes the form. If there is something unsaved, it is asked first.
	 *
	 * @public
	 * @returns {void}
	 */
	public cancel(): void {
		this.dialog.close()
	}

	//&================= TEMPLATE HELPERS =================&\\
	/**
	 * What to write under a field.
	 *
	 * @public
	 * @param {'idCategory' | 'amount'} name - The field.
	 * @returns {string} Empty when there is nothing wrong with it.
	 */
	public errorOf(name: 'idCategory' | 'amount'): string {
		if (!this.isWrong(this.form.controls[name])) return ''

		return name === 'amount' ? $localize`Debe ser mayor a 0 y menor a un millón.` : $localize`Elige una categoría.`
	}

	//&===================== PRIVATE ======================&\\
	/**
	 * Whether to say what is wrong with a field: only once something was written
	 * in it or the form was sent. Otherwise the message would move the button
	 * that is being pressed just for leaving the first field.
	 *
	 * @private
	 * @param {AbstractControl} control - The field.
	 * @returns {boolean}
	 */
	private isWrong(control: AbstractControl): boolean {
		return control.invalid && ((control.touched && control.dirty) || this.hasTried)
	}
}
