// - Angular Imports
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing'
import { TestBed } from '@angular/core/testing'
import { BehaviorSubject, firstValueFrom } from 'rxjs'

// - Interceptor's Imports
import { catalogInterceptor } from '@core/interceptors/catalog/catalog.interceptor'
import { offlineInterceptor } from '@core/interceptors/offline/offline.interceptor'

// - Interface's Imports
import { successResponse } from '@shared/interfaces/api/successResponse'
import { syncStatus } from '@shared/interfaces/offline/offline'

// - Model's Imports
import { Account } from '@shared/models/account/account'

// - Service's Imports
import { TokenService } from '@core/services/auth/token/token.service'
import { TransactionService } from '@core/services/api/transaction/transaction.service'
import { ConnectionService } from './connection.service'
import { OfflineStoreService } from './offline-store.service'
import { OPERATION_HEADER, SyncService } from './sync.service'

// - Util's Imports
import { environment } from '../../../../environments/environment'
import { provideTesting } from '@testing/provideTesting'
import { createSession } from '@testing/session'
import { createSnapshot } from '@testing/snapshot'

describe('SyncService', () => {
	let sync: SyncService
	let backend: HttpTestingController
	let store: Map<string, unknown>
	let isOnline$: BehaviorSubject<boolean>

	const API: string = environment.urlApiPersonalFinances
	const expense = {
		idAccount: 1,
		idCategory: 7,
		idTransactionType: 1,
		amount: 50,
		transactionDate: new Date(),
		thirdParties: false,
		concept: 'Tacos',
		description: ''
	}

	/** Lets the promises in between go on. */
	const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 40))
	const status = (): Promise<syncStatus> => firstValueFrom(sync.status)
	const balance = async (): Promise<number> => {
		const { data } = await firstValueFrom(TestBed.inject(HttpClient).get<successResponse<Account[]>>(`${API}user/1/accounts`))

		return data[0].balance
	}
	const register = (changes: Partial<typeof expense> = {}): Promise<{ id: number } | null> =>
		firstValueFrom(TestBed.inject(TransactionService).save({ ...expense, ...changes }, null))
	const next = (method: string, path: string): TestRequest =>
		backend.expectOne((request) => request.method === method && request.url === `${API}${path}`)
	/** The copy is taken again at the end; what it brings does not matter here. */
	const dropRefresh = (): void =>
		backend.match((request) => request.method === 'GET').forEach((request) => request.flush(null, { status: 500, statusText: 'x' }))

	const start = async (stored: unknown = { snapshot: createSnapshot(), takenAt: new Date().toISOString() }): Promise<void> => {
		store = new Map<string, unknown>([['user-1', stored]])
		isOnline$ = new BehaviorSubject<boolean>(false)
		const connection: Partial<ConnectionService> = {
			get isOnline(): boolean {
				return isOnline$.value
			},
			changes: isOnline$,
			ready: async () => isOnline$.value,
			check: async () => isOnline$.value,
			lost: () => isOnline$.next(false)
		}

		TestBed.configureTestingModule({
			providers: [
				...provideTesting(),
				provideHttpClient(withInterceptors([catalogInterceptor, offlineInterceptor])),
				provideHttpClientTesting(),
				{ provide: ConnectionService, useValue: connection },
				{
					provide: OfflineStoreService,
					useValue: {
						read: async (key: string) => structuredClone(store.get(key) ?? null),
						write: async (key: string, value: unknown) => void store.set(key, structuredClone(value)),
						remove: async (key: string) => void store.delete(key)
					}
				}
			]
		})
		TestBed.inject(TokenService).save(createSession())
		sync = TestBed.inject(SyncService)
		backend = TestBed.inject(HttpTestingController)
		sync.start(1)
		await settle()
	}

	afterEach(() => {
		sync.stop()
		TestBed.inject(TokenService).clear()
	})

	it('should go on with the copy while the server is off, without asking it', async () => {
		await start()
		expect(await balance()).toBe(1000)

		const saved = await register()
		expect(saved?.id).toBeLessThan(0)
		expect(await balance()).toBe(950)
		expect((await status()).pending.map(({ title, detail }) => [title, detail])).toEqual([['Movimiento nuevo', 'Tacos · $50.00']])
		backend.expectNone(() => true)
	})

	it('should keep the changes when the application closes', async () => {
		await start()
		await register()

		expect((store.get('user-1') as { pending: unknown[] }).pending.length).toBe(1)
	})

	it('should send everything in order when the server comes back, with the real identifiers', async () => {
		await start()
		const http: HttpClient = TestBed.inject(HttpClient)
		const { data: category } = await firstValueFrom(
			http.post<successResponse<{ id: number }>>(`${API}category`, { name: 'Gatos', idCategoryType: 2 })
		)
		const saved = await register({ idCategory: category.id })
		await firstValueFrom(http.put(`${API}transaction/${saved?.id}/receipt`, { image: 'data:image/jpeg;base64,x' }))

		isOnline$.next(true)
		await settle()
		next('POST', 'category').flush({ success: true, data: { id: 40 } })
		await settle()
		const second: TestRequest = next('POST', 'transaction')
		expect(second.request.body.idCategory).toBe(40)
		expect(second.request.headers.get(OPERATION_HEADER)).toMatch(/^[\da-f-]{36}$/)
		second.flush({ success: true, data: { id: 90 } })
		await settle()
		next('PUT', 'transaction/90/receipt').flush({ success: true, data: null })
		await settle()
		dropRefresh()

		expect((await status()).pending).toEqual([])
		// The copy already has it, although it could not be taken again
		isOnline$.next(false)
		expect(await balance()).toBe(950)
	})

	it('should send a change again with its same identifier when the answer is lost', async () => {
		await start()
		await register()
		isOnline$.next(true)
		await settle()
		const first: TestRequest = next('POST', 'transaction')
		first.error(new ProgressEvent('error'))
		await settle()
		expect((await status()).pending.length).toBe(1)

		isOnline$.next(true)
		await settle()
		const second: TestRequest = next('POST', 'transaction')
		expect(second.request.headers.get(OPERATION_HEADER)).toBe(first.request.headers.get(OPERATION_HEADER))
		second.flush({ success: true, data: { id: 90 } })
		await settle()
		dropRefresh()
	})

	it('should keep a change whose server disappears while it is being saved', async () => {
		await start()
		isOnline$.next(true)
		await settle()
		dropRefresh()
		const saving = register()
		await settle()
		const sent: TestRequest = next('POST', 'transaction')
		sent.error(new ProgressEvent('error'))

		expect((await saving)?.id).toBeLessThan(0)
		const { isOnline, pending } = await status()
		expect(isOnline).toBeFalse()
		expect(pending[0].key).toBe(sent.request.headers.get(OPERATION_HEADER) ?? '')
	})

	it('should set aside what the server refuses, with what depended on it, and go on', async () => {
		await start()
		const saved = await register()
		await firstValueFrom(TestBed.inject(TransactionService).deleteTransaction(saved?.id ?? 0))
		await register({ concept: 'Café' })

		isOnline$.next(true)
		await settle()
		next('POST', 'transaction').flush({ message: 'account not found' }, { status: 404, statusText: 'Not found' })
		await settle()
		next('POST', 'transaction').flush({ success: true, data: { id: 91 } })
		await settle()
		dropRefresh()

		const { pending, refused } = await status()
		expect(pending).toEqual([])
		expect(refused.map(({ refusal }) => refusal)).toEqual(['account not found', 'it needs another change'])

		await sync.discard(refused[0].key)
		expect((await status()).refused.length).toBe(1)
	})

	it('should not repeat a change that may be registered, unless the user asks', async () => {
		await start()
		await register()
		for (let time = 0; time < 3; time++) {
			isOnline$.next(true)
			await settle()
			next('POST', 'transaction').flush({ message: 'the operation has no answer yet' }, { status: 409, statusText: 'Conflict' })
			await settle()
			dropRefresh()
		}
		const [refused] = (await status()).refused
		expect(refused.isUncertain).toBeTrue()

		isOnline$.next(true)
		void sync.retry(refused.key)
		await settle()
		const again: TestRequest = next('POST', 'transaction')
		expect(again.request.headers.get(OPERATION_HEADER)).not.toBe(refused.key)
		again.flush({ success: true, data: { id: 92 } })
		await settle()
		dropRefresh()
	})

	it('should explain a refusal the same way with the server off', async () => {
		await start()
		const attempt = firstValueFrom(TestBed.inject(HttpClient).delete(`${API}account/1`))

		await expectAsync(attempt).toBeRejectedWith(
			jasmine.objectContaining({ status: 409, error: { success: false, message: 'the account has movements' } })
		)
	})

	it('should forget the copy when the session ends, but not what was not sent', async () => {
		await start()
		await register()
		sync.forget()
		await settle()

		expect(store.get('user-1')).toEqual(jasmine.objectContaining({ snapshot: null, pending: [jasmine.anything()] }))
	})
})
