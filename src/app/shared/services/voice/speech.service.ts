// - Angular Imports
import { DOCUMENT } from '@angular/common'
import { inject, Injectable, NgZone } from '@angular/core'
import { Observable } from 'rxjs'

// - Constant's Imports
import { APP_LOCALE } from '@shared/constants/global/locale/locale'

/**
 * Why it stopped listening:
 * - `denied`: the user, or the browser, did not allow the microphone.
 * - `microphone`: there is none, or it does not work.
 * - `service`: the browser says it can listen, but nobody answers. It happens in Opera, Edge and Brave.
 */
export type speechError = 'denied' | 'microphone' | 'silence' | 'offline' | 'service' | 'unknown'

/** The part of the speech recognition of the browser that is used. TypeScript does not have it yet. */
interface speechRecognition {
	lang: string
	interimResults: boolean
	continuous: boolean
	onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
	onerror: ((event: { error: string }) => void) | null
	onaudiostart: (() => void) | null
	onend: (() => void) | null
	start(): void
	abort(): void
}

type speechRecognitionClass = new () => speechRecognition

const ERRORS: Record<string, speechError> = {
	'not-allowed': 'denied',
	'service-not-allowed': 'denied',
	'audio-capture': 'microphone',
	'no-speech': 'silence',
	'language-not-supported': 'service',
	network: 'service'
}

/** Time to understand something once the microphone is open, in milliseconds. */
const ANSWER_TIMEOUT: number = 15000

/** Turns what the user says into text, with the recognition of the browser. */
@Injectable({
	providedIn: 'root'
})
export class SpeechService {
	private readonly zone: NgZone = inject(NgZone)
	private readonly window = inject(DOCUMENT).defaultView as unknown as Record<string, speechRecognitionClass | undefined>

	/** Whether the browser can do it: Firefox cannot. */
	public get isSupported(): boolean {
		return this.recognition !== undefined
	}

	/**
	 * Listens until the user stops talking. It emits all the text each time it
	 * understands something more, and leaving the subscription stops it.
	 *
	 * @public
	 * @returns {Observable<string>} It fails with a `speechError`.
	 */
	public listen(): Observable<string> {
		return new Observable<string>((subscriber) => {
			const Recognition: speechRecognitionClass | undefined = this.recognition
			if (Recognition === undefined) {
				subscriber.error('unknown' satisfies speechError)
				return undefined
			}

			let hasHeard: boolean = false
			let timer: ReturnType<typeof setTimeout> | undefined
			const fail = (reason: speechError): void => this.zone.run(() => subscriber.error(reason))

			const recognition: speechRecognition = new Recognition()
			recognition.lang = APP_LOCALE
			recognition.interimResults = true
			recognition.continuous = false
			// Some browsers open the microphone and never say anything else
			recognition.onaudiostart = () => (timer = setTimeout(() => fail('service'), ANSWER_TIMEOUT))
			recognition.onresult = ({ results }) => {
				hasHeard = true
				clearTimeout(timer)
				this.zone.run(() =>
					subscriber.next(
						Array.from(results, (result) => result[0].transcript)
							.join(' ')
							.trim()
					)
				)
			}
			recognition.onerror = ({ error }) => fail(this.reasonOf(error))
			// Ending without a word is not an error for the browser, but it is for the user
			recognition.onend = () => (hasHeard ? this.zone.run(() => subscriber.complete()) : fail('silence'))
			recognition.start()

			return () => {
				clearTimeout(timer)
				recognition.onaudiostart = recognition.onresult = recognition.onerror = recognition.onend = null
				recognition.abort()
			}
		})
	}

	/**
	 * What an error of the browser means for the user.
	 *
	 * @private
	 * @param {string} error - Its code.
	 * @returns {speechError}
	 */
	private reasonOf(error: string): speechError {
		if (error === 'network' && !navigator.onLine) return 'offline'

		return ERRORS[error] ?? 'unknown'
	}

	private get recognition(): speechRecognitionClass | undefined {
		return this.window['SpeechRecognition'] ?? this.window['webkitSpeechRecognition']
	}
}
