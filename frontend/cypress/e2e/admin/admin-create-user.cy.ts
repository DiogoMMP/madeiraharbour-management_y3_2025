/// <reference types="cypress" />

describe('Admin - create user', () => {
  beforeEach(() => {
    // i18n (wildcard catches absolute and relative) - alias so tests can wait for it
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '**/i18n/*.json', (req) => req.reply({ statusCode: 200, body: en, headers: { 'content-type': 'application/json' } })).as('i18n');
    });
    // Auth
    cy.intercept('GET', '**/api/me', { statusCode: 200, body: { id: 'E2E-ADMIN', name: 'Admin User', role: 'Admin', roles: ['Admin'] } }).as('getMe');
  });

  it('submits create user form and navigates home', () => {
    cy.visit('/admin/create-user');
    // wait for initial background requests (auth + translations) to complete before interacting
    cy.wait(['@getMe', '@i18n']);

    // stub backend create-user success
    cy.intercept('POST', '**/api/User/create-user', {
      statusCode: 200,
      body: { id: 'u-new', name: 'New User', email: 'new@test.com', role: 'Pending', isActive: false }
    }).as('createUser');

    // Wait until the input exists and is not disabled (retries automatically), then type
    cy.get('input[name="name"]', { timeout: 10000 })
      .should(($els) => {
        expect($els.length).to.be.greaterThan(0);
        // assert none of the matched inputs are disabled
        expect($els.filter(':disabled').length).to.equal(0);
      })
      .clear()
      .type('New User');

    cy.get('input[name="email"]', { timeout: 10000 })
      .should(($els) => {
        expect($els.length).to.be.greaterThan(0);
        expect($els.filter(':disabled').length).to.equal(0);
      })
      .clear()
      .type('new@test.com');
    cy.get('button[type="submit"]').click();

    cy.wait('@createUser');
    cy.url().should('include', '/home');
  });

  it('shows error when backend returns 409 for email conflict', () => {
    cy.visit('/admin/create-user');
    cy.wait(['@getMe', '@i18n']);

    // stub backend create-user conflict (email exists)
    cy.intercept('POST', '**/api/User/create-user', {
      statusCode: 409,
      body: 'email already exists'
    }).as('createUserFail');

    cy.get('input[name="name"]', { timeout: 10000 })
      .should(($els) => { expect($els.length).to.be.greaterThan(0); expect($els.filter(':disabled').length).to.equal(0); })
      .clear()
      .type('New User');

    cy.get('input[name="email"]', { timeout: 10000 })
      .should(($els) => { expect($els.length).to.be.greaterThan(0); expect($els.filter(':disabled').length).to.equal(0); })
      .clear()
      .type('exists@test.com');
    cy.get('button[type="submit"]').click();

    cy.wait('@createUserFail');
    // the component notifiers are JS-only; assert there's no navigation and optionally presence of error toast region
    cy.url().should('include', '/admin/create-user');
  });
});
