import { CommonModule } from '@angular/common'
import { Component, Input } from '@angular/core'
import { FormControl, ReactiveFormsModule } from '@angular/forms'
import { FontAwesomeModule, IconDefinition } from '@fortawesome/angular-fontawesome'
import { DropdownModule } from 'primeng/dropdown'
import { CategoryLabelComponent } from '@shared/components/data/category-label/category-label.component'

@Component({
	selector: 'app-input-select',
	standalone: true,
	imports: [CategoryLabelComponent, FontAwesomeModule, ReactiveFormsModule, CommonModule, DropdownModule],
	templateUrl: './input-select.component.html',
	styleUrl: './input-select.component.scss'
})
export class InputSelectComponent<T> {
	/** What a screen reader calls it: the title over the field is not tied to it. */
	@Input() label: string = ''
	@Input({ required: true }) control!: FormControl
	@Input({ required: false }) placeHolder!: string
	@Input({ required: true }) icon!: IconDefinition
	@Input({ required: true }) options: T[] = []
	@Input({ required: true }) optionLabel!: string

	/** Field of the option the control keeps. Without it, it keeps the whole option. */
	@Input() optionValue: string | undefined

	/** Whether it can go back to having nothing chosen. */
	@Input() showClear: boolean = false

	/** Whether the options are categories, or their types, which carry a colour. */
	@Input() hasCategories: boolean = false

	/** With more options than these, the list can be searched. */
	public readonly filterFrom: number = 8
	public readonly searchLabel: string = $localize`Buscar`
}
