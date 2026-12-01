export function stubAuthenticatedApi() {
  const now = Math.floor(Date.now() / 1000)
  const payload = btoa(JSON.stringify({
    sub: 'cypress-user',
    user_id: 'cypress-user',
    aud: 'time-manager-cypress',
    iss: 'https://securetoken.google.com/time-manager-cypress',
    iat: now,
    exp: now + 3600,
    auth_time: now,
    email: 'cypress@example.com',
    email_verified: true,
    firebase: { sign_in_provider: 'password' },
  })).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_')
  const idToken = `eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.${payload}.cypress-signature`

  cy.intercept('POST', '**/accounts:signInWithPassword*', {
    statusCode: 200,
    body: {
      localId: 'cypress-user',
      email: 'cypress@example.com',
      displayName: 'Cypress User',
      idToken,
      refreshToken: 'cypress-refresh-token',
      expiresIn: '3600',
      registered: true,
      emailVerified: true,
    },
  }).as('firebaseSignIn')
  cy.intercept('POST', '**/accounts:lookup*', {
    statusCode: 200,
    body: {
      users: [{
        localId: 'cypress-user',
        email: 'cypress@example.com',
        displayName: 'Cypress User',
        emailVerified: true,
        lastLoginAt: String(Date.now()),
        createdAt: String(Date.now()),
        providerUserInfo: [{
          providerId: 'password',
          federatedId: 'cypress@example.com',
          email: 'cypress@example.com',
          rawId: 'cypress@example.com',
        }],
      }],
    },
  })

  cy.intercept('/api/**', (request) => {
    const path = new URL(request.url).pathname
    let body: unknown = {}
    if (path.includes('/stats/')) body = 0
    else if (path.includes('/work-settings')) body = null
    else if (path.includes('/work-sessions')) body = []
    else if (path.includes('/daily-tasks') || path.includes('/sub-tasks/')) body = []
    request.reply({ statusCode: 200, body })
  })
  cy.intercept('https://openholidaysapi.org/**', { statusCode: 200, body: [] })
  cy.intercept('https://dummyjson.com/quotes*', {
    statusCode: 200,
    body: { quotes: [{ id: 1, quote: 'Make progress every day.', author: 'Cypress' }] },
  })
}

export function signInAtProtectedRoute(path: string) {
  cy.visit(path)
  cy.location('pathname').should('eq', '/auth/login')
  cy.get('input[type="email"]').type('cypress@example.com')
  cy.get('input[type="password"]').type('cypress-password')
  cy.get('button[type="submit"]').click()
  cy.wait('@firebaseSignIn')
  cy.contains('Authentication successful!').should('be.visible')
  cy.location('pathname').should('eq', path)
}

export function signOutTestUser() {
  cy.get('body').then(($body) => {
    const accountButton = $body.find('button').filter((_, button) =>
      button.textContent?.includes('Cypress User')
    ).first()

    if (accountButton.length) {
      const forceClick = $body.css('pointer-events') === 'none'
      cy.wrap(accountButton).click({ force: forceClick })
      cy.get('[role="menu"]').contains('button', 'Logout').click({ force: forceClick })
      cy.location('pathname').should('eq', '/auth/login')
    }
  })
}
