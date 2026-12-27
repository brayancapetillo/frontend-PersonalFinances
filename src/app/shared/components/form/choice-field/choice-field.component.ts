// - Angular Imports
import { Component, HostBinding, Input } from '@angular/core'
import { CommonModule } from '@angular/common'
import { FormControl } from '@angular/forms'

// - FontAwesome Imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'

// - Interface's Imports
import { choiceOption } from '@shared/interfaces/components/form/choiceOption'

/**
 * Chooses one of a few options that are all in sight: two clicks less than a
 * list. They are radio buttons underneath, so the arrows of the keyboard work.
 *
 * @component
 * @example
 * <app-choice-field name="kind" label="Tipo de cuenta" [control]="form.controls.kind" [options]="kinds" [isTiles]="true" />
 */
@Component({
	selector: 'app-choice-field',
	standalone: true,
	imports: [CommonModule, FontAwesomeModule],
	templateUrl: './choice-field.component.html'
})
export class ChoiceFieldComponent<T> {
	@HostBinding('class') public readonly hostClass: string = 'block'

	/** What a screen reader calls the group. */
	@Input({ required: true }) label!: string

	/** Ties its options together. It cannot be repeated in the page. */
	@Input({ required: true }) name!: string
	@Input({ required: true }) control!: FormControl<T | null>
	@Input({ required: true }) options!: ReadonlyArray<choiceOption<T>>

	/** Whether each option is a tile, with room for an icon and a hint. */
	@Input() isTiles: boolean = false

	/**
	 * @public
	 * @param {T} value - What was chosen.
	 * @returns {void}
	 */
	public choose(value: T): void {
		this.control.setValue(value)
		this.control.markAsDirty()
	}
}
