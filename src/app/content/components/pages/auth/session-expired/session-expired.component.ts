// - Angular Imports
import { Component } from '@angular/core'
import { RouterLink } from '@angular/router'

// - FontAwesome Imports
import { faHourglassEnd } from '@fortawesome/free-solid-svg-icons'

// - Component's Imports
import { MessagePageComponent } from '@shared/components/messages/message-page/message-page.component'

// - Constant's Imports
import { APP_ROUTES } from '@shared/constants/global/routes/appRoutes'

/**
 * Tells the user that their session ran out, so the sign in screen does not
 * appear out of nowhere. The page they were on travels in the address.
 *
 * @component
 */
@Component({
	selector: 'app-session-expired',
	standalone: true,
	imports: [MessagePageComponent, RouterLink],
	template: `
		<app-message-page
			i18n-heading
			heading="Tu sesión expiró"
			i18n-detail
			detail="Por seguridad la cerramos después de un tiempo sin usarla. Inicia sesión y te llevamos a donde estabas."
			[icon]="icon"
		>
			<a i18n class="mp-button" queryParamsHandling="preserve" [routerLink]="routes.login">Iniciar sesión</a>
		</app-message-page>
	`
})
export class SessionExpiredComponent {
	public readonly icon = faHourglassEnd
	public readonly routes = APP_ROUTES
}
