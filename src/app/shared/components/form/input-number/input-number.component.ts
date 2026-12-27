import { CommonModule } from '@angular/common'
import { Component, Input } from '@angular/core'
import { FormControl, ReactiveFormsModule } from '@angular/forms'
import { FontAwesomeModule, IconDefinition } from '@fortawesome/angular-fontawesome'
import { InputNumberModule } from 'primeng/inputnumber'
// - Constant's Imports
import { APP_LOCALE, CURRENCY_CODE } from '@shared/constants/global/locale/locale'

@Component({
	selector: 'app-input-number',
	standalone: true,
	imports: [FontAwesomeModule, ReactiveFormsModule, CommonModule, InputNumberModule],
	templateUrl: './input-number.component.html',
	styleUrl: './input-number.component.scss'
})
export class InputNumberComponent {
	public readonly currencyCode: string = CURRENCY_CODE
	public readonly locale: string = APP_LOCALE

	/** What a screen reader calls it: the title over the field is not tied to it. */
	@Input() label: string = ''
	@Input({ required: false }) control!: FormControl
	@Input({ required: true }) placeHolder!: string
	@Input() icon!: IconDefinition

	/** Without the icon and the frame, for the figure a form is about. */
	@Input() isLarge: boolean = false
}
