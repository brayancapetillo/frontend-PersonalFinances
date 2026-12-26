// - Angular Imports
import { DestroyRef, inject, Injectable } from '@angular/core'
import { BehaviorSubject, firstValueFrom, Observable, Subject } from 'rxjs'

/**
 * How long a form lives, which decides what makes it lose its changes.
 *
 * - `page`: until the user goes to another page.
 * - `section`: until another section of the same page is opened.
 * - `dialog`: until its dialog is closed.
 */
export type formScope = 'page' | 'section' | 'dialog'

/** A form being watched. */
interface watchedForm {
	hasChanges: () => boolean
	scope: formScope
}

/**
 * Knows whether something typed has not been saved, and asks before it is lost.
 *
 * Each form says how to tell whether it has changes; the question is asked by
 * whoever is about to destroy it: the guard of the routes, a dialog that is
 * closing, or the sign out.
 *
 * @example
 * constructor() {
 * 	this.unsavedChanges.watch(() => this.form.dirty)
 * }
 */
@Injectable({
	providedIn: 'root'
})
export class UnsavedChangesService {
	private readonly forms: Set<watchedForm> = new Set<watchedForm>()

	//+===================== SUBJECTS =====================+\\
	private readonly isAsking$: BehaviorSubject<boolean> = new BehaviorSubject<boolean>(false)
	private readonly answer$: Subject<boolean> = new Subject<boolean>()
	private readonly discarded$: Subject<void> = new Subject<void>()

	/** The question on screen, so asking twice at once shares the answer. */
	private pending: Promise<boolean> | null = null

	constructor() {
		// Closing the tab or reloading: the browser asks with its own words, no page can change them
		window.addEventListener('beforeunload', (event: BeforeUnloadEvent) => {
			if (this.hasChanges('page')) event.preventDefault()
		})
	}

	/**
	 * Whether the question is on screen.
	 *
	 * @public
	 * @returns {Observable<boolean>}
	 */
	public get isAsking(): Observable<boolean> {
		return this.isAsking$.asObservable()
	}

	/**
	 * Emits when the user leaves a page without saving, for whatever does not
	 * disappear with it, like a dialog.
	 *
	 * @public
	 * @returns {Observable<void>}
	 */
	public get discarded(): Observable<void> {
		return this.discarded$.asObservable()
	}

	/**
	 * Watches a form until the component that calls it is destroyed. It has to
	 * be called from its constructor.
	 *
	 * @public
	 * @param {() => boolean} hasChanges - Whether the form has something unsaved right now.
	 * @param {formScope} scope - How long the form lives.
	 * @returns {void}
	 */
	public watch(hasChanges: () => boolean, scope: formScope = 'page'): void {
		const form: watchedForm = { hasChanges, scope }

		this.forms.add(form)
		inject(DestroyRef).onDestroy(() => this.forms.delete(form))
	}

	/**
	 * Whether the user may go on: there is nothing to lose, or they accept
	 * losing it.
	 *
	 * @public
	 * @param {formScope} scope - What is about to be left.
	 * @returns {Promise<boolean>}
	 */
	public async canLeave(scope: formScope = 'page'): Promise<boolean> {
		if (!this.hasChanges(scope)) return true

		this.pending ??= this.ask()
		const isLeaving: boolean = await this.pending

		if (isLeaving && scope === 'page') this.discarded$.next()

		return isLeaving
	}

	/**
	 * Answers the question on screen.
	 *
	 * @public
	 * @param {boolean} isLeaving - Whether the user goes on without saving.
	 * @returns {void}
	 */
	public answer(isLeaving: boolean): void {
		this.isAsking$.next(false)
		this.answer$.next(isLeaving)
	}

	/**
	 * Gives up on every change without asking, for when there is no way left to
	 * save them.
	 *
	 * @public
	 * @returns {void}
	 */
	public discard(): void {
		if (this.isAsking$.value) this.answer(true)

		this.discarded$.next()
	}

	//&===================== PRIVATE ======================&\\
	/**
	 * Whether leaving something would lose changes. Leaving the page takes
	 * everything in it, sections and dialogs included.
	 *
	 * @private
	 * @param {formScope} scope - What is about to be left.
	 * @returns {boolean}
	 */
	private hasChanges(scope: formScope): boolean {
		return [...this.forms].some((form: watchedForm) => (scope === 'page' || form.scope === scope) && form.hasChanges())
	}

	/**
	 * Shows the question and waits for its answer.
	 *
	 * @private
	 * @returns {Promise<boolean>}
	 */
	private async ask(): Promise<boolean> {
		const answer: Promise<boolean> = firstValueFrom(this.answer$)
		this.isAsking$.next(true)

		try {
			return await answer
		} finally {
			this.pending = null
		}
	}
}
