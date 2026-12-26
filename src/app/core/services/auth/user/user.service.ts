// - Angular Imports
import { inject, Injectable } from '@angular/core'
import { BehaviorSubject, Observable } from 'rxjs'

// - Interface's Imports
import { tokenSummary } from '@shared/interfaces/dtos/auth/tokenSumary.dto'
import { signInSummary } from '@shared/interfaces/dtos/auth/signIn.dto'

// - Service's Imports
import { TokenService } from '@core/services/auth/token/token.service'

// - Dependency's Imports
import { jwtDecode } from 'jwt-decode'

@Injectable({
	providedIn: 'root'
})
export class UserService {
	private readonly tokenService: TokenService = inject(TokenService)

	private $dataUser: BehaviorSubject<signInSummary> = new BehaviorSubject<signInSummary>({ id: 0, name: '' })
	constructor() {
		const { accessToken, refreshToken }: tokenSummary = this.tokenService

		if (accessToken && refreshToken) this.setUserByToken({ accessToken, refreshToken })
	}

	get getUser(): Observable<signInSummary> {
		return this.$dataUser.asObservable()
	}

	set setUser(user: signInSummary) {
		this.$dataUser.next(user)
	}

	/**
	 * Opens or renews the session with the tokens of the API.
	 *
	 * @public
	 * @param {tokenSummary} tokens - Tokens of the session.
	 * @param {boolean} isRemembered - Whether it outlives the browser. Left out, it stays as it was.
	 * @returns {Promise<void>}
	 */
	public async setUserByToken(tokens: tokenSummary, isRemembered?: boolean): Promise<void> {
		try {
			this.tokenService.save(tokens, isRemembered)

			const decodeToken = jwtDecode(tokens.accessToken) as signInSummary
			const { id, name } = decodeToken

			const dataUser: signInSummary = { id: id, name: name }
			this.$dataUser.next(dataUser)
		} catch (error) {
			// TODO: implement component 401 unauthorized
			console.log(error)
		}
	}
}
