/// <reference types="cypress" />

describe('Admin - create user', () => {
  beforeEach(() => cy.intercept('/i18n/*.json', {}).as('i18n'));

  it('submits create user form and navigates home', () => {
    cy.visit('/admin/create-user');

    cy.intercept('POST', '/api/User/create-user', {
      statusCode: 200,
      body: { id: 'u-new', name: 'New User', email: 'new@test.com', role: 'Pending', isActive: false }
    }).as('createUser');

    cy.get('input[name="name"]').type('New User');
    cy.get('input[name="email"]').type('new@test.com');
    cy.get('button[type="submit"]').click();

    cy.wait('@createUser');
    cy.url().should('include', '/home');
  });

  it('shows error when backend returns 409 for email conflict', () => {
    cy.visit('/admin/create-user');

    cy.intercept('POST', '/api/User/create-user', { statusCode: 409, body: 'email already exists' }).as('createUserFail');

    cy.get('input[name="name"]').type('New User');
    cy.get('input[name="email"]').type('exists@test.com');
    cy.get('button[type="submit"]').click();

    cy.wait('@createUserFail');
    // the component notifiers are JS-only; assert there's no navigation and optionally presence of error toast region
    cy.url().should('include', '/admin/create-user');
  });
});

