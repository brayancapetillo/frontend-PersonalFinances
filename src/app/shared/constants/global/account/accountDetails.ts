// - Type's Imports
import { AccountDetails } from '@shared/types/global/account/accountTypeType'

/**
 * Bank artwork used by the credit card component, keyed by the bank identifier
 * seeded in `prisma/seeds/data/bank.ts` (BBVA Bancomer is 1, Efectivo is 17).
 *
 * This list used to live inside `accountTypeType.d.ts`. A declaration file
 * produces no JavaScript, so importing the array from there type checked (the
 * project has `skipLibCheck` on) but resolved to undefined at runtime. Values
 * belong in a real module; only the types stay in the `.d.ts`.
 */
export const AccountTypeDetails: AccountDetails[] = [
	{
		id: 1,
		name: 'BBVA Bancomer',
		image: 'bbva.png',
		directionLeft: true,
		cardIssuer: 1,
		imageCardIssuer: 'visa.png'
	},
	{
		id: 2,
		name: 'Citibanamex',
		image: 'bbva.png',
		directionLeft: true,
		cardIssuer: 1,
		imageCardIssuer: 'visa.png'
	},
	{
		id: 3,
		name: 'Santander México',
		image: 'bbva.png',
		directionLeft: true,
		cardIssuer: 1,
		imageCardIssuer: 'visa.png'
	},
	{
		id: 4,
		name: 'HSBC México',
		image: 'bbva.png',
		directionLeft: true,
		cardIssuer: 1,
		imageCardIssuer: 'visa.png'
	},
	{
		id: 5,
		name: 'Banorte',
		image: 'bbva.png',
		directionLeft: true,
		cardIssuer: 1,
		imageCardIssuer: 'visa.png'
	},
	{
		id: 6,
		name: 'Scotiabank',
		image: 'bbva.png',
		directionLeft: true,
		cardIssuer: 1,
		imageCardIssuer: 'visa.png'
	},
	{
		id: 7,
		name: 'Inbursa',
		image: 'bbva.png',
		directionLeft: true,
		cardIssuer: 1,
		imageCardIssuer: 'visa.png'
	},
	{
		id: 8,
		name: 'Banco Azteca',
		image: 'bbva.png',
		directionLeft: true,
		cardIssuer: 1,
		imageCardIssuer: 'visa.png'
	},
	{
		id: 9,
		name: 'Banco del Bajío (BanBajío)',
		image: 'bbva.png',
		directionLeft: true,
		cardIssuer: 1,
		imageCardIssuer: 'visa.png'
	},
	{
		id: 10,
		name: 'Banregio',
		image: 'bbva.png',
		directionLeft: true,
		cardIssuer: 1,
		imageCardIssuer: 'visa.png'
	},
	{
		id: 11,
		name: 'Banco Multiva',
		image: 'bbva.png',
		directionLeft: true,
		cardIssuer: 1,
		imageCardIssuer: 'visa.png'
	},
	{
		id: 12,
		name: 'Afirme',
		image: 'bbva.png',
		directionLeft: true,
		cardIssuer: 1,
		imageCardIssuer: 'visa.png'
	},
	{
		id: 13,
		name: 'Intercam Banco',
		image: 'bbva.png',
		directionLeft: true,
		cardIssuer: 1,
		imageCardIssuer: 'visa.png'
	},
	{
		id: 14,
		name: 'BanCoppel',
		image: 'bbva.png',
		directionLeft: true,
		cardIssuer: 1,
		imageCardIssuer: 'visa.png'
	},
	{
		id: 15,
		name: 'Nu',
		image: 'nu.png',
		directionLeft: true,
		cardIssuer: 2,
		imageCardIssuer: 'mastercard.png'
	},
	{
		id: 16,
		name: 'RappiCard',
		image: 'rappi.png',
		directionLeft: false,
		cardIssuer: 2,
		imageCardIssuer: 'visa.png'
	},
	{
		id: 17,
		name: 'Efectivo',
		image: 'cash.png',
		directionLeft: false,
		cardIssuer: 3,
		imageCardIssuer: 'cashLogo.png'
	}
]
