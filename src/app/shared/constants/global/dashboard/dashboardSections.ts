// - Interface's Imports
import { sidebarRoute } from '@shared/interfaces/components/sidebar/sidebar'

// -FontAwesome imports
import { faBullseye, faChartSimple, faCoins, faCreditCard, faGears, faHandHoldingDollar, faHouse } from '@fortawesome/free-solid-svg-icons'

/**
 * Sections of the dashboard, in menu order. The sidebar, the title of the
 * navbar, the search and the browser tab all take the name from here.
 */
export const DASHBOARD_SECTIONS: readonly sidebarRoute[] = [
	{ icon: faHouse, tone: 'indigo', name: $localize`Inicio`, routeLink: 'home' },
	{ icon: faChartSimple, tone: 'aqua', name: $localize`Análisis`, routeLink: 'analitycs' },
	{ icon: faCreditCard, tone: 'sky', name: $localize`Cuentas`, routeLink: 'cards' },
	{ icon: faCoins, tone: 'pearl', name: $localize`Transacciones`, routeLink: 'transactions' },
	{ icon: faHandHoldingDollar, tone: 'rose', name: $localize`Presupuestos`, routeLink: 'budgets' },
	{ icon: faBullseye, tone: 'amber', name: $localize`Metas`, routeLink: 'goals' },
	{ icon: faGears, tone: 'lilac', name: $localize`Configuración`, routeLink: 'settings' }
]

/** Sections that do not open every day: a phone leaves them in the side menu. */
const MENU_ONLY: readonly string[] = ['analitycs', 'settings']

/** Sections of the bar at the bottom of a phone. */
export const TAB_SECTIONS: readonly sidebarRoute[] = DASHBOARD_SECTIONS.filter((section: sidebarRoute) => !MENU_ONLY.includes(section.routeLink))

/**
 * Title of the browser tab for a section.
 *
 * @param {string} routeLink - Path of the section inside the dashboard.
 * @returns {string}
 */
export function sectionTitle(routeLink: string): string {
	const section: sidebarRoute | undefined = DASHBOARD_SECTIONS.find((item: sidebarRoute) => item.routeLink === routeLink)

	return section === undefined ? 'Personal Finances' : `${section.name} | Personal Finances`
}
