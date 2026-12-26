/** Longest text each field takes, and largest amount. The backend applies the same ones. */
export const FIELD_LIMITS = {
	/** First and last name of a person */
	personName: 255,
	/** Name the user gives to a goal or to a scheduled movement */
	name: 100,
	street: 150,
	/** Neighborhood, city and state */
	place: 100,
	phone: 10,
	zipCode: 5,
	password: 72,
	amount: 999999.99
} as const
