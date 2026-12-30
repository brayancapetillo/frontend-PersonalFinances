// - Angular Imports
import { inject, Injectable } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { catchError, map, Observable, of } from 'rxjs'

// - Environment Imports
import { environment } from '../../../../../environments/environment'

// - Interface's Imports
import { createGoal, goalItem, saveGoalMovement, updateGoal } from '@shared/interfaces/dtos/goal/goal'
import { successResponse } from '@shared/interfaces/api/successResponse'

// - Service's Imports
import { ErrorHandlerService } from '../http/error/error-handler.service'

/**
 * The savings goals of the signed in user.
 *
 * The user is taken from the access token on the server, so no identifier
 * travels in the request.
 */
@Injectable({
	providedIn: 'root'
})
export class GoalService {
	//+===================== SERVICES =====================+\\
	private readonly errorHandleService: ErrorHandlerService = inject(ErrorHandlerService)
	private readonly http: HttpClient = inject(HttpClient)

	private readonly generalUrlGoal: string = `${environment.urlApiPersonalFinances}goal`

	/**
	 * Every goal of the user, nearest deadline first.
	 *
	 * @public
	 * @returns {Observable<goalItem[]>} An empty list when the request fails.
	 */
	public getGoals(): Observable<goalItem[]> {
		return this.http.get<successResponse<goalItem[]>>(this.generalUrlGoal).pipe(
			map((response: successResponse<goalItem[]>) => {
				if (!response.success) {
					throw new Error('Error to get the goals')
				}
				return response.data
			}),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'getGoals')
				return of([] as goalItem[])
			})
		)
	}

	/**
	 * Creates a goal.
	 *
	 * @public
	 * @param {createGoal} goal - Name, target and deadline.
	 * @returns {Observable<boolean>} True when the API accepted it.
	 */
	public createGoal(goal: createGoal): Observable<boolean> {
		return this.http.post<successResponse<unknown>>(this.generalUrlGoal, goal).pipe(
			map((response: successResponse<unknown>) => response.success),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'createGoal')
				return of(false)
			})
		)
	}

	/**
	 * Updates a goal.
	 *
	 * @public
	 * @param {number} id - Goal to update.
	 * @param {updateGoal} goal - Fields to change.
	 * @returns {Observable<boolean>} True when the API accepted it.
	 */
	public updateGoal(id: number, goal: updateGoal): Observable<boolean> {
		return this.http.put<successResponse<unknown>>(`${this.generalUrlGoal}/${id}`, goal).pipe(
			map((response: successResponse<unknown>) => response.success),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'updateGoal')
				return of(false)
			})
		)
	}

	/**
	 * Puts money into a goal or takes it out, or corrects one of its movements.
	 *
	 * The amount is the movement, not the new balance: the server adds it, so
	 * two contributions sent from different tabs both land.
	 *
	 * @public
	 * @param {number} id - The goal.
	 * @param {saveGoalMovement} movement - The movement; negative takes money out.
	 * @param {number | null} idMovement - Movement to correct; null for a new one.
	 * @returns {Observable<boolean>} True when the API accepted it.
	 */
	public saveMovement(id: number, movement: saveGoalMovement, idMovement: number | null = null): Observable<boolean> {
		const url: string = `${this.generalUrlGoal}/${id}/contribution`
		const request: Observable<successResponse<unknown>> =
			idMovement === null
				? this.http.post<successResponse<unknown>>(url, movement)
				: this.http.put<successResponse<unknown>>(`${url}/${idMovement}`, movement)

		return request.pipe(
			map((response: successResponse<unknown>) => response.success),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'contributeGoal')
				return of(false)
			})
		)
	}

	/**
	 * Deletes a movement of a goal, and what it did to it.
	 *
	 * @public
	 * @param {number} id - The goal.
	 * @param {number} idMovement - Movement to delete.
	 * @returns {Observable<boolean>} True when the API accepted it.
	 */
	public deleteMovement(id: number, idMovement: number): Observable<boolean> {
		return this.http.delete(`${this.generalUrlGoal}/${id}/contribution/${idMovement}`, { observe: 'response' }).pipe(
			map(() => true),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'contributeGoal')
				return of(false)
			})
		)
	}

	/**
	 * Deletes a goal.
	 *
	 * Any 2xx counts as done: the API answers 204, which carries no body to
	 * read a success flag from.
	 *
	 * @public
	 * @param {number} id - Goal to delete.
	 * @returns {Observable<boolean>} True when the API accepted it.
	 */
	public deleteGoal(id: number): Observable<boolean> {
		return this.http.delete(`${this.generalUrlGoal}/${id}`, { observe: 'response' }).pipe(
			map(() => true),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'deleteGoal')
				return of(false)
			})
		)
	}
}
