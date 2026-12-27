// - Angular Imports
import { EnvironmentProviders, LOCALE_ID, Provider } from '@angular/core'
import { registerLocaleData } from '@angular/common'
import { provideHttpClient } from '@angular/common/http'
import { provideHttpClientTesting } from '@angular/common/http/testing'
import { provideNoopAnimations } from '@angular/platform-browser/animations'
import { provideRouter } from '@angular/router'
import { provideServiceWorker } from '@angular/service-worker'
import localeEsMx from '@angular/common/locales/es-MX'

// - PrimeNG Imports
import { MessageService } from 'primeng/api'
import { DialogService, DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog'

// - Constant's Imports
import { APP_LOCALE } from '@shared/constants/global/locale/locale'

// - Pipe's Imports
import { DateFormatPipe } from '@shared/pipes/dates/date-format.pipe'

registerLocaleData(localeEsMx)

/**
 * What the application provides at its root, for the tests: the requests never
 * leave the browser and the animations end at once.
 *
 * @returns {(Provider | EnvironmentProviders)[]}
 */
export const provideTesting = (): (Provider | EnvironmentProviders)[] => [
	provideRouter([]),
	provideHttpClient(),
	provideHttpClientTesting(),
	provideNoopAnimations(),
	provideServiceWorker('', { enabled: false }),
	MessageService,
	DialogService,
	DynamicDialogConfig,
	DynamicDialogRef,
	DateFormatPipe,
	{ provide: LOCALE_ID, useValue: APP_LOCALE }
]
