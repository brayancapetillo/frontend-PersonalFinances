import { loadTranslations } from '@angular/localize'

import { APP_REGION } from './app/shared/constants/global/locale/locale'

/**
 * Starts the application in the language of the user.
 *
 * The texts are resolved as each file is read, constants included, so the
 * application is imported after its translations and never before.
 *
 * @returns {Promise<void>}
 */
const start = async (): Promise<void> => {
	document.documentElement.lang = APP_REGION.language

	if (APP_REGION.language === 'en') loadTranslations((await import('./locale/messages.en.json')).default.translations)

	const [{ bootstrapApplication }, { appConfig }, { AppComponent }] = await Promise.all([
		import('@angular/platform-browser'),
		import('./app/app.config'),
		import('./app/app.component')
	])

	await bootstrapApplication(AppComponent, appConfig)
}

start().catch((err: unknown) => console.error(err))
