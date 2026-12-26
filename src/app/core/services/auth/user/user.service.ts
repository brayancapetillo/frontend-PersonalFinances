// - Angular Imports
import { inject, Injectable } from '@angular/core'
import { BehaviorSubject, Observable } from 'rxjs'

// - Interface's Imports
import { sessionDTO } from '@shared/interfaces/dtos/auth/tokenSumary.dto'
import { signInSummary } from '@shared/interfaces/dtos/auth/signIn.dto'

// - Service's Imports
import { TokenService } from '@core/services/auth/token/token.service'

/** The user while there is no session. */
export const NOBODY: signInSummary = { id: 0, name: '' }

@Injectable({
	providedIn: 'root'
})
export class UserService {
	private readonly tokenService: TokenService = inject(TokenService)

	private $dataUser: BehaviorSubject<signInSummary> = new BehaviorSubject<signInSummary>(this.tokenService.user ?? NOBODY)

	get getUser(): Observable<signInSummary> {
		return this.$dataUser.asObservable()
	}

	set setUser(user: signInSummary) {
		this.$dataUser.next(user)
	}

	/**
	 * Opens or renews the session with what the API answered.
	 *
	 * @public
	 * @param {sessionDTO} session - The session.
	 * @param {boolean} isRemembered - Whether it outlives the browser. Left out, it stays as it was.
	 * @returns {void}
	 */
	public setUserByToken(session: sessionDTO, isRemembered?: boolean): void {
		this.tokenService.save(session, isRemembered)
		this.$dataUser.next(this.tokenService.user ?? NOBODY)
	}
}
