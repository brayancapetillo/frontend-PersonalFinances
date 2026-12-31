// - Angular Imports
import { Component } from '@angular/core'
import { RouterModule } from '@angular/router'

// - FontAwesome Imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'

// - Constant's Imports
import { TAB_SECTIONS } from '@shared/constants/global/dashboard/dashboardSections'

// - Interface's Imports
import { sidebarRoute } from '@shared/interfaces/components/sidebar/sidebar'

/**
 * Bar at the bottom of a phone with the sections of every day, within reach of
 * the thumb. The rest of them stay in the side menu.
 *
 * @component
 * @example
 * <app-tab-bar></app-tab-bar>
 */
@Component({
	selector: 'app-tab-bar',
	standalone: true,
	imports: [FontAwesomeModule, RouterModule],
	templateUrl: './tab-bar.component.html'
})
export class TabBarComponent {
	//+================ TEMPLATE CONSTANTS ================+\\
	public readonly sections: readonly sidebarRoute[] = TAB_SECTIONS
}
