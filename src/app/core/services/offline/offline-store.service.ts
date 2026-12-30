// - Angular Imports
import { Injectable } from '@angular/core'

const DATABASE: string = 'personal-finances'
const TABLE: string = 'offline'

/**
 * What the application keeps in this device. Everything goes by key in a single
 * table: it is always read and written whole.
 *
 * A browser can refuse to store anything, as some do in private windows. Then
 * it is kept in memory, and lasts as long as the page.
 */
@Injectable({
	providedIn: 'root'
})
export class OfflineStoreService {
	private readonly memory: Map<string, unknown> = new Map<string, unknown>()
	private database: Promise<IDBDatabase | null> | null = null

	/**
	 * @public
	 * @param {string} key - What to read.
	 * @returns {Promise<T | null>} Null when there is nothing.
	 */
	public async read<T>(key: string): Promise<T | null> {
		const stored: unknown = await this.request('readonly', (table: IDBObjectStore) => table.get(key))

		return ((stored ?? this.memory.get(key)) as T | undefined) ?? null
	}

	/**
	 * @public
	 * @param {string} key - What to keep.
	 * @param {unknown} value - What it holds from now on.
	 * @returns {Promise<void>}
	 */
	public async write(key: string, value: unknown): Promise<void> {
		this.memory.set(key, value)
		await this.request('readwrite', (table: IDBObjectStore) => table.put(value, key))
	}

	/**
	 * @public
	 * @param {string} key - What to forget.
	 * @returns {Promise<void>}
	 */
	public async remove(key: string): Promise<void> {
		this.memory.delete(key)
		await this.request('readwrite', (table: IDBObjectStore) => table.delete(key))
	}

	//&===================== PRIVATE =====================&\\
	/**
	 * Does something with the table.
	 *
	 * @private
	 * @param {IDBTransactionMode} mode - Whether it writes.
	 * @param {(table: IDBObjectStore) => IDBRequest} action - What to do.
	 * @returns {Promise<unknown>} Undefined when the browser could not.
	 */
	private async request(mode: IDBTransactionMode, action: (table: IDBObjectStore) => IDBRequest): Promise<unknown> {
		const database: IDBDatabase | null = await (this.database ??= this.open())
		if (database === null) return undefined

		return new Promise((resolve) => {
			try {
				const transaction: IDBTransaction = database.transaction(TABLE, mode)
				const request: IDBRequest = action(transaction.objectStore(TABLE))
				// It is not safe until the whole transaction ends
				transaction.oncomplete = (): void => resolve(request.result)
				transaction.onabort = transaction.onerror = (): void => resolve(undefined)
			} catch {
				// The browser closed the database, as phones do with a page in the background: the next time opens it again
				this.database = null
				resolve(undefined)
			}
		})
	}

	/**
	 * Opens the database, creating it the first time.
	 *
	 * @private
	 * @returns {Promise<IDBDatabase | null>} Null when the browser does not allow it.
	 */
	private open(): Promise<IDBDatabase | null> {
		return new Promise((resolve) => {
			try {
				const request: IDBOpenDBRequest = indexedDB.open(DATABASE, 1)
				request.onupgradeneeded = (): void => void request.result.createObjectStore(TABLE)
				request.onsuccess = (): void => {
					request.result.onclose = (): void => void (this.database = null)
					resolve(request.result)
				}
				request.onerror = (): void => resolve(null)
			} catch {
				resolve(null)
			}
		})
	}
}
