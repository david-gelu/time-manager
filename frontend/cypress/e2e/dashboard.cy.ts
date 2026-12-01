import { signInAtProtectedRoute, signOutTestUser, stubAuthenticatedApi } from '../support/auth'

describe('Dashboard page', () => {
  beforeEach(() => {
    stubAuthenticatedApi()
    cy.intercept('GET', '**/api/stats/count-daily-status-new').as('dailyNewCount')
    signInAtProtectedRoute('/dashboard')
  })

  afterEach(() => {
    signOutTestUser()
  })

  it('renders all daily and subtask chart sections and statistics', () => {
    cy.contains('Dailys Status Distribution').should('be.visible')
    cy.contains('Dailys Overview').should('be.visible')
    cy.contains('Sub Tasks Status Distribution').should('be.visible')
    cy.contains('Sub Tasks Overview').should('be.visible')
    cy.contains('Dailys with status New: 0').should('be.visible')
    cy.contains('Dailys with status In Progress: 0').should('be.visible')
    cy.contains('Dailys with status Completed: 0').should('be.visible')
    cy.contains('SubTasks with status New: 0').should('be.visible')
    cy.contains('SubTasks with status In Progress: 0').should('be.visible')
    cy.contains('SubTasks with status Completed: 0').should('be.visible')
  })

  it('refreshes a status count from its statistics card', () => {
    cy.wait('@dailyNewCount')
    cy.contains('p', 'Dailys with status New: 0')
      .parent()
      .parent()
      .find('svg.lucide-refresh-ccw')
      .click({ force: true })
    cy.wait('@dailyNewCount')
  })
})
