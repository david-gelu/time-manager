import { signInAtProtectedRoute, signOutTestUser, stubAuthenticatedApi } from '../support/auth'

const task = {
  _id: 'daily-task-1',
  name: 'Plan launch',
  description: 'Prepare the release',
  date: new Date().toISOString(),
  status: 'new',
  tasks: [],
}

describe('Daily Tasks page and task components', () => {
  beforeEach(() => {
    stubAuthenticatedApi()
    cy.intercept('GET', '**/api/daily-tasks*', (request) => {
      const search = new URL(request.url).searchParams.get('search')
      request.reply({ statusCode: 200, body: search ? [] : [task] })
    }).as('dailyTasks')
    signInAtProtectedRoute('/daily-tasks')
    cy.contains('Table View').click()
    cy.wait('@dailyTasks')
  })

  afterEach(() => {
    signOutTestUser()
  })

  it('filters the task table and exposes its column controls', () => {
    cy.contains('Plan launch').should('be.visible')
    cy.intercept('GET', '**/api/daily-tasks?search=missing', {
      statusCode: 200,
      body: [],
    }).as('searchTasks')
    cy.get('input[placeholder="Search tasks..."]').type('missing')
    cy.wait('@searchTasks').its('request.url').should('include', 'search=missing')
    cy.contains('No results found.').should('be.visible')

    cy.get('input[placeholder="Search tasks..."]').clear()
    cy.contains('Plan launch').should('be.visible')
    cy.contains('button', 'Columns').click()
    cy.contains('[role="menuitemcheckbox"]', 'description').click()
    cy.get('thead').should('not.contain', 'Description')
  })

  it('creates a daily task from the shared Add Daily Task form', () => {
    cy.intercept('POST', '**/api/daily-tasks/add-task', { statusCode: 200, body: { _id: 'new-task' } })
      .as('createDailyTask')
    cy.contains('button', 'Add Daily Task').click()
    cy.get('[role="dialog"]').within(() => {
      cy.get('input[placeholder="New task to do"]').type('Write plan')
      cy.get('textarea[placeholder="Details about the task"]').type('Document the release steps')
      cy.contains('button', 'Save changes').click()
    })

    cy.wait('@createDailyTask').its('request.body').should((body) => {
      expect(body.name).to.equal('Write plan')
      expect(body.description).to.equal('Document the release steps')
      expect(body.status).to.equal('new')
      expect(body.tasks).to.deep.equal([])
    })
    cy.get('[role="dialog"]').should('not.exist')
  })

  it('adds a subtask with a checklist from the task table', () => {
    cy.intercept('POST', '**/api/daily-tasks/add-sub-task', { statusCode: 200, body: { _id: 'subtask-1' } })
      .as('createSubTask')
    cy.contains('tr', 'Plan launch').find('button').last().click()
    cy.contains('[role="menuitem"]', 'Add sub task').click()
    cy.get('[role="dialog"]').within(() => {
      cy.contains('Add Subtask for Plan launch').should('be.visible')
      cy.get('input[placeholder="New task to do"]').should('be.visible').click().type('Review copy')
      cy.get('textarea[placeholder="Details about the task"]').type('Check the launch announcement')
      cy.contains('button', '+ Add checklist item').click()
      cy.get('input[placeholder="Enter item description..."]').type('Proofread')
      cy.contains('button', 'Save changes').click()
    })

    cy.wait('@createSubTask').its('request.body').should((body) => {
      expect(body.parentTaskId).to.equal('daily-task-1')
      expect(body.taskData.task_name).to.equal('Review copy')
      expect(body.taskData.checklist).to.deep.equal([{ label: 'Proofread', checked: false }])
    })
    cy.get('[role="dialog"]').should('not.exist')
  })

  it('edits a daily task from its row actions', () => {
    cy.intercept('POST', '**/api/daily-tasks/edit-task', { statusCode: 200, body: { _id: task._id } })
      .as('editDailyTask')
    cy.contains('tr', 'Plan launch').find('button').last().click()
    cy.contains('[role="menuitem"]', 'Edit daily task').click()
    cy.get('[role="dialog"]').within(() => {
      cy.get('input').first().clear().type('Plan launch v2')
      cy.get('textarea').clear().type('Updated release plan')
      cy.contains('button', 'Save').click()
    })

    cy.wait('@editDailyTask').its('request.body').should((body) => {
      expect(body.taskId).to.equal('daily-task-1')
      expect(body.taskData.name).to.equal('Plan launch v2')
      expect(body.taskData.description).to.equal('Updated release plan')
    })
    cy.get('[role="dialog"]').should('not.exist')
  })
})
