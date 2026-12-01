import { signInAtProtectedRoute, signOutTestUser, stubAuthenticatedApi } from '../support/auth'

const newSubtask = {
  _id: 'subtask-new',
  task_name: 'Review release notes',
  parentName: 'Product launch',
  description: 'Proofread the release notes',
  status: 'new',
  start_date: new Date().toISOString(),
  end_date: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
}

describe('Kanban Board page', () => {
  beforeEach(() => {
    stubAuthenticatedApi()
    cy.intercept('GET', '**/api/sub-tasks/subtask-new', { statusCode: 200, body: newSubtask })
      .as('subtaskPreview')
    cy.intercept('GET', '**/api/sub-tasks/all-status-new*', { statusCode: 200, body: [newSubtask] })
      .as('newTasks')
    cy.intercept('GET', '**/api/sub-tasks/all-status-in-progress*', { statusCode: 200, body: [] })
      .as('inProgressTasks')
    cy.intercept('GET', '**/api/sub-tasks/all-status-completed*', { statusCode: 200, body: [] })
      .as('completedTasks')
    signInAtProtectedRoute('/kanban')
    cy.wait('@newTasks')
    cy.wait('@inProgressTasks')
    cy.wait('@completedTasks')
  })

  afterEach(() => {
    signOutTestUser()
  })

  it('shows all status columns and their tasks', () => {
    cy.contains('Status: new').should('be.visible')
    cy.contains('Status: in progress').should('be.visible')
    cy.contains('Status: completed').should('be.visible')
    cy.contains('Review release notes').should('be.visible')
    cy.contains('Product launch').should('be.visible')
  })

  it('filters cards and updates a subtask status', () => {
    cy.intercept('GET', '**/api/sub-tasks/all-status-new?search=release*', {
      statusCode: 200,
      body: [newSubtask],
    }).as('searchNew')
    cy.intercept('POST', '**/api/daily-tasks/update-sub-task-status', {
      statusCode: 200,
      body: { success: true },
    }).as('updateStatus')

    cy.get('input[placeholder="Search..."]').first().type('release')
    cy.wait('@searchNew')
    cy.contains('Review release notes').should('be.visible')

    cy.get('[role="combobox"]').first().click()
    cy.get('[role="option"]').contains('in progress').click()
    cy.wait('@updateStatus').its('request.body').should('deep.equal', {
      subTaskId: 'subtask-new',
      newStatus: 'in progress',
    })
  })

  it('opens the subtask detail drawer', () => {
    cy.intercept('GET', '**/api/sub-tasks/subtask-new', { statusCode: 200, body: newSubtask })
      .as('subtaskDetails')
    cy.contains('Review release notes').parent().contains('button', 'View').click()
    cy.wait('@subtaskDetails')
    cy.contains('Sub task name:').should('be.visible')
    cy.contains('Proofread the release notes').should('be.visible')
  })
})
