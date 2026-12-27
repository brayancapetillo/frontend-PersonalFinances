// - Angular Imports
import { Component, ElementRef, inject, OnDestroy, OnInit, ViewChild } from '@angular/core'
import { CommonModule } from '@angular/common'
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms'
import { forkJoin, Subscription } from 'rxjs'

// - FontAwesome Imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import { faCheck, faPen, faTag, faTrash, faXmark } from '@fortawesome/free-solid-svg-icons'

// - PrimeNG Imports
import { SkeletonModule } from 'primeng/skeleton'

// - Constant's Imports
import { isIncomeCategoryType } from '@shared/constants/enums/categoryType/enumCategoryType'
import { FIELD_LIMITS } from '@shared/constants/global/forms/fieldLimits'

// - Model's Imports
import { category } from '@shared/models/category/category'
import { categoryType } from '@shared/models/categoryType/categoryType'

// - Service's Imports
import { CategoryService } from '@core/services/api/category/category.service'
import { CategoryTypeService } from '@core/services/api/categoryType/category-type.service'
import { DataEventsService } from '@core/services/events/data-events.service'
import { UnsavedChangesService } from '@core/services/forms/unsaved-changes.service'
import { ToastMessageService } from '@core/services/messageService/toast-message.service'

/** The categories everybody has, under their type. */
interface categoryGroup {
	name: string
	items: category[]
}

/**
 * Categories of the user: creates, renames and deletes their own, and shows the
 * ones everybody has.
 *
 * @component
 */
@Component({
	selector: 'app-categories',
	standalone: true,
	imports: [CommonModule, ReactiveFormsModule, FontAwesomeModule, SkeletonModule],
	templateUrl: './categories.component.html'
})
export class CategoriesComponent implements OnInit, OnDestroy {
	//+==================== SERVICES =====================+\\
	private readonly formBuilder: FormBuilder = inject(FormBuilder)
	private readonly categoryService: CategoryService = inject(CategoryService)
	private readonly categoryTypeService: CategoryTypeService = inject(CategoryTypeService)
	private readonly dataEvents: DataEventsService = inject(DataEventsService)
	private readonly unsavedChanges: UnsavedChangesService = inject(UnsavedChangesService)
	private readonly toastMessage: ToastMessageService = inject(ToastMessageService)

	//+=============== TEMPLATE CONSTANTS ================+\\
	public readonly icons = { tag: faTag, edit: faPen, remove: faTrash, confirm: faCheck, cancel: faXmark }
	public readonly limits = FIELD_LIMITS

	//+====================== FORM =======================+\\
	public readonly form = this.formBuilder.nonNullable.group({
		name: ['', [Validators.required, Validators.maxLength(FIELD_LIMITS.categoryName), Validators.pattern(/\S/)]],
		idCategoryType: [0, Validators.min(1)]
	})

	@ViewChild('nameField') private readonly nameField?: ElementRef<HTMLInputElement>

	//+====================== STATE ======================+\\
	public isLoading: boolean = true
	public isSaving: boolean = false
	public isFormOpen: boolean = false

	/** Category being edited; null when it is a new one. */
	public editingId: number | null = null

	/** Category waiting for its delete to be confirmed. */
	public pendingRemoval: number | null = null

	public own: category[] = []
	public shared: categoryGroup[] = []
	public types: categoryType[] = []

	private readonly subscriptions: Subscription = new Subscription()

	constructor() {
		this.unsavedChanges.watch(() => this.isFormOpen && this.form.dirty, 'section')
	}

	//&==================== LIFECYCLE ====================&\\
	/**
	 * Brings the categories.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnInit(): void {
		this.load()
	}

	/**
	 * Releases what is still on its way.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnDestroy(): void {
		this.subscriptions.unsubscribe()
	}

	//&====================== FORM =======================&\\
	/**
	 * Opens the form, empty or with a category.
	 *
	 * @public
	 * @param {category} item - Category to edit; nothing to create one.
	 * @returns {void}
	 */
	public openForm(item?: category): void {
		this.editingId = item?.id ?? null
		this.pendingRemoval = null
		this.form.reset({ name: item?.name ?? '', idCategoryType: item?.idCategoryType ?? 0 })
		this.isFormOpen = true
		// The form is not in the page yet
		setTimeout(() => this.nameField?.nativeElement.focus())
	}

	/**
	 * Closes the form without saving.
	 *
	 * @public
	 * @returns {void}
	 */
	public closeForm(): void {
		this.isFormOpen = false
		this.editingId = null
	}

	/**
	 * Saves the category.
	 *
	 * @public
	 * @returns {void}
	 */
	public save(): void {
		if (this.form.invalid || this.isSaving) {
			this.form.markAllAsTouched()
			return
		}

		const { name, idCategoryType } = this.form.getRawValue()

		this.isSaving = true
		this.subscriptions.add(
			this.categoryService.save({ name: name.trim(), idCategoryType }, this.editingId).subscribe((saved: category | null) => {
				this.isSaving = false
				if (saved === null) return

				this.toastMessage.add('success', $localize`Categoría guardada`, $localize`${saved.name} ya aparece en tus listas.`)
				this.closeForm()
				this.changed()
			})
		)
	}

	//&===================== REMOVAL =====================&\\
	/**
	 * Asks to confirm a delete, or takes the question back.
	 *
	 * @public
	 * @param {number | null} id - Category to delete; null to keep it.
	 * @returns {void}
	 */
	public askRemove(id: number | null): void {
		this.pendingRemoval = id
	}

	/**
	 * Deletes a category.
	 *
	 * @public
	 * @param {category} item - Category to delete.
	 * @returns {void}
	 */
	public confirmRemove(item: category): void {
		this.pendingRemoval = null
		this.subscriptions.add(
			this.categoryService.delete(item.id).subscribe((done: boolean) => {
				if (!done) return

				this.toastMessage.add('success', $localize`Categoría eliminada`, item.name)
				if (this.editingId === item.id) this.closeForm()
				this.changed()
			})
		)
	}

	//&================= TEMPLATE HELPERS ================&\\
	/**
	 * Name of the type of a category.
	 *
	 * @public
	 * @param {category} item - The category.
	 * @returns {string}
	 */
	public typeName(item: category): string {
		return this.types.find((type: categoryType) => type.id === item.idCategoryType)?.name ?? ''
	}

	/**
	 * Whether a category is money coming in.
	 *
	 * @public
	 * @param {category} item - The category.
	 * @returns {boolean}
	 */
	public isIncome(item: category): boolean {
		return isIncomeCategoryType(item.idCategoryType)
	}

	/**
	 * What a button does, for the screen readers.
	 *
	 * @public
	 * @param {'edit' | 'remove'} button - The button.
	 * @param {string} name - Name of the category.
	 * @returns {string}
	 */
	public buttonLabel(button: 'edit' | 'remove', name: string): string {
		return button === 'edit' ? $localize`Editar ${name}` : $localize`Eliminar ${name}`
	}

	//&===================== PRIVATE =====================&\\
	private changed(): void {
		this.dataEvents.notify()
		this.load()
	}

	/**
	 * Brings the categories and splits the ones of the user from the rest.
	 *
	 * @private
	 * @returns {void}
	 */
	private load(): void {
		this.subscriptions.add(
			forkJoin({ categories: this.categoryService.getCategories(), types: this.categoryTypeService.getCategoriesType() }).subscribe(
				({ categories, types }) => {
					const isOwn = (item: category): boolean => typeof item.idUser === 'number'

					this.types = types
					this.own = categories.filter(isOwn).sort((first: category, second: category) => first.name.localeCompare(second.name))
					this.shared = types
						.map((type: categoryType) => ({
							name: type.name,
							items: categories.filter((item: category) => !isOwn(item) && item.idCategoryType === type.id)
						}))
						.filter((group: categoryGroup) => group.items.length > 0)
					this.isLoading = false
				}
			)
		)
	}
}
