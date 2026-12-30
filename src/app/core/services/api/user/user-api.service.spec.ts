// - Angular Imports
import { HttpTestingController } from '@angular/common/http/testing'
import { TestBed } from '@angular/core/testing'
import { firstValueFrom, Observable } from 'rxjs'

// - Model's Imports
import { Account } from '@shared/models/account/account'

// - Service's Imports
import { UserAPIService } from './user-api.service'

// - Util's Imports
import { createAccount, createCard } from '@testing/account'
import { provideTesting } from '@testing/provideTesting'

describe('UserAPIService', () => {
	let service: UserAPIService

	const receive = (request: Observable<Account[]>, data: Account[]): Promise<Account[]> => {
		const accounts: Promise<Account[]> = firstValueFrom(request)
		TestBed.inject(HttpTestingController)
			.expectOne(({ url }) => url.endsWith('/user/1/accounts'))
			.flush({ success: true, data })

		return accounts
	}

	beforeEach(() => {
		TestBed.configureTestingModule({ providers: provideTesting() })
		service = TestBed.inject(UserAPIService)
	})

	it('should leave out the archived accounts, unless all of them are asked for', async () => {
		const accounts: Account[] = [createAccount(), createCard({ isArchived: true })]

		expect((await receive(service.getAccountsUser(1), accounts)).map(({ id }) => id)).toEqual([1])
		expect((await receive(service.getEveryAccount(1), accounts)).map(({ id }) => id)).toEqual([1, 2])
	})

	it('should give the next dates of a card, on the day they were written', async () => {
		const [card] = await receive(service.getAccountsUser(1), [
			createCard({ cutOffDate: '2020-01-10T00:00:00.000Z' as unknown as Date, paymentDueDate: '2020-01-28T00:00:00.000Z' as unknown as Date })
		])

		expect([card.cutOffDate?.getDate(), card.paymentDueDate?.getDate()]).toEqual([10, 28])
		expect(card.paymentDueDate?.getTime()).toBeGreaterThan(Date.now() - 86400000)
	})
})
