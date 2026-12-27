// - Interface's Imports
import { jobFrequency } from '@shared/interfaces/dtos/scheduledJob/scheduledJob'

/** The frequencies of a job, in the order the form offers them. */
export const JOB_FREQUENCIES: ReadonlyArray<{ value: jobFrequency; label: string }> = [
	{ value: 'semimonthly', label: $localize`Quincenal (15 y último día del mes)` },
	{ value: 'monthly', label: $localize`Cada mes` },
	{ value: 'biweekly', label: $localize`Cada 14 días` },
	{ value: 'weekly', label: $localize`Cada semana` }
]

/** What the form starts with when the user schedules their payroll. Every value can be changed before saving. */
export const PAYROLL_TEMPLATE = {
	name: $localize`Nómina`,
	amount: 11980,
	frequency: 'semimonthly',
	advanceWeekend: true,
	/** Name of its category in the catalogue, which is seeded in English. */
	categoryName: 'Salary'
} as const

/** The transaction types are seeded in English, so the screen names them here. */
export const TRANSACTION_TYPE_LABELS: Record<string, string> = {
	required: $localize`Necesario`,
	optional: $localize`Opcional`,
	'not required': $localize`No necesario`
}
