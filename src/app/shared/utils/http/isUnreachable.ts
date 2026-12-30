// - Angular Imports
import { HttpErrorResponse } from '@angular/common/http'
import { TimeoutError } from 'rxjs'

// - Constant's Imports
import { serverErrorStatusCodes } from '@shared/constants/http/serverStatusCode'

/**
 * Answers that mean there is nobody on the other side: the network fails, the
 * proxy finds the server off or its database does not answer. With the
 * application installed, its service worker says 504.
 */
const UNREACHABLE: readonly number[] = [
	0,
	serverErrorStatusCodes.BAD_GATEWAY,
	serverErrorStatusCodes.SERVICE_UNAVAILABLE,
	serverErrorStatusCodes.GATEWAY_TIMEOUT
]

/**
 * Whether a request failed because nobody answered.
 *
 * @param {unknown} error - What it failed with.
 * @returns {boolean}
 */
export const isUnreachable = (error: unknown): boolean =>
	error instanceof TimeoutError || (error instanceof HttpErrorResponse && UNREACHABLE.includes(error.status))
