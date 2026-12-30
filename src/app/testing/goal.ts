// - Interface's Imports
import { goalItem, goalMovement } from '@shared/interfaces/dtos/goal/goal'

/**
 * A goal of the user 1, with whatever the test needs to be different.
 *
 * @param {Partial<goalItem>} changes - What to change.
 * @returns {goalItem}
 */
export const createGoal = (changes: Partial<goalItem> = {}): goalItem => ({
	id: 7,
	idUser: 1,
	name: 'Viaje',
	targetAmount: 1000,
	currentAmount: 0,
	targetDate: '2099-05-31T06:00:00.000Z',
	createdAt: '2026-12-01T06:00:00.000Z',
	idAccount: null,
	accountName: null,
	movements: [],
	...changes
})

/**
 * A movement of that goal, with whatever the test needs to be different.
 *
 * @param {Partial<goalMovement>} changes - What to change.
 * @returns {goalMovement}
 */
export const createGoalMovement = (changes: Partial<goalMovement> = {}): goalMovement => ({
	id: 1,
	idGoal: 7,
	amount: 100,
	note: '',
	kind: 'manual',
	movementDate: '2026-12-05T18:30:00.000Z',
	createdAt: '2026-12-05T18:30:00.000Z',
	...changes
})
