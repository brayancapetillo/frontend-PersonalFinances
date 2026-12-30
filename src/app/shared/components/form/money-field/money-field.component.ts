// - Angular Imports
import { Component, forwardRef, HostBinding, Input } from '@angular/core'
import { ControlValueAccessor, FormsModule, NG_VALUE_ACCESSOR } from '@angular/forms'

// - PrimeNG Imports
import { InputNumberModule } from 'primeng/inputnumber'

// - Constant's Imports
import { APP_LOCALE, CURRENCY_CODE } from '@shared/constants/global/locale/locale'

// - Util's Imports
import { formatMoney } from '@shared/utils/format/money'

/**
 * Field for an amount of money, written the way it is read in the rest of the
 * application: with its symbol, its thousands and its cents, as in $1,540.10.
 *
 * Its value is the number, or null while it is empty.
 *
 * @component
 * @example
 * <label for="budget-amount">Monto</label>
 * <app-money-field inputId="budget-amount" formControlName="amount" />
 */
@Component({
	selector: 'app-money-field',
	standalone: true,
	imports: [FormsModule, InputNumberModule],
	templateUrl: './money-field.component.html',
	providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => MoneyFieldComponent), multi: true }]
})
export class MoneyFieldComponent implements ControlValueAccessor {
	@HostBinding('class') public readonly hostClass: string = 'mp-money-field'

	//+====================== INPUT ======================+\\
	/** Ties it to its label. */
	@Input() inputId: string = ''

	/** What a screen reader calls it, when there is no label. */
	@Input() label: string = ''

	//+================ TEMPLATE CONSTANTS ================+\\
	public readonly currencyCode: string = CURRENCY_CODE
	public readonly locale: string = APP_LOCALE
	public readonly placeholder: string = formatMoney(0)

	//+====================== STATE ======================+\\
	public amount: number | null = null
	public isDisabled: boolean = false

	public onTouched: () => void = () => {}
	private onChange: (amount: number | null) => void = () => {}

	//&======================= FORM =======================&\\
	/**
	 * @public
	 * @param {number | null} amount - The amount.
	 * @returns {void}
	 */
	public writeValue(amount: number | null): void {
		this.amount = amount
	}

	/**
	 * @public
	 * @param {(amount: number | null) => void} onChange - What the form does with a new amount.
	 * @returns {void}
	 */
	public registerOnChange(onChange: (amount: number | null) => void): void {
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
	 * Tells the form what the user wrote.
	 *
	 * @public
	 * @param {number | null} amount - The amount; null when it is empty.
	 * @returns {void}
	 */
	public write(amount: number | null): void {
		this.amount = amount
		this.onChange(amount)
	}
}
