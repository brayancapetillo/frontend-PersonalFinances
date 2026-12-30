// - Angular Imports
import { NgTemplateOutlet } from '@angular/common'
import { Component, forwardRef, HostBinding, Input } from '@angular/core'
import { ControlValueAccessor, FormsModule, NG_VALUE_ACCESSOR } from '@angular/forms'

// - PrimeNG Imports
import { DropdownModule } from 'primeng/dropdown'

// - Component's Imports
import { CategoryLabelComponent } from '@shared/components/data/category-label/category-label.component'

/**
 * List to choose one option, with the look of the application instead of the
 * one of the browser. With many options it can be searched.
 *
 * It keeps the identifier of the option and shows its name, unless it is told
 * otherwise. A value that is none of the options shows the placeholder.
 *
 * @component
 * @example
 * <app-select-field label="Cuenta" [options]="accounts" formControlName="idAccount" />
 */
@Component({
	selector: 'app-select-field',
	standalone: true,
	imports: [CategoryLabelComponent, DropdownModule, FormsModule, NgTemplateOutlet],
	templateUrl: './select-field.component.html',
	providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => SelectFieldComponent), multi: true }]
})
export class SelectFieldComponent<T> implements ControlValueAccessor {
	@HostBinding('class') public readonly hostClass: string = 'block w-full min-w-0'

	//+====================== INPUT ======================+\\
	/** What a screen reader calls it: a label cannot be tied to a list that is not the one of the browser. */
	@Input({ required: true }) label!: string
	@Input({ required: true }) set options(options: readonly T[]) {
		// The list only reads them, but its types do not say so
		this.items = options as T[]
	}
	@Input() inputId: string = ''
	@Input() placeholder: string = ''

	/** Field of the option that is shown. Empty when the options are the texts. */
	@Input() optionLabel: string = 'name'

	/** Field of the option that is kept. Empty to keep the whole option. */
	@Input() optionValue: string = 'id'

	/** Whether it can go back to having nothing chosen. */
	@Input() showClear: boolean = false

	/** Whether the options are categories, or their types, which carry a colour. */
	@Input() hasCategories: boolean = false

	/** Whether something is attached to its left, which already draws the frame. */
	@Input() isAttached: boolean = false

	//+================ TEMPLATE CONSTANTS ================+\\
	/** With more options than these, the list can be searched. */
	public readonly filterFrom: number = 8
	public readonly searchLabel: string = $localize`Buscar`

	//+====================== STATE ======================+\\
	public items: T[] = []
	public value: unknown = null
	public isDisabled: boolean = false

	public onTouched: () => void = () => {}
	private onChange: (value: unknown) => void = () => {}

	//&======================= FORM =======================&\\
	/**
	 * @public
	 * @param {unknown} value - What is chosen.
	 * @returns {void}
	 */
	public writeValue(value: unknown): void {
		this.value = value
	}

	/**
	 * @public
	 * @param {(value: unknown) => void} onChange - What the form does with a new choice.
	 * @returns {void}
	 */
	public registerOnChange(onChange: (value: unknown) => void): void {
		this.onChange = onChange
	}

	/**
	 * @public
	 * @param {() => void} onTouched - What the form does once the user has been here.
	 * @returns {void}
	 */
	public registerOnTouched(onTouched: () => void): void {
		this.onTouched = onTouched
	}

	/**
	 * @public
	 * @param {boolean} isDisabled - Whether it cannot be changed.
	 * @returns {void}
	 */
	public setDisabledState(isDisabled: boolean): void {
		this.isDisabled = isDisabled
	}

	//&===================== ACTIONS ======================&\\
	/**
	 * Tells the form what the user chose.
	 *
	 * @public
	 * @param {unknown} value - The choice; null when it was emptied.
	 * @returns {void}
	 */
	public choose(value: unknown): void {
		this.value = value
		this.onChange(value)
	}
}
