// - Angular Imports
import { DOCUMENT } from '@angular/common'
import { ApplicationRef, inject, Injectable } from '@angular/core'
import { SwUpdate, VersionEvent } from '@angular/service-worker'
import { BehaviorSubject, concat, first, interval, Observable } from 'rxjs'

/** How often it looks for a new version while the application stays open. */
const CHECK_INTERVAL: number = 6 * 60 * 60 * 1000

/** Tells when there is a new version of the application. */
@Injectable({
	providedIn: 'root'
})
export class UpdateService {
	private readonly swUpdate: SwUpdate = inject(SwUpdate)
	private readonly appRef: ApplicationRef = inject(ApplicationRef)
	private readonly document: Document = inject(DOCUMENT)

	private readonly isReady$: BehaviorSubject<boolean> = new BehaviorSubject<boolean>(false)

	/** Whether a new version is waiting. */
	public get isReady(): Observable<boolean> {
		return this.isReady$.asObservable()
	}

	/**
	 * Starts to look for new versions.
	 *
	 * @public
	 * @returns {void}
	 */
	public listen(): void {
		if (!this.swUpdate.isEnabled) return

		this.swUpdate.versionUpdates.subscribe((event: VersionEvent) => {
			if (event.type === 'VERSION_READY') this.isReady$.next(true)
		})
		// The files of the old version are gone: only loading it again fixes it
		this.swUpdate.unrecoverable.subscribe(() => this.reload())

		concat(this.appRef.isStable.pipe(first((isStable: boolean) => isStable)), interval(CHECK_INTERVAL)).subscribe(() => {
			// Without connection it fails, and the next time tries again
			this.swUpdate.checkForUpdate().catch(() => undefined)
		})
	}

	/**
	 * Opens the new version.
	 *
	 * @public
	 * @returns {void}
	 */
	public reload(): void {
		this.document.location.reload()
	}

	/**
	 * Leaves the new version for the next time the application is opened.
	 *
	 * @public
	 * @returns {void}
	 */
	public postpone(): void {
		this.isReady$.next(false)
	}
}
