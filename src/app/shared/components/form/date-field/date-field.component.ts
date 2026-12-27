// - Angular Imports
import { Component, forwardRef, HostBinding, Input } from '@angular/core'
import { ControlValueAccessor, FormsModule, NG_VALUE_ACCESSOR } from '@angular/forms'

// - FontAwesome Imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import { faCalendarDays } from '@fortawesome/free-solid-svg-icons'

// - PrimeNG Imports
import { CalendarModule } from 'primeng/calendar'

// - Util's Imports
import { fromInputDate, toInputDate } from '@shared/utils/date/date'

/**
 * Field for a day, without its hour. It can be typed, or chosen in a calendar
 * with the look of the application instead of the one of the browser.
 *
 * Its value is the same text a native date input has, `yyyy-MM-dd` or empty, so
 * it takes the place of one without changing its form.
 *
 * @component
 * @example
 * <label for="birthday">Fecha de nacimiento</label>
 * <app-date-field inputId="birthday" [max]="today" formControlName="birthday" />
 */
@Component({
	selector: 'app-date-field',
	standalone: true,
	imports: [CalendarModule, FontAwesomeModule, FormsModule],
	templateUrl: './date-field.component.html',
	providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => DateFieldComponent), multi: true }]
})
export class DateFieldComponent implements ControlValueAccessor {
	@HostBinding('class') public readonly hostClass: string = 'block w-full'

	//+====================== INPUT ======================+\\
	/** Ties it to its label. */
	@Input() inputId: string = ''

	/** What a screen reader calls it, when there is no label. */
	@Input() label: string = ''

	/** First day that can be chosen, as `yyyy-MM-dd`. */
	@Input() set min(day: string) {
		this.minDate = this.toDate(day)
	}

	/** Last day that can be chosen, as `yyyy-MM-dd`. */
	@Input() set max(day: string) {
		this.maxDate = this.toDate(day)
	}

	/** Where the calendar opens while it is empty, as `yyyy-MM-dd`. */
	@Input() set startAt(day: string) {
		this.viewDate = this.toDate(day)
	}

	//+====================== STATE ======================+\\
	public readonly icon = faCalendarDays

	/** How to write it, as in dd/mm/aaaa. */
	public readonly placeholder: string = $localize`dd/mm/aaaa`

	public date: Date | null = null
	public minDate!: Date
	public maxDate!: Date
	public viewDate!: Date
	public isDisabled: boolean = false

	public onTouched: () => void = () => {}
	private onChange: (day: string) => void = () => {}

	//&======================= FORM =======================&\\
	/**
	 * @public
	 * @param {string | null} day - The day, as `yyyy-MM-dd`.
	 * @returns {void}
	 */
	public writeValue(day: string | null): void {
		this.date = this.toDate(day ?? '') ?? null
	}

	/**
	 * @public
	 * @param {(day: string) => void} onChange - What the form does with a new day.
	 * @returns {void}
	 */
	public registerOnChange(onChange: (day: string) => void): void {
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
	 * Tells the form the day the user chose or typed.
	 *
	 * @public
	 * @param {Date | null} date - The day; null when it is empty or half written.
	 * @returns {void}
	 */
	public choose(date: Date | null): void {
		this.date = date
		this.onChange(date instanceof Date ? toInputDate(date) : '')
	}

	//&===================== PRIVATE ======================&\\
	/**
	 * PrimeNG reads `undefined` as "without a limit", and its types leave it out.
	 *
	 * @private
	 * @param {string} day - The day, as `yyyy-MM-dd`, or empty.
	 * @returns {Date}
	 */
	private toDate(day: string): Date {
		return (day === '' ? undefined : fromInputDate(day)) as Date
	}
}
