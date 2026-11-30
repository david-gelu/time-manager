describe('Application router pages', () => {
  const publicPages = [
    { path: '/', heading: 'Welcome to Time Manager' },
    { path: '/calendar', heading: 'Calendar per week' },
    { path: '/time-zones', heading: 'Time in Romania for the selected timezone' },
    { path: '/auth/login', heading: 'Login' },
    { path: '/auth/register', heading: 'Create a new account' },
  ]

  publicPages.forEach(({ path, heading }) => {
    it(`opens ${path}`, () => {
      cy.visit(path)
      cy.location('pathname').should('eq', path)
      cy.contains(heading).should('be.visible')
    })
  })

  it('keeps register and login pages connected by their navigation links', () => {
    cy.visit('/auth/login')
    cy.contains('Create one').click()
    cy.location('pathname').should('eq', '/auth/register')
    cy.contains('Create a new account').should('be.visible')
    cy.get('a[href="/auth/login"]').click()
    cy.location('pathname').should('eq', '/auth/login')
  })
})
