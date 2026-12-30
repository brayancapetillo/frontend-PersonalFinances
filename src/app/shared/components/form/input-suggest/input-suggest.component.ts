// - Angular Imports
import { CommonModule } from '@angular/common'
import { Component, EventEmitter, Input, Output } from '@angular/core'
import { FormControl, ReactiveFormsModule } from '@angular/forms'

// - FontAwesome Imports
import { FontAwesomeModule, IconDefinition } from '@fortawesome/angular-fontawesome'

// - PrimeNG Imports
import { AutoCompleteCompleteEvent, AutoCompleteModule, AutoCompleteSelectEvent } from 'primeng/autocomplete'

/**
 * Text field that offers what was written before. It only helps: anything else
 * can be typed, and that is how the list grows.
 *
 * @component
 * @example
 * <app-input-suggest label="Concepto" placeHolder="Tacos…" [control]="control" [icon]="icon" [suggest]="conceptsFor" />
 */
@Component({
	selector: 'app-input-suggest',
	standalone: true,
	imports: [AutoCompleteModule, CommonModule, FontAwesomeModule, ReactiveFormsModule],
	templateUrl: './input-suggest.component.html'
})
export class InputSuggestComponent {
	//+====================== INPUT ======================+\\
	/** What a screen reader calls it: the title over the field is not tied to it. */
	@Input() label: string = ''
	@Input({ required: true }) control!: FormControl<string | null>
	@Input({ required: true }) placeHolder!: string
	@Input({ required: true }) icon!: IconDefinition

	/** What to offer for what is written. */
	@Input({ required: true }) suggest!: (typed: string) => string[]

	//+====================== OUTPUT =====================+\\
	/** One of the offered ones was chosen. */
	@Output() readonly choose: EventEmitter<string> = new EventEmitter<string>()

	//+====================== STATE ======================+\\
	public suggestions: string[] = []

	//&====================== EVENTS =====================&\\
	/**
	 * Looks for what to offer. The list has to be another one every time: it is
	 * how the field knows that the search ended.
	 *
	 * @public
	 * @param {AutoCompleteCompleteEvent} event - What is written.
	 * @returns {void}
	 */
	public search({ query }: AutoCompleteCompleteEvent): void {
		this.suggestions = [...this.suggest(query)]
	}

	/**
	 * @public
	 * @param {AutoCompleteSelectEvent} event - The one that was chosen.
	 * @returns {void}
	 */
	public select({ value }: AutoCompleteSelectEvent): void {
		this.choose.emit(value)
	}
}
