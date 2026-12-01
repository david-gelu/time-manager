import { signInAtProtectedRoute, signOutTestUser, stubAuthenticatedApi } from '../support/auth'

describe('Profile page and account components', () => {
  beforeEach(() => {
    stubAuthenticatedApi()
    signInAtProtectedRoute('/profile')
  })

  afterEach(() => {
    signOutTestUser()
  })

  it('displays account details, verification state, and session status', () => {
    cy.contains('h2', 'Profile').should('be.visible')
    cy.contains('Account Information').should('be.visible')
    cy.contains('Security').should('be.visible')
    cy.get('input[placeholder="Display name"]').should('have.value', 'Cypress User')
    cy.contains('cypress@example.com').should('be.visible')
    cy.contains('Verified').should('be.visible')
    cy.contains('Account status').parent().should('contain', 'Active')
    cy.contains('Logged in now').should('be.visible')
    cy.contains('button', 'Email verified').should('be.disabled')
  })

  it('validates and updates the password through Firebase Auth', () => {
    const newPassword = 'strong-cypress-password'
    cy.intercept('POST', '**/accounts:update*', {
      statusCode: 200,
      body: {
        localId: 'cypress-user',
        email: 'cypress@example.com',
        displayName: 'Cypress User',
        emailVerified: true,
        idToken: 'updated-cypress-token',
        refreshToken: 'updated-cypress-refresh-token',
        expiresIn: '3600',
      },
    }).as('updatePassword')

    cy.contains('button', 'Change password').should('be.disabled')
    cy.get('input[placeholder="Minimum 6 characters"]').type('short')
    cy.contains('button', 'Change password').should('be.disabled')
    cy.get('input[placeholder="Minimum 6 characters"]').clear().type(newPassword)
    cy.contains('button', 'Change password').click()

    cy.wait('@updatePassword').its('request.body').should((body) => {
      expect(body.idToken).to.be.a('string')
      expect(body.password).to.equal(newPassword)
    })
    cy.contains('Password successfully updated').should('be.visible')
    cy.get('input[placeholder="Minimum 6 characters"]').should('have.value', '')
  })

  it('updates the account email and reports success', () => {
    cy.intercept('POST', '**/accounts:update*', {
      statusCode: 200,
      body: {
        localId: 'cypress-user',
        email: 'updated@example.com',
        displayName: 'Cypress User',
        emailVerified: false,
        idToken: 'updated-cypress-token',
        refreshToken: 'updated-cypress-refresh-token',
        expiresIn: '3600',
      },
    }).as('updateEmail')

    cy.contains('button', 'Update email').should('be.disabled')
    cy.get('input[placeholder="email@example.com"]').type('updated@example.com')
    cy.contains('button', 'Update email').click()
    cy.wait('@updateEmail').its('request.body').should((body) => {
      expect(body.email).to.equal('updated@example.com')
    })
    cy.contains('Email successfully updated').should('be.visible')
    cy.get('input[placeholder="email@example.com"]').should('have.value', '')
  })
})
