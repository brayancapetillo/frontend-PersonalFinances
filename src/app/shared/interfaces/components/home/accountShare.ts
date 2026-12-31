/** How much of what there is today is in one account. */
export interface accountShare {
	id: number
	name: string
	amount: number
	/** Of the total, from 0 to 100 */
	percent: number
}
