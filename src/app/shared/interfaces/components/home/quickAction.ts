// - FontAwesome Imports
import { IconDefinition } from '@fortawesome/free-solid-svg-icons'

// - Interface's Imports
import { gemTone } from '@shared/interfaces/components/sidebar/sidebar'

/** One of the shortcuts of the home. */
export interface quickAction {
	icon: IconDefinition
	tone: gemTone
	label: string
	run: () => void
}
