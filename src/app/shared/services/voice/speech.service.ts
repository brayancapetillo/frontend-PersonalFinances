// - Angular Imports
import { DOCUMENT } from '@angular/common'
import { inject, Injectable, NgZone } from '@angular/core'
import { Observable } from 'rxjs'

// - Constant's Imports
import { APP_LOCALE } from '@shared/constants/global/locale/locale'

/** Why it stopped listening. */
export type speechError = 'denied' | 'silence' | 'offline' | 'unknown'

/** The part of the speech recognition of the browser that is used. TypeScript does not have it yet. */
interface speechRecognition {
	lang: string
	interimResults: boolean
	continuous: boolean
	onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
	onerror: ((event: { error: string }) => void) | null
	onend: (() => void) | null
	start(): void
	abort(): void
}

type speechRecognitionClass = new () => speechRecognition

const ERRORS: Record<string, speechError> = {
	'not-allowed': 'denied',
	'service-not-allowed': 'denied',
	'audio-capture': 'denied',
	'no-speech': 'silence',
	network: 'offline'
}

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

			const recognition: speechRecognition = new Recognition()
			recognition.lang = APP_LOCALE
			recognition.interimResults = true
			recognition.continuous = false
			recognition.onresult = ({ results }) =>
				this.zone.run(() =>
					subscriber.next(
						Array.from(results, (result) => result[0].transcript)
							.join(' ')
							.trim()
					)
				)
			recognition.onerror = ({ error }) => this.zone.run(() => subscriber.error(ERRORS[error] ?? 'unknown'))
			recognition.onend = () => this.zone.run(() => subscriber.complete())
			recognition.start()

			return () => {
				recognition.onresult = recognition.onerror = recognition.onend = null
				recognition.abort()
			}
		})
	}

	private get recognition(): speechRecognitionClass | undefined {
		return this.window['SpeechRecognition'] ?? this.window['webkitSpeechRecognition']
	}
}
