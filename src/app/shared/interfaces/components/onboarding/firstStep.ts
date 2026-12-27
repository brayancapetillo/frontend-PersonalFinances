// - FontAwesome Imports
import { IconDefinition } from '@fortawesome/free-solid-svg-icons'

/** One of the things to do before the application has something to say. */
export interface firstStep {
	id: 'account' | 'payroll' | 'budget'
	icon: IconDefinition
	title: string
	detail: string
	/** What the button says */
	action: string
	isDone: boolean
	/** Whether it needs another step first */
	isBlocked: boolean
}
