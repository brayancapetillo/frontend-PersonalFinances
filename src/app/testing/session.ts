// - Interface's Imports
import { sessionDTO } from '@shared/interfaces/dtos/auth/tokenSumary.dto'

/**
 * A session of the user 1, as the API opens it. Only the content of its token
 * matters in the browser: the signature is checked by the server.
 *
 * @param {number} seconds - How long its token lasts; the session lasts ten times more.
 * @param {string} name - Name of the user.
 * @returns {sessionDTO}
 */
export const createSession = (seconds: number = 900, name: string = 'Brayan'): sessionDTO => ({
	accessToken: `e30.${btoa(JSON.stringify({ id: 1, name, exp: Math.floor(Date.now() / 1000) + seconds }))}.x`,
	expiresAt: new Date(Date.now() + seconds * 10000).toISOString()
})
