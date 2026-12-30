// - Angular Imports
import { inject, Injectable } from '@angular/core'
import { HttpClient, HttpContext, HttpContextToken, HttpErrorResponse, HttpParams } from '@angular/common/http'
import { auditTime, BehaviorSubject, firstValueFrom, Observable, Subscription, timeout } from 'rxjs'

// - Environment's Imports
import { environment } from '../../../../environments/environment'

// - Constant's Imports
import { clientErrorStatusCodes } from '@shared/constants/http/clientErroStatusCode'
import { serverErrorStatusCodes } from '@shared/constants/http/serverStatusCode'
import { MAX_PAGE_SIZE } from '@shared/constants/global/api/pagination'

// - Interface's Imports
import { successResponse } from '@shared/interfaces/api/successResponse'
import { transactionListItem } from '@shared/interfaces/dtos/transaction/transactionListItem'
import { transferListItem } from '@shared/interfaces/dtos/transfer/transfer'
import { changeMethod, financesSnapshot, pendingOperation, syncStatus } from '@shared/interfaces/offline/offline'

// - Util's Imports
import { answerFilters, answerFrom, REPEATED_PATHS } from '@shared/utils/offline/answers'
import { applyChange, changeResult, isCreation } from '@shared/utils/offline/changes'
import { describeChange } from '@shared/utils/offline/describeChange'
import { isUnreachable } from '@shared/utils/http/isUnreachable'

// - Service's Imports
import { DataEventsService } from '@core/services/events/data-events.service'
import { ToastMessageService } from '@core/services/messageService/toast-message.service'
import { ConnectionService } from './connection.service'
import { OfflineStoreService } from './offline-store.service'

/** Marks the requests that go to the server as they are, without the copy of this device in between. */
export const STRAIGHT: HttpContextToken<boolean> = new HttpContextToken<boolean>(() => false)

/** Header that identifies a change, so the server registers it once. */
export const OPERATION_HEADER: string = 'Idempotency-Key'

/** Months of movements the copy holds before the current one. */
const HISTORY_MONTHS: number = 12

/** Time the server has for each change, in milliseconds. A photo takes a while. */
const SEND_TIMEOUT: number = 30000

/** Time to wait after a change to take the copy again, so several in a row share it. */
const REFRESH_DELAY: number = 1500

/** Failures of the server with the same change before leaving it aside. */
const MAX_ATTEMPTS: number = 3

/** Name two tabs use to agree on which one sends the changes. */
const SYNC_LOCK: string = 'personal-finances-sync'

/** Fields that point at something else. */
const ID_FIELD: RegExp = /^id[A-Z]/

/** Why a change is left aside when what it needed was not accepted. */
const DEPENDS: string = 'it needs another change'

/** What this device keeps of a user. */
interface storedData {
	snapshot: financesSnapshot | null
	takenAt: string | null
	pending: pendingOperation[]
	refused: pendingOperation[]
	/** Last identifier given here to something the server does not know yet. */
	lastId: number
	/** The identifiers the server gave to what was created here. */
	aliases: Record<number, number>
}

const NOTHING: storedData = { snapshot: null, takenAt: null, pending: [], refused: [], lastId: 0, aliases: {} }

/**
 * Keeps the application working without the server.
 *
 * It holds a copy of the finances and the changes that have not been sent. What
 * the screens see is the copy with those changes on top. When the server comes
 * back they are sent in order, each with an identifier of its own: if an answer
 * was lost on the way, sending it again does not repeat it.
 */
@Injectable({
	providedIn: 'root'
})
export class SyncService {
	//+==================== SERVICES =====================+\\
	private readonly http: HttpClient = inject(HttpClient)
	private readonly store: OfflineStoreService = inject(OfflineStoreService)
	private readonly connection: ConnectionService = inject(ConnectionService)
	private readonly dataEvents: DataEventsService = inject(DataEventsService)
	private readonly toastMessage: ToastMessageService = inject(ToastMessageService)

	private readonly status$: BehaviorSubject<syncStatus> = new BehaviorSubject<syncStatus>({
		isOnline: true,
		isSyncing: false,
		pending: [],
		refused: [],
		takenAt: null
	})

	//+====================== STATE ======================+\\
	private idUser: number = 0
	private data: storedData = structuredClone(NOTHING)
	/** The copy with the pending changes on top; null when it has to be worked out again. */
	private view: financesSnapshot | null = null

	private opening: Promise<void> = Promise.resolve()
	/** Tells the other tabs that what is kept changed. */
	private readonly tabs: BroadcastChannel | null = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(SYNC_LOCK)
	private sending: Promise<void> | null = null
	private watching: Subscription = Subscription.EMPTY

	constructor() {
		this.tabs?.addEventListener('message', ({ data: key }: MessageEvent<string>) => {
			if (this.idUser === 0 || key !== this.key) return

			this.store.read<storedData>(key).then((stored: storedData | null) => {
				if (stored === null || key !== this.key) return
				this.data = { ...structuredClone(NOTHING), ...stored }
				this.view = null
				this.publish(this.sending !== null)
			})
		})
	}

	/** How this device is with the server. */
	public get status(): Observable<syncStatus> {
		return this.status$.asObservable()
	}

	/** Whether there are changes the server does not have. */
	public get hasPending(): boolean {
		return this.data.pending.length > 0
	}

	//&==================== LIFECYCLE ====================&\\
	/**
	 * Starts to keep the copy up to date. Only once the user is inside.
	 *
	 * @public
	 * @param {number} idUser - Who is signed in.
	 * @returns {void}
	 */
	public start(idUser: number): void {
		this.watching.unsubscribe()
		this.watching = new Subscription()
		void this.open(idUser)
		// Without it, a phone short of space could throw the copy away
		void navigator.storage?.persist?.().catch(() => false)

		let wasOnline: boolean | null = null
		this.watching.add(
			this.connection.changes.subscribe((isOnline: boolean) => {
				if (!isOnline && wasOnline !== null) {
					this.toastMessage.add(
						'info',
						$localize`Sin conexión con tu servidor`,
						$localize`Puedes seguir: lo que registres se guarda en este dispositivo y se envía después.`
					)
				}
				const isBack: boolean = isOnline && wasOnline === false
				wasOnline = isOnline
				this.publish()
				if (isOnline) void this.synchronize(isBack)
			})
		)
		this.watching.add(this.dataEvents.changes.pipe(auditTime(REFRESH_DELAY)).subscribe(() => void this.refresh()))
		void this.connection.ready()
	}

	/**
	 * Stops, without forgetting anything.
	 *
	 * @public
	 * @returns {void}
	 */
	public stop(): void {
		this.watching.unsubscribe()
	}

	/**
	 * Reads what this device keeps of a user.
	 *
	 * @public
	 * @param {number} idUser - Who is signed in.
	 * @returns {Promise<void>}
	 */
	public open(idUser: number): Promise<void> {
		if (idUser === this.idUser) return this.opening

		this.idUser = idUser
		this.data = structuredClone(NOTHING)
		this.view = null
		this.opening = this.store.read<storedData>(this.key).then((stored: storedData | null) => {
			if (stored !== null && this.idUser === idUser) this.data = { ...structuredClone(NOTHING), ...stored }
			this.view = null
			this.publish()
		})

		return this.opening
	}

	/**
	 * Forgets the copy when the session ends. What has not been sent stays: it is
	 * nowhere else, and it goes the next time the same user comes in.
	 *
	 * @public
	 * @returns {void}
	 */
	public forget(): void {
		this.stop()
		if (this.idUser === 0) return

		const { pending, refused, lastId, aliases } = this.data
		this.data = { ...structuredClone(NOTHING), pending, refused, lastId, aliases }
		this.view = null
		if (pending.length + refused.length > 0) void this.save()
		else void this.store.remove(this.key)

		this.idUser = 0
		this.data = structuredClone(NOTHING)
		this.publish()
	}

	//&===================== ANSWERS =====================&\\
	/**
	 * What the copy says to a request.
	 *
	 * @public
	 * @param {string} path - Path in the API, without its address.
	 * @param {answerFilters} filters - What was asked for.
	 * @returns {unknown} Undefined when the copy does not have it.
	 */
	public answer(path: string, filters: answerFilters): unknown {
		const snapshot: financesSnapshot | null = this.current

		// A copy of the answer: a screen that changes what it gets must not change this one
		return snapshot === null ? undefined : structuredClone(answerFrom(path, filters, snapshot))
	}

	/**
	 * Photo of a receipt that has not been sent.
	 *
	 * @public
	 * @param {string} path - Path of the receipt.
	 * @returns {string | undefined} Undefined when there is none waiting.
	 */
	public pendingReceipt(path: string): string | undefined {
		return this.data.pending.filter((operation: pendingOperation) => operation.path === path && operation.method === 'PUT').at(-1)?.body?.[
			'image'
		] as string | undefined
	}

	//&===================== CHANGES =====================&\\
	/**
	 * Makes a change in this device, to send it later.
	 *
	 * @public
	 * @param {changeMethod} method - Method of the request.
	 * @param {string} path - Path in the API, without its address.
	 * @param {unknown} body - What was going to be sent.
	 * @param {string} key - Identifier of the change.
	 * @returns {Promise<unknown>} What the server would answer.
	 * @throws {ChangeRefusal} When the server would refuse it.
	 */
	public async register(method: changeMethod, path: string, body: unknown, key: string): Promise<unknown> {
		const snapshot: financesSnapshot | null = this.current
		if (snapshot === null) throw new HttpErrorResponse({ status: 0 })

		const temporaryId: number = this.data.lastId - 1
		const change = { method, path, body: this.plain(body), madeAt: new Date().toISOString() }
		const { snapshot: changed, data }: changeResult = applyChange(snapshot, change, this.idUser, temporaryId)

		this.data.pending.push({
			key,
			...change,
			...describeChange(change, snapshot),
			attempts: 0,
			...(isCreation(method, path) ? { temporaryId } : {})
		})
		this.data.lastId = temporaryId
		this.view = changed
		// Before saying it is registered: closing the application right after must not lose it
		await this.save()
		this.publish()

		return structuredClone(data)
	}

	/**
	 * Puts in the copy a change the server already registered, so losing the
	 * connection before taking a new one does not make it disappear.
	 *
	 * @public
	 * @param {changeMethod} method - Method of the request.
	 * @param {string} path - Path in the API, without its address.
	 * @param {unknown} body - What was sent.
	 * @param {unknown} answer - What the server answered.
	 * @returns {void}
	 */
	public confirm(method: changeMethod, path: string, body: unknown, answer: unknown): void {
		this.applyToCopy({ method, path, body: this.plain(body), madeAt: new Date().toISOString() }, this.idOf(answer))
	}

	/**
	 * Uses the identifier the server gave to something that was created here, for
	 * a screen that was opened before.
	 *
	 * @public
	 * @param {string} path - Path in the API, without its address.
	 * @param {unknown} body - What is going to be sent.
	 * @returns {{ path: string, body: unknown }}
	 */
	public withRealIds(path: string, body: unknown): { path: string; body: unknown } {
		if (Object.keys(this.data.aliases).length === 0) return { path, body }

		return this.translate(path, this.plain(body), this.data.aliases) as { path: string; body: unknown }
	}

	/**
	 * Sends again a change that was not accepted.
	 *
	 * @public
	 * @param {string} key - The change.
	 * @returns {Promise<void>}
	 */
	public async retry(key: string): Promise<void> {
		const operation: pendingOperation | undefined = this.data.refused.find((item: pendingOperation) => item.key === key)
		if (operation === undefined) return

		this.data.refused = this.data.refused.filter((item: pendingOperation) => item !== operation)
		// The server is still waiting for the end of the old one: only a new identifier goes through
		this.data.pending.push({
			...operation,
			key: operation.isUncertain === true ? crypto.randomUUID() : key,
			attempts: 0,
			refusal: undefined,
			isUncertain: undefined
		})
		await this.keepAndTell()
		await this.synchronize()
	}

	/**
	 * Gives up a change that was not accepted.
	 *
	 * @public
	 * @param {string} key - The change.
	 * @returns {Promise<void>}
	 */
	public async discard(key: string): Promise<void> {
		this.data.refused = this.data.refused.filter((operation: pendingOperation) => operation.key !== key)
		await this.keepAndTell()
	}

	//&================= SYNCHRONIZATION =================&\\
	/**
	 * Looks for the server and, if it is there, sends what is pending.
	 *
	 * @public
	 * @returns {Promise<void>}
	 */
	public async tryNow(): Promise<void> {
		if (await this.connection.check()) await this.synchronize()
	}

	/**
	 * Sends what is pending and takes the copy again.
	 *
	 * @public
	 * @param {boolean} isBack - Whether the server was gone: the screens show the copy and have to ask again.
	 * @returns {Promise<void>}
	 */
	public async synchronize(isBack: boolean = false): Promise<void> {
		await this.opening
		const isSent: boolean = this.hasPending
		if (isSent) await (this.sending ??= this.sendAll().finally(() => (this.sending = null)))

		await this.refresh()
		if ((isSent || isBack) && this.connection.isOnline) this.dataEvents.notify()
	}

	/**
	 * Takes a new copy of the finances. If it fails, the one there was stays.
	 *
	 * @public
	 * @returns {Promise<void>}
	 */
	public async refresh(): Promise<void> {
		const idUser: number = this.idUser
		if (idUser === 0 || !this.connection.isOnline || this.hasPending) return

		try {
			const snapshot: financesSnapshot = await this.download(idUser)
			// While it was on its way the user may have left, or registered something the copy does not have
			if (idUser !== this.idUser || this.hasPending) return

			this.data.snapshot = snapshot
			this.data.takenAt = new Date().toISOString()
			this.view = null
			await this.save()
			this.publish()
		} catch (error: unknown) {
			if (isUnreachable(error)) this.connection.lost()
		}
	}

	/**
	 * Sends the pending changes, one by one and in order: some depend on others.
	 * With two tabs open, only one does it.
	 *
	 * @private
	 * @returns {Promise<void>}
	 */
	private async sendAll(): Promise<void> {
		if (navigator.locks === undefined) return this.sendQueue()

		await navigator.locks.request(`${SYNC_LOCK}-${this.idUser}`, { ifAvailable: true }, async (lock: Lock | null) => {
			if (lock !== null) await this.sendQueue()
		})
	}

	/**
	 * @private
	 * @returns {Promise<void>}
	 */
	private async sendQueue(): Promise<void> {
		const idUser: number = this.idUser
		this.publish(true)
		let sent: number = 0
		const refusedBefore: number = this.data.refused.length

		while (this.data.pending.length > 0) {
			const [operation]: pendingOperation[] = this.data.pending

			try {
				const answer: unknown = await this.send(operation)
				if (idUser !== this.idUser) return
				this.settle(operation, answer)
				sent++
			} catch (error: unknown) {
				// The session ended while it was sending: what is left has already been kept
				if (idUser !== this.idUser) return
				if (!this.setAside(operation, error)) break
			}

			await this.save()
			this.publish(true)
		}

		this.view = null
		await this.save()
		this.publish()
		this.tell(sent, this.data.refused.length - refusedBefore)
	}

	/**
	 * Sends a change to the server.
	 *
	 * @private
	 * @param {pendingOperation} operation - The change.
	 * @returns {Promise<unknown>} What the server answered.
	 */
	private async send({ method, path, body, key }: pendingOperation): Promise<unknown> {
		const response: successResponse<unknown> | null = await firstValueFrom(
			this.http
				.request<successResponse<unknown> | null>(method, `${environment.urlApiPersonalFinances}${path}`, {
					body,
					headers: { [OPERATION_HEADER]: key },
					context: new HttpContext().set(STRAIGHT, true)
				})
				.pipe(timeout(SEND_TIMEOUT))
		)

		return response?.data
	}

	/**
	 * Takes out of the queue a change that arrived. It goes to the copy, and what
	 * was waiting for its identifier gets the real one.
	 *
	 * @private
	 * @param {pendingOperation} operation - The change.
	 * @param {unknown} answer - What the server answered.
	 * @returns {void}
	 */
	private settle(operation: pendingOperation, answer: unknown): void {
		const { temporaryId } = operation
		const id: number = this.idOf(answer)
		this.data.pending = this.data.pending.filter((item: pendingOperation) => item.key !== operation.key)
		this.applyToCopy(operation, id)

		if (temporaryId === undefined || id === 0) return

		this.data.aliases[temporaryId] = id
		for (const list of [this.data.pending, this.data.refused]) {
			for (const waiting of list) Object.assign(waiting, this.translate(waiting.path, waiting.body, { [temporaryId]: id }))
		}
	}

	/**
	 * Decides what to do with a change that failed.
	 *
	 * @private
	 * @param {pendingOperation} operation - The change.
	 * @param {unknown} error - What it failed with.
	 * @returns {boolean} Whether to go on with the next one.
	 */
	private setAside(operation: pendingOperation, error: unknown): boolean {
		if (isUnreachable(error)) {
			this.connection.lost()
			return false
		}
		// The session ended: nothing is wrong with the change, it waits for the user to come in again
		if (!(error instanceof HttpErrorResponse) || error.url?.includes('/auth/') === true || error.status === clientErrorStatusCodes.UNAUTHORIZED) {
			return false
		}
		// Somebody deleted it before: it is what was wanted
		if (operation.method === 'DELETE' && error.status === clientErrorStatusCodes.NOT_FOUND) {
			this.settle(operation, null)
			return true
		}

		const message: string = (error.error as { message?: string } | null)?.message ?? ''
		const isUncertain: boolean = /has no answer yet/i.test(message)
		const isServerFailure: boolean = error.status >= serverErrorStatusCodes.INTERNAL_SERVER_ERROR || isUncertain
		operation.attempts++
		if (isServerFailure && operation.attempts < MAX_ATTEMPTS) {
			// It keeps its place; the connection asks again later
			this.connection.lost()
			return false
		}

		this.refuse(operation, message, isUncertain)

		return true
	}

	/**
	 * Leaves aside a change that was not accepted, and the ones that needed it.
	 *
	 * @private
	 * @param {pendingOperation} operation - The change.
	 * @param {string} refusal - Why.
	 * @param {boolean} isUncertain - Whether it may have been registered.
	 * @returns {void}
	 */
	private refuse(operation: pendingOperation, refusal: string, isUncertain: boolean): void {
		const { temporaryId } = operation
		const needsIt = ({ path, body }: pendingOperation): boolean =>
			temporaryId !== undefined &&
			(path.split('/').includes(String(temporaryId)) ||
				Object.entries(body ?? {}).some(([field, value]) => ID_FIELD.test(field) && value === temporaryId))

		const dependents: pendingOperation[] = this.data.pending.filter((item: pendingOperation) => item.key !== operation.key && needsIt(item))
		this.data.pending = this.data.pending.filter((item: pendingOperation) => item.key !== operation.key && !dependents.includes(item))
		this.data.refused.push({ ...operation, refusal, isUncertain }, ...dependents.map((item) => ({ ...item, refusal: DEPENDS })))
	}

	/**
	 * Says how it went.
	 *
	 * @private
	 * @param {number} sent - Changes that arrived.
	 * @param {number} refused - Changes that were not accepted.
	 * @returns {void}
	 */
	private tell(sent: number, refused: number): void {
		if (refused > 0) {
			this.toastMessage.add(
				'warn',
				$localize`Hay cambios que revisar`,
				$localize`El servidor no aceptó algunos. Los encuentras en el icono de la nube.`
			)
		} else if (sent > 0 && !this.hasPending) {
			this.toastMessage.add(
				'success',
				$localize`Todo sincronizado`,
				sent === 1 ? $localize`Se envió 1 cambio a tu servidor.` : $localize`Se enviaron ${sent} cambios a tu servidor.`
			)
		}
	}

	//&======================= COPY ======================&\\
	/** The copy with the pending changes on top; null when there is no copy. */
	private get current(): financesSnapshot | null {
		if (this.data.snapshot === null) return null

		return (this.view ??= this.data.pending.reduce(
			(snapshot: financesSnapshot, operation: pendingOperation) => this.tryChange(snapshot, operation, operation.temporaryId ?? 0),
			this.data.snapshot
		))
	}

	/**
	 * Makes a change in the copy itself.
	 *
	 * @private
	 * @param {Pick<pendingOperation, 'method' | 'path' | 'body' | 'madeAt'>} operation - The change.
	 * @param {number} id - Identifier of what it created.
	 * @returns {void}
	 */
	private applyToCopy(operation: Pick<pendingOperation, 'method' | 'path' | 'body' | 'madeAt'>, id: number): void {
		if (this.data.snapshot === null) return

		this.data.snapshot = this.tryChange(this.data.snapshot, operation, id)
		this.view = null
		void this.save()
	}

	/**
	 * Makes a change, or leaves everything as it was when it no longer fits: what
	 * it changed may be gone from the server.
	 *
	 * @private
	 * @param {financesSnapshot} snapshot - Where to make it.
	 * @param {Pick<pendingOperation, 'method' | 'path' | 'body' | 'madeAt'>} operation - The change.
	 * @param {number} id - Identifier of what it creates.
	 * @returns {financesSnapshot}
	 */
	private tryChange(
		snapshot: financesSnapshot,
		operation: Pick<pendingOperation, 'method' | 'path' | 'body' | 'madeAt'>,
		id: number
	): financesSnapshot {
		try {
			return applyChange(snapshot, operation, this.idUser, id).snapshot
		} catch {
			return snapshot
		}
	}

	/**
	 * Asks the server for everything the copy holds.
	 *
	 * @private
	 * @param {number} idUser - Whose finances.
	 * @returns {Promise<financesSnapshot>}
	 */
	private async download(idUser: number): Promise<financesSnapshot> {
		const today: Date = new Date()
		const from: Date = new Date(today.getFullYear(), today.getMonth() - HISTORY_MONTHS, 1)
		// Wide enough for every budget; what was spent is worked out here
		const budgetRange: Record<string, string> = {
			from: from.toISOString(),
			to: new Date(today.getFullYear() + 2, 0, 1).toISOString()
		}

		const [accounts, transactions, transfers, categories, categoryTypes, accountTypes, transactionTypes, banks, overview, goals, jobs, ...repeated] =
			await Promise.all([
				this.get<financesSnapshot['accounts']>(`user/${idUser}/accounts`),
				this.getAll<transactionListItem>('transaction', from, (item) => item.transactionDate),
				this.getAll<transferListItem>('transfer', from, (item) => item.transferDate),
				this.get<financesSnapshot['categories']>('category'),
				this.get<financesSnapshot['categoryTypes']>('categoryType'),
				this.get<financesSnapshot['accountTypes']>('accountType'),
				this.get<financesSnapshot['transactionTypes']>('transactionType'),
				this.get<financesSnapshot['banks']>('bank'),
				this.get<{ budgets: financesSnapshot['budgets'] }>('budget', budgetRange),
				this.get<financesSnapshot['goals']>('goal'),
				this.get<financesSnapshot['jobs']>('scheduledJob'),
				...REPEATED_PATHS.map((path: string) => this.get<unknown>(path))
			])

		return {
			accounts,
			transactions,
			transfers,
			categories,
			categoryTypes,
			accountTypes,
			transactionTypes,
			banks,
			budgets: overview.budgets,
			goals,
			jobs,
			answers: Object.fromEntries(REPEATED_PATHS.map((path: string, index: number) => [path, repeated[index]]))
		}
	}

	/**
	 * @private
	 * @param {string} path - Path in the API, without its address.
	 * @param {Record<string, string | number>} filters - What to ask for.
	 * @returns {Promise<T>}
	 */
	private async get<T>(path: string, filters: Record<string, string | number> = {}): Promise<T> {
		const response: successResponse<T> = await firstValueFrom(
			this.http
				.get<successResponse<T>>(`${environment.urlApiPersonalFinances}${path}`, {
					params: new HttpParams({ fromObject: filters }),
					context: new HttpContext().set(STRAIGHT, true)
				})
				.pipe(timeout(SEND_TIMEOUT))
		)

		return response.data
	}

	/**
	 * Every entry of a list since a day. The API gives them in pages, newest
	 * first, so each one starts where the last ended.
	 *
	 * @private
	 * @param {string} path - Path in the API, without its address.
	 * @param {Date} from - The oldest.
	 * @param {(item: T) => string} dateOf - Where each entry has its date.
	 * @returns {Promise<T[]>}
	 */
	private async getAll<T extends { id: number }>(path: string, from: Date, dateOf: (item: T) => string): Promise<T[]> {
		const items: Map<number, T> = new Map<number, T>()
		let to: string | undefined

		for (;;) {
			const page: T[] = await this.get<T[]>(path, {
				from: from.toISOString(),
				limit: MAX_PAGE_SIZE,
				order: 'desc',
				...(to === undefined ? {} : { to })
			})
			const known: number = items.size
			for (const item of page) items.set(item.id, item)

			// Those of the last moment come again in the next page; if nothing is new there is nothing else
			if (page.length < MAX_PAGE_SIZE || items.size === known) return [...items.values()]
			to = dateOf(page[page.length - 1])
		}
	}

	//&===================== PRIVATE =====================&\\
	private get key(): string {
		return `user-${this.idUser}`
	}

	private async save(): Promise<void> {
		const key: string = this.key
		await this.store.write(key, this.data)
		this.tabs?.postMessage(key)
	}

	private async keepAndTell(): Promise<void> {
		this.view = null
		await this.save()
		this.publish()
	}

	private publish(isSyncing: boolean = false): void {
		const { pending, refused, takenAt } = this.data
		this.status$.next({ isOnline: this.connection.isOnline, isSyncing, pending: [...pending], refused: [...refused], takenAt })
	}

	/** What was sent, as it travels: with the dates as text. */
	private plain(body: unknown): Record<string, unknown> | null {
		return body === null || body === undefined ? null : (JSON.parse(JSON.stringify(body)) as Record<string, unknown>)
	}

	/** Identifier of what the server created; zero when the answer has none. */
	private idOf(answer: unknown): number {
		return (answer as { id?: number } | null | undefined)?.id ?? 0
	}

	/**
	 * Changes some identifiers for others in a change.
	 *
	 * @private
	 * @param {string} path - Its path.
	 * @param {Record<string, unknown> | null} body - Its body.
	 * @param {Record<number, number>} ids - The new identifier of each old one.
	 * @returns {Pick<pendingOperation, 'path' | 'body'>}
	 */
	private translate(path: string, body: Record<string, unknown> | null, ids: Record<number, number>): Pick<pendingOperation, 'path' | 'body'> {
		return {
			path: path
				.split('/')
				.map((part: string) => String(ids[Number(part)] ?? part))
				.join('/'),
			body:
				body === null
					? null
					: Object.fromEntries(
							Object.entries(body).map(([field, value]: [string, unknown]) => [field, ID_FIELD.test(field) ? (ids[Number(value)] ?? value) : value])
						)
		}
	}
}
