import { signInAtProtectedRoute, signOutTestUser, stubAuthenticatedApi } from '../support/auth'

const startDate = new Date()
startDate.setHours(9, 0, 0, 0)
const endDate = new Date(startDate)
endDate.setHours(17, 0, 0, 0)

const session = {
  _id: 'work-session-1',
  startDate: startDate.toISOString(),
  endDate: endDate.toISOString(),
}

describe('Work Days page and work-session components', () => {
  beforeEach(() => {
    stubAuthenticatedApi()
    cy.intercept('GET', '**/api/work-sessions*', { statusCode: 200, body: [session] }).as('workSessions')
    cy.intercept('GET', '**/api/work-settings*', {
      statusCode: 200,
      body: { year: new Date().getFullYear(), workingDaysOverride: null },
    }).as('workSettings')
    signInAtProtectedRoute('/work-days')
    cy.wait('@workSessions')
    cy.wait('@workSettings')
  })

  afterEach(() => {
    signOutTestUser()
  })

  it('shows work sessions, quarterly summaries, yearly totals, and public holidays', () => {
    const year = new Date().getFullYear()
    cy.contains('Sessions recorded in ' + year).should('be.visible')
    cy.contains('Hours worked').should('be.visible')
    cy.contains('Days worked').should('be.visible')
    cy.contains('Required hours').should('be.visible')
    cy.contains('Balance').should('be.visible')
    cy.contains(year + ' summary').should('be.visible')
    cy.contains(year + ' public holidays').should('be.visible')
    cy.contains("New Year's Day").should('be.visible')
    cy.contains('8h 0m').should('be.visible')
    cy.contains('8h / 20h').should('be.visible')
    cy.contains('Current week').should('be.visible')
  })

  it('shows the empty state and zero totals when no sessions are recorded', () => {
    cy.intercept('GET', '**/api/work-sessions*', { statusCode: 200, body: [] }).as('emptyWorkSessions')
    cy.reload()
    cy.wait('@emptyWorkSessions')

    cy.contains('No sessions in this quarter.').should('be.visible')
    cy.contains('0.00 hours across 0 sessions').should('be.visible')
  })

  it('adds a work session and sends its selected interval to the API', () => {
    cy.intercept('POST', '**/api/add-work-session', {
      statusCode: 200,
      body: { _id: 'new-work-session', startDate: session.startDate, endDate: session.endDate },
    }).as('addWorkSession')

    cy.contains('button', 'Add interval').click()
    cy.wait('@addWorkSession').its('request.body').should((body) => {
      expect(body.startDate).to.be.a('string')
      expect(body.endDate).to.be.a('string')
      expect(new Date(body.startDate).getHours()).to.equal(9)
      expect(new Date(body.endDate).getHours()).to.equal(18)
    })
  })

  it('validates, saves, and clears the annual working-day override', () => {
    cy.get('#workingDays').type('999')
    cy.contains('Invalid value').should('be.visible')
    cy.contains('button', 'Save').should('be.disabled')

    cy.intercept('POST', '**/api/save-work-settings', (request) => {
      request.reply({ statusCode: 200, body: request.body })
    }).as('saveSettings')
    cy.get('#workingDays').clear().type('220')
    cy.contains('button', 'Save').click()
    cy.wait('@saveSettings').its('request.body').should('deep.equal', {
      year: new Date().getFullYear(),
      workingDaysOverride: 220,
    })
    cy.get('#workingDays').should('have.value', '220')

    cy.get('#workingDays').clear()
    cy.contains('button', 'Save').click()
    cy.wait('@saveSettings').its('request.body').should('deep.equal', {
      year: new Date().getFullYear(),
      workingDaysOverride: null,
    })
    cy.get('#workingDays').should('have.value', '')
  })

  it('edits and deletes an existing session from its quarter', () => {
    cy.intercept('POST', '**/api/update-work-session', {
      statusCode: 200,
      body: session,
    }).as('updateSession')
    cy.intercept('DELETE', '**/api/delete-work-session/work-session-1', {
      statusCode: 200,
      body: { _id: session._id },
    }).as('deleteSession')

    cy.get('button[aria-label="Edit session"]').click()
    cy.get('button[aria-label="Save changes"]').click()
    cy.wait('@updateSession').its('request.body').should((body) => {
      expect(body.sessionId).to.equal('work-session-1')
      expect(body.startDate).to.be.a('string')
      expect(body.endDate).to.be.a('string')
    })

    cy.get('button[aria-label="Delete session"]').click()
    cy.wait('@deleteSession')
  })
})
