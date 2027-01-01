// - Angular Imports
import { Component, inject } from '@angular/core'
import { RouterOutlet } from '@angular/router'

// - PrimeNG's Imports
import { ToastModule } from 'primeng/toast'

// - Service's Imports
import { InstallService } from '@core/services/pwa/install.service'
import { UpdateService } from '@core/services/pwa/update.service'
import { AppearanceService } from '@core/services/auth/theme/appearance.service'

@Component({
	selector: 'app-root',
	standalone: true,
	imports: [RouterOutlet, ToastModule],
	templateUrl: './app.component.html',
	styleUrl: './app.component.scss'
})
export class AppComponent {
	title = 'frontend-PersonalFinances'

	/** Created with the application, so the saved colours and text size are there from the first screen. */
	private readonly appearanceService: AppearanceService = inject(AppearanceService)

	constructor() {
		// Both events can come before any page asks for them
		inject(InstallService).listen()
		inject(UpdateService).listen()
	}
}
