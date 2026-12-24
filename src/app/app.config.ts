import { provideAnimations } from '@angular/platform-browser/animations'
import { ApplicationConfig, LOCALE_ID } from '@angular/core'
import { registerLocaleData } from '@angular/common'
import localeEsMx from '@angular/common/locales/es-MX'
import { MessageService } from 'primeng/api'
import { provideRouter } from '@angular/router'

import { routes } from './app.routes'
import { NgxParticlesModule } from '@tsparticles/angular'
import { provideHttpClient, withInterceptors } from '@angular/common/http'
import { httpInterceptor } from './core/interceptors/http/http.interceptor'
import { DateFormatPipe } from '@shared/pipes/dates/date-format.pipe'
import { DialogService } from 'primeng/dynamicdialog'

// Dates and amounts printed by the pipes follow the language the screens are written in
registerLocaleData(localeEsMx)

export const appConfig: ApplicationConfig = {
	providers: [
		provideRouter(routes),
		provideAnimations(),
		NgxParticlesModule,
		MessageService,
		provideHttpClient(withInterceptors([httpInterceptor])),
		DateFormatPipe,
		DialogService,
		{ provide: LOCALE_ID, useValue: 'es-MX' }
	]
}
