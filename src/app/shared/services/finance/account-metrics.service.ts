// - Angular Imports
import { Injectable } from '@angular/core'

// - Model's Imports
import { Account } from '@shared/models/account/account'

// - Interface's Imports
import { dataAccountCard } from '@shared/interfaces/dtos/account/dataAccountCard'
import { creditCardStatus, creditUrgency } from '@shared/interfaces/dtos/dashboard/dashboardSummary'

// - Constant's Imports
import { MS_PER_DAY } from '@shared/constants/global/date/date'
import { EAccountType } from '@shared/constants/enums/accountType/enumAccountType'
import { AccountTypeDetails } from '@shared/constants/global/account/accountDetails'

// - Util's Imports
import { formatMoney, roundMoney } from '@shared/utils/format/money'

// - Type's Imports
import { AccountDetails } from '@shared/types/global/account/accountTypeType'

/** Payment is treated as urgent from this many days out. */
const DUE_SOON_DAYS: number = 5

/**
 * Turns a list of accounts into the figures the dashboard shows: liquid
 * balance, credit card debt, available credit and the state of each card's
 * billing cycle.
 *
 * Everything here is derived from data the accounts endpoint already returns,
 * so none of it depends on an endpoint that does not exist yet. Keeping the
 * maths in a service rather than in the component lets the cards and analytics
 * screens reuse it.
 */
@Injectable({
	providedIn: 'root'
})
export class AccountMetricsService {
	//&===================== METRICS ======================&\\
	/**
	 * Whether an account is a credit card.
	 *
	 * @public
	 * @param {Account} account - Account to inspect.
	 * @returns {boolean}
	 */
	public isCredit(account: Account): boolean {
		return account.idAccountType === EAccountType.Credit
	}

	/**
	 * Money actually available: the balance of every account that is not a
	 * credit card. Credit limits are borrowing capacity, not funds, so they are
	 * deliberately left out.
	 *
	 * @public
	 * @param {Account[]} accounts - Accounts of the signed in user.
	 * @returns {number}
	 */
	public liquidBalance(accounts: Account[]): number {
		return accounts
			.filter((account: Account) => !this.isCredit(account))
			.reduce((total: number, account: Account) => total + this.toNumber(account.balance), 0)
	}

	/**
	 * Total owed across every credit card.
	 *
	 * @public
	 * @param {Account[]} accounts - Accounts of the signed in user.
	 * @returns {number}
	 */
	public creditDebt(accounts: Account[]): number {
		return accounts
			.filter((account: Account) => this.isCredit(account))
			.reduce((total: number, account: Account) => total + this.toNumber(account.creditUsed), 0)
	}

	/**
	 * Credit still available across every card.
	 *
	 * @public
	 * @param {Account[]} accounts - Accounts of the signed in user.
	 * @returns {number}
	 */
	public creditAvailable(accounts: Account[]): number {
		return accounts
			.filter((account: Account) => this.isCredit(account))
			.reduce((total: number, account: Account) => total + Math.max(this.toNumber(account.creditLimit) - this.toNumber(account.creditUsed), 0), 0)
	}

	/**
	 * Billing cycle state for every credit card, ordered by how soon the
	 * payment is due.
	 *
	 * @public
	 * @param {Account[]} accounts - Accounts of the signed in user.
	 * @returns {creditCardStatus[]}
	 */
	public creditCards(accounts: Account[]): creditCardStatus[] {
		return accounts
			.filter((account: Account) => this.isCredit(account))
			.map((account: Account) => this.toCreditCardStatus(account))
			.sort((first: creditCardStatus, second: creditCardStatus) => this.byDueDate(first, second))
	}

	/**
	 * Decorates accounts with the bank artwork the credit card component needs.
	 *
	 * @public
	 * @param {Account[]} accounts - Accounts of the signed in user.
	 * @returns {dataAccountCard[]}
	 */
	public toAccountCards(accounts: Account[]): dataAccountCard[] {
		return accounts.map((account: Account) => ({
			...account,
			AccountDetails: this.detailsFor(account)
		}))
	}

	/**
	 * Colour for the bar of a credit line: green under half the limit, amber up
	 * to 80 percent, red above it. A literal class name, so Tailwind finds it.
	 *
	 * @public
	 * @param {number} usagePercent - Share of the line already used.
	 * @returns {string}
	 */
	public usageClass(usagePercent: number): string {
		if (usagePercent >= 80) return 'bg-danger'
		if (usagePercent >= 50) return 'bg-warning'

		return 'bg-success'
	}

	/**
	 * How an account is left after money enters or leaves it, in words.
	 *
	 * @public
	 * @param {Account} account - Account that changes.
	 * @param {number} delta - Money that enters (positive) or leaves (negative).
	 * @returns {string}
	 */
	public outcomeOf(account: Account, delta: number): string {
		if (!this.isCredit(account)) return $localize`${account.name} quedará en ${formatMoney(roundMoney(this.toNumber(account.balance) + delta))}`

		const debt: number = roundMoney(this.toNumber(account.creditUsed) - delta)
		if (debt < 0) return $localize`${account.name} quedará con ${formatMoney(-debt)} a favor`

		return debt === 0 ? $localize`${account.name} quedará sin deuda` : $localize`${account.name} quedará debiendo ${formatMoney(debt)}`
	}

	/**
	 * Readable name of the bank behind an account, whether or not the API
	 * included the relation.
	 *
	 * @public
	 * @param {Account} account - Account to inspect.
	 * @returns {string}
	 */
	public bankNameOf(account: Account): string {
		return account.bank?.name ?? this.detailsFor(account).name
	}

	//&===================== PRIVATE ======================&\\
	/**
	 * Builds the billing cycle state of a single credit card.
	 *
	 * @private
	 * @param {Account} account - Credit account.
	 * @returns {creditCardStatus}
	 */
	private toCreditCardStatus(account: Account): creditCardStatus {
		const used: number = this.toNumber(account.creditUsed)
		const limit: number = this.toNumber(account.creditLimit)
		const paymentDueDate: Date | undefined = this.toDate(account.paymentDueDate)
		const daysToDue: number | undefined = paymentDueDate !== undefined ? this.daysFromToday(paymentDueDate) : undefined

		return {
			account: account,
			name: account.name,
			bankName: this.bankNameOf(account),
			details: this.detailsFor(account),
			used: used,
			limit: limit,
			available: Math.max(limit - used, 0),
			usagePercent: limit > 0 ? Math.min(Math.max(Math.round((used / limit) * 100), 0), 100) : 0,
			cutOffDate: this.toDate(account.cutOffDate),
			paymentDueDate: paymentDueDate,
			daysToDue: daysToDue,
			urgency: this.urgencyOf(daysToDue)
		}
	}

	/**
	 * Classifies how pressing a payment is.
	 *
	 * @private
	 * @param {number} daysToDue - Days left until the due date, if known.
	 * @returns {creditUrgency}
	 */
	private urgencyOf(daysToDue?: number): creditUrgency {
		if (daysToDue === undefined) return 'unknown'
		if (daysToDue < 0) return 'overdue'
		if (daysToDue <= DUE_SOON_DAYS) return 'soon'

		return 'ok'
	}

	/**
	 * Orders cards so the most pressing payment comes first; cards without a
	 * due date go last.
	 *
	 * @private
	 * @param {creditCardStatus} first - Left hand card.
	 * @param {creditCardStatus} second - Right hand card.
	 * @returns {number}
	 */
	private byDueDate(first: creditCardStatus, second: creditCardStatus): number {
		if (first.daysToDue === undefined) return 1
		if (second.daysToDue === undefined) return -1

		return first.daysToDue - second.daysToDue
	}

	/**
	 * Whole days between today and a date, ignoring the time of day.
	 *
	 * @private
	 * @param {Date} date - Target date.
	 * @returns {number} Negative when the date has already passed.
	 */
	private daysFromToday(date: Date): number {
		const today: Date = new Date()
		const startOfToday: number = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()
		const startOfTarget: number = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()

		return Math.round((startOfTarget - startOfToday) / MS_PER_DAY)
	}

	/**
	 * Bank artwork for an account. Matches on the bank identifier first and on
	 * the bank name second, so it still works when the API omits the relation.
	 * Falls back to the cash artwork rather than breaking the layout.
	 *
	 * @private
	 * @param {Account} account - Account to inspect.
	 * @returns {AccountDetails}
	 */
	private detailsFor(account: Account): AccountDetails {
		const byId: AccountDetails | undefined = AccountTypeDetails.find((details: AccountDetails) => details.id === account.idBank)
		if (byId !== undefined) return byId

		const byName: AccountDetails | undefined = AccountTypeDetails.find((details: AccountDetails) => details.name === account.bank?.name)
		if (byName !== undefined) return byName

		return AccountTypeDetails[AccountTypeDetails.length - 1]
	}

	/**
	 * Coerces a decimal coming from the API. SQL Server decimals can arrive as
	 * strings depending on how the response is serialised, and silently adding
	 * those produces string concatenation instead of a sum.
	 *
	 * @private
	 * @param {number | string} value - Raw value from the API.
	 * @returns {number} Zero when the value is missing or not a number.
	 */
	private toNumber(value?: number | string): number {
		if (value === undefined || value === null) return 0

		const parsed: number = typeof value === 'number' ? value : Number(value)

		return Number.isFinite(parsed) ? parsed : 0
	}

	/**
	 * Coerces a date coming from the API, which arrives as an ISO string.
	 *
	 * @private
	 * @param {Date | string} value - Raw value from the API.
	 * @returns {Date | undefined} Undefined when the value is missing or invalid.
	 */
	private toDate(value?: Date | string): Date | undefined {
		if (value === undefined || value === null) return undefined

		const parsed: Date = value instanceof Date ? value : new Date(value)

		return Number.isNaN(parsed.getTime()) ? undefined : parsed
	}
}
