// - Angular Imports
import { Component, HostBinding, Input } from '@angular/core'

/**
 * A field of a form with its title, a hint beside it and its error under it.
 *
 * @component
 * @example
 * <app-form-field label="Banco" [error]="errorOf('bank')"><app-input-select … /></app-form-field>
 */
@Component({
	selector: 'app-form-field',
	standalone: true,
	templateUrl: './form-field.component.html'
})
export class FormFieldComponent {
	@HostBinding('class') public readonly hostClass: string = 'block min-w-0'

	@Input({ required: true }) label!: string

	/** Something short that helps to fill it in. */
	@Input() hint: string = ''

	/** What is wrong with it; empty while nothing is. */
	@Input() error: string = ''
}
