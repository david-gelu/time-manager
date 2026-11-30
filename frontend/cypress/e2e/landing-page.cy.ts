describe('Landing Page', () => {
  beforeEach(() => {
    cy.visit('/')
  })

  it('should display the main heading', () => {
    cy.contains('Welcome to Time Manager').should('be.visible')
  })

  it('should display all feature cards', () => {
    const features = [
      'Dashboard',
      'Daily Tasks',
      'Kanban Board',
      'Calendar View',
      'Work Days',
      'Global Time Zone Converter',
      'Profile Management',
    ]
    features.forEach(feature => {
      cy.contains(feature).should('be.visible')
    })
  })

  it('should describe work-session and yearly tracking', () => {
    cy.contains('Work Session and Quarterly Tracking').should('be.visible')
    cy.contains('Track Work Days').should('be.visible')
  })

  it('should display key features section', () => {
    cy.contains('Key Features').should('be.visible')
  })

  it('should display Getting Started section', () => {
    cy.contains('Getting Started').should('be.visible')
  })

  it('should have working navigation links in sidebar', () => {
    // Sidebar should show public links
    cy.contains('Home').should('be.visible')
    cy.contains('Calendar').should('be.visible')
    cy.contains('Time Zones').should('be.visible')
  })

  it('should show login button when not authenticated', () => {
    cy.contains('Login').should('be.visible')
  })

  it('should switch themes from the shared mode toggle', () => {
    cy.contains('button', 'Toggle theme').click()
    cy.contains('[role="menuitem"]', 'Light').click()
    cy.get('html').should('have.class', 'light')

    cy.contains('button', 'Toggle theme').click()
    cy.contains('[role="menuitem"]', 'Dark').click()
    cy.get('html').should('have.class', 'dark')
  })

  it('should expose account navigation from the sidebar user menu', () => {
    cy.get('[data-sidebar="footer"] button').click()
    cy.get('[role="menu"]').should('be.visible')
    cy.contains('[role="menuitem"]', 'Login').click()
    cy.location('pathname').should('eq', '/auth/login')
  })
})