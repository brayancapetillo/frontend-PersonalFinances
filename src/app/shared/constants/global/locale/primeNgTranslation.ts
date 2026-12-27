// - PrimeNG Imports
import { Translation } from 'primeng/api'

// - Util's Imports
import { monthNames, weekdayNames } from '@shared/utils/date/date'
import { APP_REGION } from './locale'

/** Texts PrimeNG draws on its own, the ones the application shows. */
export const PRIMENG_TRANSLATION: Translation = {
	dayNames: weekdayNames('long'),
	dayNamesShort: weekdayNames('short'),
	dayNamesMin: weekdayNames('narrow'),
	monthNames: monthNames('long'),
	monthNamesShort: monthNames('short'),
	firstDayOfWeek: 0,
	dateFormat: APP_REGION.language === 'en' ? 'mm/dd/yy' : 'dd/mm/yy',
	today: $localize`Hoy`,
	clear: $localize`Limpiar`,
	emptyMessage: $localize`Sin resultados`,
	emptyFilterMessage: $localize`Sin resultados`,
	passwordPrompt: $localize`Escribe una contraseña`,
	weak: $localize`Débil`,
	medium: $localize`Regular`,
	strong: $localize`Fuerte`
}
