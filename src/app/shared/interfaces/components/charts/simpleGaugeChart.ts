import { IconDefinition } from '@fortawesome/angular-fontawesome'
import { statusColor } from '@shared/interfaces/appearance/themeColors'

export interface dataSimpleGauge {
	icon: IconDefinition
	maxvalue: number
	value: number
	color: statusColor
}
