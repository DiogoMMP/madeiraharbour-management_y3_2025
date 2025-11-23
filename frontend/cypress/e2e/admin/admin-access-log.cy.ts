/// <reference types="cypress" />

describe('Admin - access log', () => {
  beforeEach(() => cy.intercept('/i18n/*.json', {}).as('i18n'));

  it('shows access log entries and paging', () => {
    const paged = { total: 2, page: 1, pageSize: 50, items: [ { id:1, timestamp:'2025-01-01T12:00:00Z', userName:'A', role:'Admin', method:'GET', path:'/x', statusCode:200, remoteIp:'::1' } ] };
    cy.intercept('GET', '/api/AccessLog*', { statusCode: 200, body: paged }).as('getAccessLog');

    cy.visit('/admin/access-log');
    cy.wait('@getAccessLog');

    cy.get('table').should('exist');
    cy.get('tbody tr').should('have.length', 1);
  });
});

