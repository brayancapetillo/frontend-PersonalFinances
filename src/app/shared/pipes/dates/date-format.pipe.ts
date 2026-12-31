// - Angular Imports
import { Pipe, PipeTransform } from '@angular/core'

// - Constant's Imports
import { APP_LOCALE } from '@shared/constants/global/locale/locale'

/** Named formats of the pipe. */
const FORMATS = {
	date: { day: 'numeric', month: 'short', year: 'numeric' },
	dateTime: { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }
} as const satisfies Record<string, Intl.DateTimeFormatOptions>

/**
 * Writes a date the way it is read in the region of the user.
 *
 * @example
 * {{ row.value | dateFormat: 'date' }}
 */
@Pipe({
	name: 'dateFormat',
	standalone: true
})
export class DateFormatPipe implements PipeTransform {
	/**
	 * @public
	 * @param {string | Date | number} value - Date to write.
	 * @param {keyof typeof FORMATS} format - How much of it.
	 * @returns {string}
	 */
	public transform(value: string | Date | number, format: keyof typeof FORMATS = 'dateTime'): string {
		// In a narrow column the line breaks before the hour, and not between it and its `p.m.`
		return new Date(value).toLocaleString(APP_LOCALE, FORMATS[format]).replace(/(:\d\d) /, '$1\u00a0')
	}
}
