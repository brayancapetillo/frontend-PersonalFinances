import { tBank } from '../bank/bank'

// Types for Bank Images
export type imageBank = 'bbva.png' | 'nu.png' | 'rappi.png' | 'cash.png'

// Types for Card Issuer Images
export type imagecardIssuer = 'visa.png' | 'mastercard.png' | 'cashLogo.png'

// Card Issuer Enum
export enum cardIssuer {
	visa = 1,
	mastercard = 2,
	cash = 3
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
