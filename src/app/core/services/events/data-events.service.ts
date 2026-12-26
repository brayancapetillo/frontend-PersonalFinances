// - Angular Imports
import { Injectable } from '@angular/core'
import { Observable, Subject } from 'rxjs'

/**
 * Tells the application that the finances of the user changed.
 *
 * The navbar can register a transaction from any screen, so the screen behind
 * it cannot rely on having opened the form itself to know it has to reload.
 */
@Injectable({
	providedIn: 'root'
})
export class DataEventsService {
	private readonly changes$: Subject<void> = new Subject<void>()

	/**
	 * Emits after something is created, edited or removed.
	 *
	 * @public
	 * @returns {Observable<void>}
	 */
	public get changes(): Observable<void> {
		return this.changes$.asObservable()
	}

	/**
	 * Announces a change.
	 *
	 * @public
	 * @returns {void}
	 */
	public notify(): void {
		this.changes$.next()
	}
}
