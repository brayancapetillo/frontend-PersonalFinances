// - Angular Imports
import { TestBed } from '@angular/core/testing'

// - Service's Imports
import { ConnectionService } from './connection.service'

describe('ConnectionService', () => {
	let fetching: jasmine.Spy

	const answer = (body: unknown, status: number = 200): Promise<Response> => Promise.resolve(new Response(JSON.stringify(body), { status }))
	const open = (): ConnectionService => TestBed.runInInjectionContext(() => new ConnectionService())

	beforeEach(() => {
		localStorage.removeItem('serverWasOff')
		fetching = spyOn(window, 'fetch').and.callFake(() => answer({ success: true }))
	})
	afterEach(() => localStorage.removeItem('serverWasOff'))

	it('should ask once for everyone who wants to know', async () => {
		const connection: ConnectionService = open()

		expect(await Promise.all([connection.ready(), connection.ready()])).toEqual([true, true])
		expect(await connection.ready()).toBeTrue()
		expect(fetching).toHaveBeenCalledTimes(1)
	})

	it('should not take for the server a page that answers in its place, nor one without its database', async () => {
		fetching.and.callFake(() => Promise.resolve(new Response('<html></html>')))
		expect(await open().ready()).toBeFalse()

		fetching.and.callFake(() => answer({ success: false }, 503))
		expect(await open().check()).toBeFalse()
	})

	it('should open at once when the server was off, and find out later that it is back', async () => {
		fetching.and.rejectWith(new TypeError('failed'))
		expect(await open().ready()).toBeFalse()

		let respond: (response: Response) => void = () => undefined
		fetching.and.returnValue(new Promise<Response>((resolve) => (respond = resolve)))
		const connection: ConnectionService = open()
		expect(await connection.ready()).toBeFalse()

		respond(new Response(JSON.stringify({ success: true })))
		expect(await connection.check()).toBeTrue()
		expect(await connection.ready()).toBeTrue()
	})
})
