import { provideAnimations } from '@angular/platform-browser/animations'
import { APP_INITIALIZER, ApplicationConfig, isDevMode, LOCALE_ID } from '@angular/core'
import { registerLocaleData } from '@angular/common'
import localeEsMx from '@angular/common/locales/es-MX'
import { MessageService, PrimeNGConfig } from 'primeng/api'
import { provideServiceWorker } from '@angular/service-worker'
import { provideRouter, withRouterConfig } from '@angular/router'

import { routes } from './app.routes'
import { NgxParticlesModule } from '@tsparticles/angular'
import { provideHttpClient, withInterceptors } from '@angular/common/http'
import { catalogInterceptor } from './core/interceptors/catalog/catalog.interceptor'
import { offlineInterceptor } from './core/interceptors/offline/offline.interceptor'
import { httpInterceptor } from './core/interceptors/http/http.interceptor'
import { DateFormatPipe } from '@shared/pipes/dates/date-format.pipe'
import { DialogService } from 'primeng/dynamicdialog'

// Dates and amounts printed by the pipes follow the language the screens are written in
registerLocaleData(localeEsMx)
// - Constant's Imports
import { PRIMENG_TRANSLATION } from '@shared/constants/global/locale/primeNgTranslation'
import { APP_LOCALE } from '@shared/constants/global/locale/locale'

export const appConfig: ApplicationConfig = {
	providers: [
		// Staying on a page after pressing back leaves the history as it was
		provideRouter(routes, withRouterConfig({ canceledNavigationResolution: 'computed' })),
		provideAnimations(),
		NgxParticlesModule,
		MessageService,
		// In this order: the names are translated wherever the answer comes from, and the session is renewed only when asking the server
		provideHttpClient(withInterceptors([catalogInterceptor, offlineInterceptor, httpInterceptor])),
		DateFormatPipe,
		DialogService,
		// In development it would keep serving the old files
		provideServiceWorker('ngsw-worker.js', { enabled: !isDevMode(), registrationStrategy: 'registerWhenStable:30000' }),
		{ provide: LOCALE_ID, useValue: APP_LOCALE },
		{
			provide: APP_INITIALIZER,
			multi: true,
			deps: [PrimeNGConfig],
			useFactory: (config: PrimeNGConfig) => (): void => config.setTranslation(PRIMENG_TRANSLATION)
		}
	]
}
