// - Angular Imports
import { HttpEvent, HttpHandlerFn, HttpInterceptorFn, HttpRequest, HttpResponse } from '@angular/common/http'
import { map, Observable } from 'rxjs'

// - Service's Imports
import { STRAIGHT } from '@core/services/offline/sync.service'

// - Constant's Imports
import { catalogLabel } from '@shared/constants/global/catalog/catalogLabels'

/** The lists whose own entries are the catalogue. */
const CATALOG_ENDPOINTS: RegExp = /\/(category|categoryType|accountType|bank)$/

/** Fields that hold the name of an entry nobody can create. The one of a category depends on who did. */
const NAME_FIELDS: ReadonlySet<string> = new Set(['categoryTypeName', 'bankName'])

/** Fields that hold a whole entry. */
const ENTRY_FIELDS: ReadonlySet<string> = new Set(['category', 'categoryType', 'accountType', 'bank', 'categories', 'byCategory'])

/**
 * Copies a value with the names of the catalogues translated.
 *
 * @param {unknown} value - Part of an answer.
 * @param {boolean} isEntry - Whether it is an entry of a catalogue, or a list of them.
 * @returns {unknown}
 */
const translate = (value: unknown, isEntry: boolean): unknown => {
	if (Array.isArray(value)) return value.map((item: unknown) => translate(item, isEntry))
	if (value === null || typeof value !== 'object') return value

	// The ones the user created already say what they wanted
	const { idUser, isOwnCategory } = value as { idUser?: number | null; isOwnCategory?: boolean }
	const isShared: boolean = !idUser && isOwnCategory !== true

	return Object.fromEntries(
		Object.entries(value).map(([field, content]: [string, unknown]) => {
			const isName: boolean = NAME_FIELDS.has(field) || (isShared && (field === 'categoryName' || (isEntry && field === 'name')))

			return [field, isName && typeof content === 'string' ? catalogLabel(content) : translate(content, ENTRY_FIELDS.has(field))]
		})
	)
}

/**
 * Translates the categories, the kinds of account and the banks as they arrive, so no
 * screen has to know they are seeded in English. Names the user wrote, like the
 * one of an account, are left alone.
 *
 * @param {HttpRequest<unknown>} request - Request about to be sent.
 * @param {HttpHandlerFn} next - Sends it.
 * @returns {Observable<HttpEvent<unknown>>}
 */
export const catalogInterceptor: HttpInterceptorFn = (request: HttpRequest<unknown>, next: HttpHandlerFn): Observable<HttpEvent<unknown>> => {
	// The copy of this device keeps the names as the API gives them, and they come through here when it answers
	if (request.context.get(STRAIGHT)) return next(request)

	return next(request).pipe(
		map((event: HttpEvent<unknown>) => {
			if (!(event instanceof HttpResponse) || event.body === null || typeof event.body !== 'object') return event

			const { data, ...rest } = event.body as { data?: unknown }

			return event.clone({ body: { ...rest, data: translate(data, CATALOG_ENDPOINTS.test(request.url)) } })
		})
	)
}
