describe('Time Zone Converter Page', () => {
  beforeEach(() => {
    cy.visit('/time-zones')
  })

  it('should display the main title', () => {
    cy.contains('Time in Romania for the selected timezone').should('be.visible')
  })

  it('should display the Romania time converter card', () => {
    cy.contains('Time in Romania for the selected timezone').should('be.visible')
  })

  it('should display the date and time in other time zones section', () => {
    cy.contains('Date and Time in Other Time Zones (Based on Romania)').should('be.visible')
  })

  it('should show default selected time zones', () => {
    // Default zones: Europe/London and Asia/Tokyo
    cy.contains('Europe/London').should('be.visible')
    cy.contains('Asia/Tokyo').should('be.visible')
  })

  it('should show the search time zone button', () => {
    cy.contains('Search time zone...').should('be.visible')
  })

  it('should have a country selector for source timezone', () => {
    cy.contains('Select a country').should('be.visible')
  })

  it('should show time input fields', () => {
    cy.get('input[placeholder="HH"]').should('be.visible')
    cy.get('input[placeholder="MM"]').should('be.visible')
  })

  it('should display UTC offset for time zones', () => {
    cy.contains('UTC').should('exist')
  })

  it('converts an entered time after changing the source country', () => {
    cy.get('[role="combobox"]').first().click()
    cy.get('input[placeholder="Search country..."]').type('Japonia')
    cy.contains('[role="option"]', 'Japonia').click()
    cy.get('input[placeholder="HH"]').first().type('{selectall}10').blur()
    cy.get('input[placeholder="MM"]').first().type('{selectall}25').blur()

    cy.get('input[placeholder="HH"]').should('have.value', '10')
    cy.get('input[placeholder="MM"]').should('have.value', '25')
    cy.contains('p', 'Asia/Tokyo').should('be.visible')
    cy.contains('p', '🇯🇵 Japonia').should('be.visible')
  })

  it('adds and removes a timezone card', () => {
    cy.get('[role="combobox"]').eq(1).click()
    cy.get('input[placeholder="Search time zone..."]').type('India')
    cy.contains('[role="option"]', 'India').click()
    cy.contains('p', 'Asia/Kolkata').should('be.visible')

    cy.contains('p', 'Asia/Kolkata').parent().find('button').click()
    cy.contains('p', 'Asia/Kolkata').should('not.exist')
  })
})