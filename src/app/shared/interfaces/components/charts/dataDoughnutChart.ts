/** A piece of a doughnut. */
export interface doughnutSlice {
	/** What the chart answers with when it is clicked. */
	key: string
	name: string
	value: number
	/** `#rrggbb`: the chart is drawn in a canvas, which cannot read variables. */
	color: string
	/** From 0 to 1, for the tones of a same colour. */
	opacity: number
	isClickable: boolean
}
