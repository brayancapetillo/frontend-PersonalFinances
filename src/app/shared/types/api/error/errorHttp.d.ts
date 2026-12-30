import { HttpErrorResponse } from '@angular/common/http'

export interface error {
	status: number
	name: string
}

export interface errorCustom {
	error: error
	message: string
}

export interface customHttpErrorResponse extends Pick<HttpErrorResponse, 'error' | 'status'> {
	customTitle: string
	customMessage: string
	error: errorCustom
}

export interface errorHttpDetail {
	title: string
	errors: customHttpErrorResponse[]
}

type errorHttp = Record<
	| 'signUp'
	| 'signIn'
	| 'signInTwoFactor'
	| 'twoFactor'
	| 'sendAccountLink'
	| 'verifyEmail'
	| 'resetPassword'
	| 'getBank'
	| 'getAccountsType'
	| 'registerAccount'
	| 'getCategories'
	| 'getCategoriesType'
	| 'getAccountsUser'
	| 'getTransactions'
	| 'getSummary'
	| 'updateAccount'
	| 'deleteAccount'
	| 'getBudgets'
	| 'createBudget'
	| 'updateBudget'
	| 'deleteBudget'
	| 'getGoals'
	| 'createGoal'
	| 'updateGoal'
	| 'contributeGoal'
	| 'deleteGoal'
	| 'getProfile'
	| 'updateProfile'
	| 'changePassword'
	| 'updatePhoto'
	| 'getSexes'
	| 'getScheduledJobs'
	| 'saveScheduledJob'
	| 'deleteScheduledJob'
	| 'saveTransaction'
	| 'deleteTransaction'
	| 'getTransfers'
	| 'createTransfer'
	| 'deleteTransfer'
	| 'saveCategory'
	| 'deleteCategory'
	| 'getProjection'
	| 'getInstallmentPlans'
	| 'createInstallmentPlan'
	| 'deleteInstallmentPlan'
	| 'importTransactions'
	| 'renameConcept'
	| 'receipt'
	| 'notices',
	errorHttpDetail
>

type errorSelector = keyof errorHttp
