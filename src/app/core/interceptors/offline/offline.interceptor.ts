// - Angular Imports
import { HttpErrorResponse, HttpEvent, HttpHandlerFn, HttpInterceptorFn, HttpRequest, HttpResponse } from '@angular/common/http'
import { inject } from '@angular/core'
import { catchError, from, Observable, switchMap, tap, throwError, timeout, TimeoutError } from 'rxjs'

// - Environment's Imports
import { environment } from '../../../../environments/environment'

// - Constant's Imports
import { successStatusCodes } from '@shared/constants/http/successStatusCode'

// - Interface's Imports
import { changeMethod } from '@shared/interfaces/offline/offline'

// - Util's Imports
import { answerFilters, canAnswer } from '@shared/utils/offline/answers'
import { canChange, ChangeRefusal } from '@shared/utils/offline/changes'
import { isUnreachable } from '@shared/utils/http/isUnreachable'

// - Service's Imports
import { TokenService } from '@core/services/auth/token/token.service'
import { ConnectionService } from '@core/services/offline/connection.service'
import { OPERATION_HEADER, STRAIGHT, SyncService } from '@core/services/offline/sync.service'

/** Time the server has before the copy of this device answers, in milliseconds. */
const READ_TIMEOUT: number = 8000

/** The same for a change. It can still arrive later: its identifier keeps it from counting twice. */
const WRITE_TIMEOUT: number = 15000

/** Photos take longer to go out. */
const RECEIPT_PATH: RegExp = /\/receipt$/
const RECEIPT_TIMEOUT: number = 45000

/** Without a session there is nothing to answer with. */
const AUTH_PATH: RegExp = /^auth\//
const AUTH_TIMEOUT: number = 20000

/**
 * Answers from the copy of this device when the server is not there, and keeps
 * the changes to send them later. No screen has to know about it.
 *
 * While there are changes on their way, the copy answers even with the server
 * back: it does not have them yet, and they would disappear for a moment.
 *
 * @param {HttpRequest<unknown>} request - Request about to be sent.
 * @param {HttpHandlerFn} next - Sends it.
 * @returns {Observable<HttpEvent<unknown>>}
 */
export const offlineInterceptor: HttpInterceptorFn = (request: HttpRequest<unknown>, next: HttpHandlerFn): Observable<HttpEvent<unknown>> => {
	const [address]: string[] = request.url.split('?')
	const path: string = address.slice(environment.urlApiPersonalFinances.length)

	if (!address.startsWith(environment.urlApiPersonalFinances) || request.context.get(STRAIGHT)) return next(request)
	if (AUTH_PATH.test(path)) return withLimit(request, next)

	const sync: SyncService = inject(SyncService)
	const connection: ConnectionService = inject(ConnectionService)
	const idUser: number = inject(TokenService).user?.id ?? 0

	return from(Promise.all([connection.ready(), sync.open(idUser)])).pipe(
		switchMap(([isOnline]: [boolean, void]) =>
			request.method === 'GET'
				? read(request, path, next, isOnline, { sync, connection })
				: write(request, path, next, isOnline, { sync, connection })
		)
	)
}

/** What both kinds of request need. */
interface offlineServices {
	sync: SyncService
	connection: ConnectionService
}

/**
 * An answer like the ones of the API.
 *
 * @param {HttpRequest<unknown>} request - What it answers to.
 * @param {unknown} data - What it carries.
 * @returns {HttpResponse<unknown>}
 */
const respond = (request: HttpRequest<unknown>, data: unknown): HttpResponse<unknown> =>
	new HttpResponse({ status: successStatusCodes.OK, url: request.urlWithParams, body: { success: true, message: '', data } })

/** What a request fails with when nobody can answer it. */
const nobody = (request: HttpRequest<unknown>): Observable<never> =>
	throwError(() => new HttpErrorResponse({ status: 0, url: request.urlWithParams }))

/**
 * Asks the server, without waiting forever for a computer that is off.
 *
 * @param {HttpRequest<unknown>} request - What is asked for.
 * @param {HttpHandlerFn} next - Asks the server.
 * @returns {Observable<HttpEvent<unknown>>}
 */
const withLimit = (request: HttpRequest<unknown>, next: HttpHandlerFn): Observable<HttpEvent<unknown>> =>
	next(request).pipe(
		timeout({ first: AUTH_TIMEOUT }),
		catchError((error: unknown) => (error instanceof TimeoutError ? nobody(request) : throwError(() => error)))
	)

/**
 * @param {HttpRequest<unknown>} request - What is asked for.
 * @param {string} path - Path in the API, without its address.
 * @param {HttpHandlerFn} next - Asks the server.
 * @param {boolean} isOnline - Whether the server is there.
 * @param {offlineServices} services - Where the copy is.
 * @returns {Observable<HttpEvent<unknown>>}
 */
const read = (
	request: HttpRequest<unknown>,
	path: string,
	next: HttpHandlerFn,
	isOnline: boolean,
	{ sync, connection }: offlineServices
): Observable<HttpEvent<unknown>> => {
	const fromCopy = (): Observable<HttpEvent<unknown>> => {
		const filters: answerFilters = Object.fromEntries(request.params.keys().map((name: string) => [name, request.params.get(name) ?? '']))
		const data: unknown = canAnswer(path) ? sync.answer(path, filters) : sync.pendingReceipt(path)

		return data === undefined ? nobody(request) : from([respond(request, data)])
	}

	if (!isOnline) return fromCopy()

	const ask = (): Observable<HttpEvent<unknown>> => {
		const { path: realPath } = sync.withRealIds(path, null)

		return next(request.clone({ url: `${environment.urlApiPersonalFinances}${realPath}` })).pipe(
			timeout({ first: READ_TIMEOUT }),
			catchError((error: unknown) => {
				if (!isUnreachable(error)) return throwError(() => error)

				connection.lost()

				return fromCopy()
			})
		)
	}

	// What the copy does not have is asked to the server anyway
	return sync.hasPending ? fromCopy().pipe(catchError(() => ask())) : ask()
}

/**
 * @param {HttpRequest<unknown>} request - The change.
 * @param {string} path - Path in the API, without its address.
 * @param {HttpHandlerFn} next - Sends it.
 * @param {boolean} isOnline - Whether the server is there.
 * @param {offlineServices} services - Where it is kept.
 * @returns {Observable<HttpEvent<unknown>>}
 */
const write = (
	request: HttpRequest<unknown>,
	path: string,
	next: HttpHandlerFn,
	isOnline: boolean,
	{ sync, connection }: offlineServices
): Observable<HttpEvent<unknown>> => {
	const method: changeMethod = request.method as changeMethod
	if (!canChange(method, path)) return isOnline ? next(request) : nobody(request)

	const real = sync.withRealIds(path, request.body)
	const key: string = crypto.randomUUID()

	const later = (): Observable<HttpEvent<unknown>> =>
		from(sync.register(method, real.path, real.body, key)).pipe(
			switchMap((data: unknown) => from([respond(request, data)])),
			// The same error the server would give, so the screens explain it with the same words
			catchError((error: unknown) =>
				throwError(() =>
					error instanceof ChangeRefusal
						? new HttpErrorResponse({ status: error.status, url: request.urlWithParams, error: { success: false, message: error.message } })
						: error
				)
			)
		)

	// After the ones that are waiting: it may depend on them
	if (!isOnline || sync.hasPending) return later()

	const sent: HttpRequest<unknown> = request.clone({
		url: `${environment.urlApiPersonalFinances}${real.path}`,
		body: real.body,
		setHeaders: { [OPERATION_HEADER]: key }
	})

	return next(sent).pipe(
		timeout(RECEIPT_PATH.test(path) ? RECEIPT_TIMEOUT : WRITE_TIMEOUT),
		tap((event: HttpEvent<unknown>) => {
			if (event instanceof HttpResponse) sync.confirm(method, real.path, real.body, (event.body as { data?: unknown } | null)?.data)
		}),
		catchError((error: unknown) => {
			if (!isUnreachable(error)) return throwError(() => error)

			connection.lost()

			return later()
		})
	)
}
