import { CommonModule } from '@angular/common'
import { Component, Input } from '@angular/core'
import { FormControl, ReactiveFormsModule } from '@angular/forms'
import { FontAwesomeModule, IconDefinition } from '@fortawesome/angular-fontawesome'
import { CalendarModule } from 'primeng/calendar'
@Component({
	selector: 'app-input-date',
	standalone: true,
	imports: [FontAwesomeModule, ReactiveFormsModule, CommonModule, CalendarModule],
	templateUrl: './input-date.component.html',
	styleUrl: './input-date.component.scss'
})
export class InputDateComponent {
	/** What a screen reader calls it: the title over the field is not tied to it. */
	@Input() label: string = ''
	@Input({ required: true }) control!: FormControl
	@Input({ required: false }) placeHolder!: string
	@Input({ required: true }) icon!: IconDefinition
	@Input({ required: true }) dateFormat!: string
	@Input({ required: true }) readOnly!: boolean
	@Input({ required: false }) appendTo: string | 'body' | 'ng-container' | 'target' = 'target'
	@Input({ required: false }) showTime!: boolean
	@Input({ required: false }) hourFormat!: string
	/** Last day that can be chosen. */
	@Input({ required: false }) maxDate!: Date
}
