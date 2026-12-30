// -FontAwesome imports
import { IconDefinition } from '@fortawesome/angular-fontawesome'

/** The menus of the navbar. Only one is open at a time. */
export type navbarMenu = 'create' | 'sync' | 'notifications' | 'user'

/** How pressing a notification is; it decides the colour of its icon. */
export type notificationSeverity = 'danger' | 'warning' | 'info'

/** Something in the finances of the user that asks for attention. */
export interface appNotification {
	/** Stable while the situation is the same, so a notice that was read stays read. */
	id: string
	icon: IconDefinition
	severity: notificationSeverity
	title: string
	detail: string
	/** Where to go to do something about it. */
	link: string
	isRead: boolean
}

/** One result of the search. */
export interface searchResult {
	id: string
	icon: IconDefinition
	title: string
	detail: string
	/** Text the search looks in, already normalised. */
	haystack: string
	run: () => void
}

/** Results of the same kind, under their own heading. */
export interface searchGroup {
	name: string
	results: searchResult[]
}
