describe('Calendar Page', () => {
  beforeEach(() => {
    cy.visit('/calendar')
  })

  it('should display the calendar page with correct title', () => {
    cy.contains('Calendar per week').should('be.visible')
  })

  it('should show month navigation buttons', () => {
    // Should have previous month, today, and next month buttons
    cy.get('button').should('have.length.at.least', 3)
  })

  it('should display the month and year', () => {
    const months = ['January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December']
    const now = new Date()
    const currentMonth = months[now.getMonth()]
    cy.contains(currentMonth).should('be.visible')
    cy.contains(now.getFullYear().toString()).should('be.visible')
  })

  it('should display week headers', () => {
    cy.contains('Week').should('be.visible')
    cy.contains('Mon').should('be.visible')
    cy.contains('Tue').should('be.visible')
    cy.contains('Wed').should('be.visible')
    cy.contains('Thu').should('be.visible')
    cy.contains('Fri').should('be.visible')
    cy.contains('Sat').should('be.visible')
    cy.contains('Sun').should('be.visible')
  })

  it('should display the search/date description', () => {
    cy.contains('Search for a date to see what week of the year it is').should('be.visible')
  })

  it('should navigate months and return to the current month', () => {
    const now = new Date()
    const expectedMonth = new Intl.DateTimeFormat('en-US', {
      month: 'long',
      year: 'numeric',
    }).format(now)
    const previousMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    const previousLabel = new Intl.DateTimeFormat('en-US', {
      month: 'long',
      year: 'numeric',
    }).format(previousMonth)

    cy.get('[aria-label="Previous month"]').click()
    cy.contains(previousLabel).should('be.visible')
    cy.get('[aria-label="Next month"]').click()
    cy.contains(expectedMonth).should('be.visible')
    cy.get('[aria-label="Previous month"]').click()
    cy.get('[aria-label="Go to today"]').click()
    cy.contains(expectedMonth).should('be.visible')
  })

  it('opens the shared calendar picker and cancels without changing the selected date', () => {
    cy.contains('button', /^\d{2}\.\d{2}\.\d{4}$/).click()
    cy.get('[role="dialog"]').within(() => {
      cy.contains('Calendar').should('be.visible')
      cy.contains('Save Date').should('be.visible')
      cy.contains('button', 'Cancel').click()
    })
    cy.get('[role="dialog"]').should('not.exist')
  })

  it('updates the selected date and week when a day is chosen', () => {
    const now = new Date()
    const target = new Date(now.getFullYear(), now.getMonth(), 15)
    const month = new Intl.DateTimeFormat('en-US', { month: 'long' }).format(target)

    cy.contains('button', /^15$/).last().click()
    cy.contains(`Selected date: 15 ${month} ${target.getFullYear()}`).should('be.visible')
    cy.contains(`Week ${getIsoWeek(target)} of ${target.getFullYear()}`).should('be.visible')
  })
})

function getIsoWeek(date: Date) {
  const day = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const dayNumber = day.getUTCDay() || 7
  day.setUTCDate(day.getUTCDate() + 4 - dayNumber)
  const yearStart = new Date(Date.UTC(day.getUTCFullYear(), 0, 1))
  return Math.ceil(((day.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)
}