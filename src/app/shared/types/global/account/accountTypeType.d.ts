import { tBank } from '../bank/bank'

// Types for Bank Images
export type imageBank = 'bbva.png' | 'nu.png' | 'rappi.png' | 'cash.png' | 'vouchers.svg'

// Types for Card Issuer Images
export type imagecardIssuer = 'visa.png' | 'mastercard.png' | 'cashLogo.png' | 'vouchersLogo.svg'

// Card Issuer Enum
export enum cardIssuer {
	visa = 1,
	mastercard = 2,
	cash = 3,
	voucher = 4
}

// Interface for Account Details
export interface AccountDetails {
	id: number
	name: tBank
	image: imageBank
	cardIssuer: cardIssuer
	imageCardIssuer: imagecardIssuer
	directionLeft: boolean
}
