// - Angular Imports
import { Component, Input } from '@angular/core'

// - FontAwesome Imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import { IconDefinition } from '@fortawesome/free-solid-svg-icons'

/**
 * A page that only has something to say: what happened and what to do next.
 * The buttons go inside.
 *
 * @component
 * @example
 * <app-message-page heading="Tu sesión expiró" detail="Vuelve a iniciar sesión." [icon]="icon">
 * 	<button type="button" class="mp-button">Iniciar sesión</button>
 * </app-message-page>
 */
@Component({
	selector: 'app-message-page',
	standalone: true,
	imports: [FontAwesomeModule],
	templateUrl: './message-page.component.html'
})
export class MessagePageComponent {
	//+===================== INPUTS =====================+\\
	@Input({ required: true }) heading!: string
	@Input({ required: true }) detail!: string
	@Input({ required: true }) icon!: IconDefinition

	/** Turn off inside the dashboard, which already has its `main`. */
	@Input() isWholePage: boolean = true
}
