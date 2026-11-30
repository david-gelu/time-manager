import { signInAtProtectedRoute, stubAuthenticatedApi } from '../support/auth'

const protectedRoutes = ['/dashboard', '/daily-tasks', '/kanban', '/work-days', '/profile']

describe('Protected application routes', () => {
  protectedRoutes.forEach((path) => {
    it(`redirects guests from ${path} to sign in`, () => {
      cy.visit(path)
      cy.location('pathname').should('eq', '/auth/login')
      cy.contains('Login').should('be.visible')
      cy.get('input[type="email"]').should('be.visible')
      cy.get('input[type="password"]').should('be.visible')
    })
  })

  describe('authenticated users', () => {
    beforeEach(() => {
      stubAuthenticatedApi()
    })

    afterEach(() => {
      cy.get('button').contains('Cypress User').click()
      cy.get('[role="menu"]').contains('button', 'Logout').click()
      cy.contains('Logout successful').should('be.visible')
    })

    protectedRoutes.forEach((path) => {
      it(`renders ${path} after sign-in`, () => {
        signInAtProtectedRoute(path)
        cy.get('main').should('be.visible')
      })
    })
  })
})
