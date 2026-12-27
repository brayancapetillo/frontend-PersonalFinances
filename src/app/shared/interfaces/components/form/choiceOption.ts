// - FontAwesome Imports
import { IconDefinition } from '@fortawesome/free-solid-svg-icons'

/** One of the few options that fit on the screen without a list. */
export interface choiceOption<T> {
	value: T
	label: string
	icon?: IconDefinition
	/** What it is for, under its name. */
	hint?: string
}
