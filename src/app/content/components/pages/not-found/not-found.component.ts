// - Angular Imports
import { Component, inject } from '@angular/core'
import { ActivatedRoute, RouterLink } from '@angular/router'

// - FontAwesome Imports
import { faCompass } from '@fortawesome/free-solid-svg-icons'

// - Component's Imports
import { MessagePageComponent } from '@shared/components/messages/message-page/message-page.component'

// - Constant's Imports
import { APP_ROUTES } from '@shared/constants/global/routes/appRoutes'

/**
 * What an address that leads nowhere shows. Whoever has no session is taken
 * from the button to the sign in screen by the guard.
 *
 * @component
 */
@Component({
	selector: 'app-not-found',
	standalone: true,
	imports: [MessagePageComponent, RouterLink],
	template: `
		<app-message-page
			i18n-heading
			heading="No encontramos esta página"
			i18n-detail
			detail="La dirección puede estar mal escrita o la página ya no existe."
			[icon]="icon"
			[isWholePage]="isWholePage"
		>
			<a i18n class="mp-button" [routerLink]="routes.dashboard">Ir al inicio</a>
		</app-message-page>
	`
})
export class NotFoundComponent {
	/** Its own `main` only when it is not inside the one of the dashboard. */
	public readonly isWholePage: boolean = inject(ActivatedRoute).snapshot.data['isInsideDashboard'] !== true

	public readonly icon = faCompass
	public readonly routes = APP_ROUTES
}
