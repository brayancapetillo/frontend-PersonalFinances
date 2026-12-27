// - Angular Imports
import { HttpTestingController } from '@angular/common/http/testing'
import { TestBed } from '@angular/core/testing'
import { SwPush } from '@angular/service-worker'
import { BehaviorSubject } from 'rxjs'

// - Service's Imports
import { NoticeService, noticeState } from './notice.service'

// - Util's Imports
import { provideTesting } from '@testing/provideTesting'

const SUBSCRIPTION = {
	endpoint: 'https://fcm.googleapis.com/fcm/send/a',
	toJSON: () => ({ endpoint: SUBSCRIPTION.endpoint, keys: { p256dh: 'p', auth: 'a' } })
} as unknown as PushSubscription

describe('NoticeService', () => {
	let service: NoticeService
	let backend: HttpTestingController
	let state: noticeState
	let subscription: BehaviorSubject<PushSubscription | null>
	let push: { isEnabled: boolean; subscription: BehaviorSubject<PushSubscription | null>; requestSubscription: jasmine.Spy; unsubscribe: jasmine.Spy }

	const posts = (path: string) => backend.match((request) => request.method === 'POST' && request.url.endsWith(path))
	const start = (key: string | null): void => {
		service.start()
		backend.expectOne((request) => request.url.endsWith('/push/key')).flush({ success: true, data: key })
	}

	beforeEach(() => {
		subscription = new BehaviorSubject<PushSubscription | null>(null)
		push = {
			isEnabled: true,
			subscription,
			// The library announces the subscription before it answers
			requestSubscription: jasmine.createSpy().and.callFake(async () => {
				subscription.next(SUBSCRIPTION)
				return SUBSCRIPTION
			}),
			unsubscribe: jasmine.createSpy().and.callFake(async () => subscription.next(null))
		}
		TestBed.configureTestingModule({ providers: [...provideTesting(), { provide: SwPush, useValue: push }] })
		service = TestBed.inject(NoticeService)
		backend = TestBed.inject(HttpTestingController)
		service.state.subscribe((value: noticeState) => (state = value))
		spyOnProperty(Notification, 'permission').and.returnValue('granted')
	})

	it('should not ask the server when the browser cannot receive them', () => {
		push.isEnabled = false
		service.start()

		expect(state).toBe('unsupported')
		backend.expectNone(() => true)
	})

	it('should say it when the server is not set up', () => {
		start(null)

		expect(state).toBe('unavailable')
	})

	it('should tell the server once when they are turned on', async () => {
		start('key')
		expect(state).toBe('off')

		const enabling: Promise<void> = service.enable()
		await new Promise((resolve) => setTimeout(resolve))
		const sent = posts('/push/subscription')
		expect(sent.length).toBe(1)
		expect(sent[0].request.body).toEqual({ endpoint: SUBSCRIPTION.endpoint, keys: { p256dh: 'p', auth: 'a' }, language: 'es', currency: 'MXN' })
		sent[0].flush({ success: true, data: null })
		await enabling

		expect(state).toBe('on')
	})

	it('should tell the server who uses the browser now', () => {
		subscription.next(SUBSCRIPTION)
		start('key')

		expect(state).toBe('on')
		expect(posts('/push/subscription').length).toBe(1)
	})

	it('should stop them in both sides', async () => {
		subscription.next(SUBSCRIPTION)
		start('key')

		const disabling: Promise<void> = service.disable()
		posts('/push/unsubscription')[0].flush(null, { status: 500, statusText: 'Error' })
		await disabling

		expect(push.unsubscribe).toHaveBeenCalledTimes(1)
		expect(state).toBe('off')
	})
})
