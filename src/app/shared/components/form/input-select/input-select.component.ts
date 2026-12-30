import { CommonModule } from '@angular/common'
import { Component, Input } from '@angular/core'
import { FormControl, ReactiveFormsModule } from '@angular/forms'
import { FontAwesomeModule, IconDefinition } from '@fortawesome/angular-fontawesome'
import { SelectFieldComponent } from '@shared/components/form/select-field/select-field.component'

@Component({
	selector: 'app-input-select',
	standalone: true,
	imports: [FontAwesomeModule, ReactiveFormsModule, CommonModule, SelectFieldComponent],
	templateUrl: './input-select.component.html',
	styleUrl: './input-select.component.scss'
})
export class InputSelectComponent<T> {
	/** What a screen reader calls it: the title over the field is not tied to it. */
	@Input() label: string = ''
	@Input({ required: true }) control!: FormControl
	@Input({ required: false }) placeHolder: string = ''
	@Input({ required: true }) icon!: IconDefinition
	@Input({ required: true }) options: T[] = []
	@Input({ required: true }) optionLabel!: string

	/** Field of the option the control keeps. Without it, it keeps the whole option. */
	@Input() optionValue: string = ''

	/** Whether it can go back to having nothing chosen. */
	@Input() showClear: boolean = false

	/** Whether the options are categories, or their types, which carry a colour. */
	@Input() hasCategories: boolean = false
}
