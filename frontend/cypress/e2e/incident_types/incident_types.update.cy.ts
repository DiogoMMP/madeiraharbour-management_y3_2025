/// <reference types="cypress" />

describe('Incident Types — Update', () => {
  const initialName = `E2E Update Initial ${Date.now()}`;
  const updatedName = `E2E Updated ${Date.now()}`;

  // helper to click edit for a given name
  const clickEditForName = (name: string, id: string) => {
    // Wait for the table to appear and click the edit button with routerLink
    cy.get('table.data-table tbody', { timeout: 10000 }).should('exist');
    cy.contains('table.data-table tbody tr', name, { timeout: 10000 }).within(() => {
      cy.get(`button[routerLink*="${id}"], a[routerLink*="${id}"], button.icon-btn, a.icon-btn`).first().click({ force: true });
    });
    // Wait for navigation to complete
    cy.url().should('include', '/incident-types/update');
  };

  it('updates an incident type (stubbed)', () => {
    // Inline fixture
    const fixture = { description: 'Initial fixture', severityLevel: 'Minor', level: 2 };
    const seeded = { ...fixture, id: 'seed-id-1', name: initialName };
    const updated = { ...seeded, name: updatedName, description: 'Updated by Cypress' };

    // stub current user so route guards allow access
    cy.intercept('GET', '**/api/me', { statusCode: 200, body: { id: 'E2E-ADMIN', name: 'Admin User', role: 'Admin', roles: ['Admin'] } }).as('getMe');

    // stub translations
    cy.intercept('GET', '**/i18n/**', { statusCode: 200, body: {} }).as('i18n');

    // Create a handler for GET list and single item
    cy.intercept('GET', '**/oem-api/incident_types*', { statusCode: 200, body: [seeded] }).as('getList');
    cy.intercept('GET', '**/oem-api/incident_types/seed-id-1**', { statusCode: 200, body: seeded }).as('getOne');
    cy.intercept('PUT', '**/oem-api/incident_types/seed-id-1**', (req) => {
      req.reply({ statusCode: 200, body: updated });
    }).as('updateIncidentType');

    // Navigate to the list page and click the edit control for the seeded row
    cy.visit('/incident-types');
    cy.wait(['@getMe', '@i18n', '@getList']);

    // Ensure flat table view is shown
    cy.get('select').contains('option', /table/i).then($opt => {
      cy.get('select').last().select($opt.val() as string);
    });

    clickEditForName(initialName, seeded.id);

    // Wait for the update page to load and form to be populated
    cy.wait('@getOne');
    cy.get('input[formControlName="name"]', { timeout: 10000 }).should('have.value', initialName);

    cy.get('input[formControlName="name"]').clear().type(updatedName);
    cy.get('textarea[formControlName="description"]').clear().type('Updated by Cypress');
    cy.get('button.primary-btn.resource-save-btn').click();

    // Wait explicitly for the PUT call to complete
    cy.wait('@updateIncidentType').its('response.statusCode').should('eq', 200);

    // Trigger a navigation/reload to refresh list and wait for the updated list to be fetched
    cy.intercept('GET', '**/oem-api/incident_types*', { statusCode: 200, body: [updated] }).as('getListAfter');
    cy.visit('/incident-types');
    cy.get('body', { timeout: 10000 }).should('contain', updatedName);

    // Assert the updated name appears somewhere on the page
    cy.contains(updatedName, { timeout: 10000 }).should('exist');
  });

  // New test: update severity level
  it('updates severity level of an incident type', () => {
    const seeded = { id: 'upd-1', name: 'ToUpdateSeverity', description: '', severityLevel: 'Minor', parentIncidentType: null, level: 1 };
    const updated = { ...seeded, severityLevel: 'Critical' };

    // stub auth and i18n
    cy.intercept('GET', '**/api/me', { statusCode: 200, body: { id: 'E2E-ADMIN', name: 'Admin User', role: 'Admin', roles: ['Admin'] } }).as('getMe');
    cy.intercept('GET', '**/i18n/**', { statusCode: 200, body: {} }).as('i18n');

    cy.intercept('GET', '**/oem-api/incident_types*', { statusCode: 200, body: [seeded] }).as('getList');
    cy.intercept('GET', `**/oem-api/incident_types/${seeded.id}**`, { statusCode: 200, body: seeded }).as('getOne');
    cy.intercept('PUT', `**/oem-api/incident_types/${seeded.id}**`, { statusCode: 200, body: updated }).as('putUpdate');

    // Navigate to list and click edit
    cy.visit('/incident-types');
    cy.wait(['@getMe', '@i18n', '@getList']);

    // Ensure flat table view is shown
    cy.get('select').contains('option', /table/i).then($opt => {
      cy.get('select').last().select($opt.val() as string);
    });

    clickEditForName(seeded.name, seeded.id);

    // Wait for the update page to load
    cy.wait('@getOne');
    cy.get('input[formControlName="name"]', { timeout: 10000 }).should('have.value', seeded.name);

    cy.get('select[formControlName="severityLevel"]', { timeout: 10000 }).select('Critical');
    cy.get('textarea[formControlName="description"]').then($el => {
      if (!$el.val()) cy.wrap($el).type('Updated desc');
    });
    cy.get('button.primary-btn.resource-save-btn').should('not.be.disabled');
    cy.get('button.primary-btn.resource-save-btn').click();
    cy.wait('@putUpdate').its('response.statusCode').should('eq', 200);

    cy.intercept('GET', '**/oem-api/incident_types*', { statusCode: 200, body: [updated] }).as('getListAfter2');
    cy.visit('/incident-types');
    cy.get('body', { timeout: 10000 }).should('contain', seeded.name);
    cy.contains(/Critical|CRITICAL|critical/).should('exist');
  });
});
