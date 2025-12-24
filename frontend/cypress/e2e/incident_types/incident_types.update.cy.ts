/// <reference types="cypress" />

describe('Incident Types — Update', () => {
  const initialName = `E2E Update Initial ${Date.now()}`;
  const updatedName = `E2E Updated ${Date.now()}`;

  it('updates an incident type (stubbed)', () => {
    // Inline fixture
    const fixture = { description: 'Initial fixture', severityLevel: 'Minor', level: 2 };
    const seeded = { ...fixture, id: 'seed-id-1', name: initialName };
    const updated = { ...seeded, name: updatedName, description: 'Updated by Cypress' };

    // stub current user so route guards allow access
    cy.intercept('GET', '**/api/me', { statusCode: 200, body: { id: 'E2E-ADMIN', name: 'Admin User', role: 'Admin', roles: ['Admin'] } }).as('getMe');

    // stub translations
    cy.intercept('GET', '**/i18n/**', { statusCode: 200, body: {} }).as('i18n');

    // Create a stateful GET handler: first call returns seeded, subsequent calls return updated
    let listCalled = 0;
    cy.intercept('GET', '**/oem-api/incident_types*', (req) => {
      listCalled += 1;
      if (listCalled === 1) {
        req.reply({ statusCode: 200, body: [seeded] });
      } else {
        req.reply({ statusCode: 200, body: [updated] });
      }
    }).as('getList');

    cy.intercept('GET', '**/oem-api/incident_types/seed-id-1**', { statusCode: 200, body: seeded }).as('getOne');
    cy.intercept('PUT', '**/oem-api/incident_types/seed-id-1**', (req) => {
      req.reply({ statusCode: 200, body: updated });
    }).as('updateIncidentType');

    cy.visit('/incident-types');
    // wait for auth and translations but don't rely solely on network alias; ensure table is visible
    cy.wait(['@getMe', '@i18n']);

    // ensure table view
    cy.get('.filters-bar').within(() => {
      cy.get('select').last().select('flat');
    });
    cy.get('table.data-table').should('be.visible');

    // wait for the seeded row to appear
    cy.contains('table.data-table tbody tr', initialName, { timeout: 10000 }).should('exist');

    // click the edit link in the table row; make selector robust
    cy.contains('table.data-table tbody tr', initialName, { timeout: 10000 })
      .should('exist')
      .within(() => {
        // prefer anchor.icon-btn if present, otherwise first routerLink
        cy.get('a.icon-btn').then($els => {
          if ($els.length > 0) {
            cy.wrap($els.first()).click();
          } else {
            cy.get('a[routerLink]').first().click();
          }
        });
      });

    cy.wait('@getOne');

    cy.get('input[formControlName="name"]').clear().type(updatedName);
    cy.get('textarea[formControlName="description"]').clear().type('Updated by Cypress');
    cy.get('button.primary-btn.resource-save-btn').click();

    // Wait explicitly for the PUT call to complete
    cy.wait('@updateIncidentType').its('response.statusCode').should('eq', 200);

    // Trigger a navigation/reload to refresh list and wait for the updated list to be fetched
    cy.visit('/incident-types');
    cy.wait(['@getMe', '@i18n', '@getList']);

    // First try to find the updated text anywhere on the page without using cy.contains directly
    cy.get('body').then($body => {
      // jQuery :contains will match elements that contain the text; check existence on the server-rendered DOM snapshot
      const found = $body.find(`*:contains("${updatedName}")`);
      if (found.length > 0) {
        // found it somewhere on the page
        cy.wrap(found.first()).should('exist');
      } else {
        // fallback: switch to flat view and check the table rows
        cy.get('.filters-bar').within(() => {
          cy.get('select').last().select('flat');
        });
        cy.get('table.data-table').should('be.visible');
        cy.contains('table.data-table tbody tr', updatedName, { timeout: 10000 }).should('exist');
      }
    });
  });

  // New test: update severity level
  it('updates severity level of an incident type', () => {
    const seeded = { id: 'upd-1', name: 'ToUpdateSeverity', description: '', severityLevel: 'Minor', parentIncidentType: null };
    const updated = { ...seeded, severityLevel: 'Critical' };

    // stub auth and i18n
    cy.intercept('GET', '**/api/me', { statusCode: 200, body: { id: 'E2E-ADMIN', name: 'Admin User', role: 'Admin', roles: ['Admin'] } }).as('getMe');
    cy.intercept('GET', '**/i18n/**', { statusCode: 200, body: {} }).as('i18n');

    let listCalled = 0;
    cy.intercept('GET', '**/oem-api/incident_types*', (req) => {
      listCalled += 1;
      if (listCalled === 1) req.reply({ statusCode: 200, body: [seeded] });
      else req.reply({ statusCode: 200, body: [updated] });
    }).as('getList');

    cy.intercept('GET', `**/oem-api/incident_types/${seeded.id}**`, { statusCode: 200, body: seeded }).as('getOne');
    cy.intercept('PUT', `**/oem-api/incident_types/${seeded.id}**`, { statusCode: 200, body: updated }).as('putUpdate');

    cy.visit('/incident-types');
    cy.wait(['@getMe', '@i18n', '@getList']);
    cy.get('.filters-bar').within(() => cy.get('select').last().select('flat'));
    cy.contains('table.data-table tbody tr', seeded.name, { timeout: 10000 }).should('exist').within(() => {
      cy.get('a.icon-btn').first().click();
    });

    cy.wait('@getOne');
    cy.get('select[formControlName="severityLevel"]').select('Critical');
    // ensure form is valid and save button enabled before clicking
    cy.get('textarea[formControlName="description"]').then($el => {
      if (!$el.val()) cy.wrap($el).type('Updated desc');
    });
    cy.get('button.primary-btn.resource-save-btn').should('not.be.disabled');
    cy.get('button.primary-btn.resource-save-btn').click();
    cy.wait('@putUpdate').its('response.statusCode').should('eq', 200);

    cy.visit('/incident-types');
    cy.wait(['@getMe', '@i18n', '@getList']);
    cy.get('.filters-bar').within(() => cy.get('select').last().select('flat'));
    cy.contains('table.data-table tbody tr', seeded.name).should('exist').within(() => {
      cy.get('.badge.critical, .badge').contains(/Critical|CRITICAL|critical/).should('exist');
    });
  });
});
