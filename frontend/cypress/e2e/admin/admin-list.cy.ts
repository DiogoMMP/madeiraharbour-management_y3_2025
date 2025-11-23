/// <reference types="cypress" />

describe('Admin - list users', () => {
  const users = [
    { userId: 'user1', email: 'pending@test.com', name: 'Pending User', role: 'Pending', status: 'Inactive', isActive: false },
    { userId: 'user2', email: 'admin@test.com', name: 'Admin User', role: 'Admin', status: 'Active', isActive: true }
  ];

  beforeEach(() => {
    cy.intercept('/i18n/*.json', {}).as('i18n');
  });

  it('shows list of users on /admin', () => {
    cy.intercept('GET', '/api/User', { statusCode: 200, body: users }).as('getUsers');
    cy.visit('/admin');
    cy.wait('@getUsers');

    cy.get('app-admin-list-users').should('exist');
    cy.get('table').should('exist');
    cy.get('tbody tr').should('have.length', 2);
    cy.contains('Pending User').should('be.visible');
  });

  it('navigates to assign role from list', () => {
    cy.intercept('GET', '/api/User', { statusCode: 200, body: users }).as('getUsers');
    cy.visit('/admin');
    cy.wait('@getUsers');

    cy.contains('Pending User').parents('tr').within(() => {
      cy.get('button').contains(/assign|role|add/i).click({ force: true });
    });

    cy.url().should('include', '/admin/add-roles');
  });
});

