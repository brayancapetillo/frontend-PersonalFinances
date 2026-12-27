// - Angular Imports
import { fakeAsync, TestBed, tick } from '@angular/core/testing'

// - Service's Imports
import { speechError, SpeechService } from './speech.service'

/** Recognition of a browser that does what the test says. */
class FakeRecognition {
	public static last: FakeRecognition
	public onaudiostart: (() => void) | null = null
	public onresult: ((event: object) => void) | null = null
	public onerror: ((event: { error: string }) => void) | null = null
	public onend: (() => void) | null = null
	public readonly start: jasmine.Spy = jasmine.createSpy()
	public readonly abort: jasmine.Spy = jasmine.createSpy()

	constructor() {
		FakeRecognition.last = this
	}
}

describe('SpeechService', () => {
	const target = window as unknown as Record<string, unknown>
	const original: unknown = target['SpeechRecognition']
	let texts: string[]
	let reason: speechError | null
	let isComplete: boolean

	const listen = (): FakeRecognition => {
		TestBed.inject(SpeechService)
			.listen()
			.subscribe({ next: (text: string) => texts.push(text), error: (error: speechError) => (reason = error), complete: () => (isComplete = true) })

		return FakeRecognition.last
	}

	beforeEach(() => {
		target['SpeechRecognition'] = FakeRecognition
		texts = []
		reason = null
		isComplete = false
	})

	afterEach(() => (target['SpeechRecognition'] = original))

	it('should give the text as it understands it', () => {
		const recognition: FakeRecognition = listen()
		recognition.onresult?.({ results: [[{ transcript: 'gasté 80' }]] })
		recognition.onresult?.({ results: [[{ transcript: 'gasté 80' }], [{ transcript: 'pesos ' }]] })
		recognition.onend?.()

		expect(texts).toEqual(['gasté 80', 'gasté 80 pesos'])
		expect([reason, isComplete]).toEqual([null, true])
	})

	it('should say that it heard nothing when it ends without a word', () => {
		listen().onend?.()

		expect([reason, isComplete]).toEqual(['silence', false])
	})

	it('should tell what is wrong', () => {
		const cases: Array<[string, speechError]> = [
			['not-allowed', 'denied'],
			['audio-capture', 'microphone'],
			['network', 'service'],
			['aborted', 'unknown']
		]

		for (const [error, expected] of cases) {
			listen().onerror?.({ error })
			expect(reason).withContext(error).toBe(expected)
		}
	})

	it('should not wait forever for a browser that never answers', fakeAsync(() => {
		const recognition: FakeRecognition = listen()
		recognition.onaudiostart?.()
		tick(15000)

		expect(reason).toBe('service')
		expect(recognition.abort).toHaveBeenCalled()
	}))
})
