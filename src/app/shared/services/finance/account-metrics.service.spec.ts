// - Angular Imports
import { TestBed } from '@angular/core/testing'

// - Constant's Imports
import { MS_PER_DAY } from '@shared/constants/global/date/date'

// - Interface's Imports
import { creditCardStatus } from '@shared/interfaces/dtos/dashboard/dashboardSummary'

// - Service's Imports
import { AccountMetricsService } from './account-metrics.service'

// - Util's Imports
import { createAccount, createCard } from '@testing/account'

const inDays = (days: number): Date => new Date(Date.now() + days * MS_PER_DAY)

describe('AccountMetricsService', () => {
	let service: AccountMetricsService

	beforeEach(() => (service = TestBed.inject(AccountMetricsService)))

	it('should not count the credit of a card as money of the user', () => {
		const accounts = [createAccount({ balance: 1000 }), createAccount({ balance: 250.5 }), createCard({ balance: 5000 })]

		expect(service.liquidBalance(accounts)).toBe(1250.5)
		expect(service.creditDebt(accounts)).toBe(800)
		expect(service.creditAvailable(accounts)).toBe(1200)
	})

	it('should add the amounts that arrive as text', () => {
		const balance = '100.5' as unknown as number

		expect(service.liquidBalance([createAccount({ balance }), createAccount({ balance })])).toBe(201)
	})

	it('should not offer a negative credit on a card over its limit', () => {
		expect(service.creditAvailable([createCard({ creditUsed: 2500 })])).toBe(0)
		expect(service.creditCards([createCard({ creditUsed: 2500 })])[0].usagePercent).toBe(100)
	})

	it('should put first the payment that is most pressing', () => {
		const cards: creditCardStatus[] = service.creditCards([
			createCard({ name: 'Sin fecha' }),
			createCard({ name: 'Lejos', paymentDueDate: inDays(20) }),
			createCard({ name: 'Vencida', paymentDueDate: inDays(-1) }),
			createCard({ name: 'Pronto', paymentDueDate: inDays(5) })
		])

		expect(cards.map((card: creditCardStatus) => [card.name, card.urgency])).toEqual([
			['Vencida', 'overdue'],
			['Pronto', 'soon'],
			['Lejos', 'ok'],
			['Sin fecha', 'unknown']
		])
	})
})
