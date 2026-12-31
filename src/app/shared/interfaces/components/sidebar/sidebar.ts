// -Fortawesome's Imports
import { IconDefinition } from '@fortawesome/angular-fontawesome'

/** Colour of an icon in relief, one for each `.mp-gem-*` of the styles. */
export type gemTone = 'indigo' | 'aqua' | 'sky' | 'pearl' | 'rose' | 'amber' | 'lilac'

export interface sidebarRoute {
	icon: IconDefinition
	tone: gemTone
	name: string
	routeLink: string
}
