// - Interface's Imports
import { sidebarRoute } from '@shared/interfaces/components/sidebar/sidebar'

// -FontAwesome imports
import { faBullseye, faChartSimple, faCoins, faCreditCard, faGears, faHandHoldingDollar, faHouse } from '@fortawesome/free-solid-svg-icons'

/**
 * Sections of the dashboard, in menu order. The sidebar, the title of the
 * navbar, the search and the browser tab all take the name from here.
 */
export const DASHBOARD_SECTIONS: readonly sidebarRoute[] = [
	{ icon: faHouse, name: $localize`Inicio`, routeLink: 'home' },
	{ icon: faChartSimple, name: $localize`Análisis`, routeLink: 'analitycs' },
	{ icon: faCreditCard, name: $localize`Cuentas`, routeLink: 'cards' },
	{ icon: faCoins, name: $localize`Transacciones`, routeLink: 'transactions' },
	{ icon: faHandHoldingDollar, name: $localize`Presupuestos`, routeLink: 'budgets' },
	{ icon: faBullseye, name: $localize`Metas`, routeLink: 'goals' },
	{ icon: faGears, name: $localize`Configuración`, routeLink: 'settings' }
]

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
