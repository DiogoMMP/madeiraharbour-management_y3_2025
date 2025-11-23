/// <reference types="cypress" />

describe('Admin - assign roles', () => {
  beforeEach(() => cy.intercept('/i18n/*.json', {}).as('i18n'));

  it('loads pending user and assigns role successfully', () => {
    const user = { userId: 'user1', email: 'pending@test.com', name: 'Pending User', role: 'Pending', status: 'Inactive', isActive: false };

    // First stub users list so we can navigate from /admin to the assign-role page
    cy.intercept('GET', '/api/User', { statusCode: 200, body: [user] }).as('getUsers');

    // Stub the detailed GET and the add-role PUT
    cy.intercept('GET', `/api/User/${encodeURIComponent(user.userId)}`, { statusCode: 200, body: user }).as('getUser');
    cy.intercept('PUT', `/api/User/${encodeURIComponent(user.userId)}/add-role`, { statusCode: 200, body: { ...user, role: 'Admin', isActive: true } }).as('addRole');

    // Navigate via the list page to avoid direct deep link timeouts
    cy.visit('/admin');
    cy.wait('@getUsers');

    cy.contains('Pending User').parents('tr').within(() => {
      cy.get('button').contains(/assign|role|add/i).click({ force: true });
    });

    // ensure the detail GET was called
    cy.wait('@getUser');

    // select role and submit
    cy.get('select[formcontrolname="selectedRole"]').select('Admin');
    cy.get('button[type="submit"]').click();

    cy.wait('@addRole');
    cy.url().should('include', '/admin');
  });

  it('shows backend error when add-role fails', () => {
    const user = { userId: 'user1', email: 'pending@test.com', name: 'Pending User', role: 'Pending', status: 'Inactive', isActive: false };

    cy.intercept('GET', '/api/User', { statusCode: 200, body: [user] }).as('getUsers');
    cy.intercept('GET', `/api/User/${encodeURIComponent(user.userId)}`, { statusCode: 200, body: user }).as('getUser');
    // Return a body with a top-level message so the component will display a visible error
    cy.intercept('PUT', `/api/User/${encodeURIComponent(user.userId)}/add-role`, { statusCode: 400, body: { message: 'Validation failed', errors: { selectedRole: ['Required'] } } }).as('addRoleFail');

    cy.visit('/admin');
    cy.wait('@getUsers');

    cy.contains('Pending User').parents('tr').within(() => {
      cy.get('button').contains(/assign|role|add/i).click({ force: true });
    });

    cy.wait('@getUser');

    cy.get('select[formcontrolname="selectedRole"]').should('not.be.disabled').select('Admin', { force: true });
    cy.get('button[type="submit"]').click();

    cy.wait('@addRoleFail');
    // Wait for the component to display a top-level error message when server returns a general message
    cy.contains('Validation failed', { timeout: 10000 }).should('exist');
  });
});
