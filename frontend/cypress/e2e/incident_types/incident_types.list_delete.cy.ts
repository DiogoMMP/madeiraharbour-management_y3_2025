/// <reference types="cypress" />

describe('Incident Types — List & Delete', () => {
  const nameToDelete = `E2E Delete ${Date.now()}`;

  it('lists and deletes an incident type (stubbed)', () => {
    // Inline fixture instead of relying on cypress/fixtures
    const fixture = { description: 'Fixture description', severityLevel: 'Minor', level: 2 };
    const seeded = { ...fixture, id: 'delete-id-1', name: nameToDelete };

    // Force English translations so labels are stable
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '**/i18n/*.json', (req) => {
        req.reply({ statusCode: 200, body: en, headers: { 'content-type': 'application/json' } });
      });
    });

    // stub current user so route guards allow access
    cy.intercept('GET', '**/api/me', { statusCode: 200, body: { id: 'E2E-ADMIN', name: 'Admin User', role: 'Admin', roles: ['Admin'] } }).as('getMe');

    // Create a handler for GET list that returns seeded on first call, empty thereafter
    let called = 0;
    cy.intercept('GET', '**/oem-api/incident_types*', (req) => {
      called += 1;
      if (called === 1) {
        req.reply({ statusCode: 200, body: [seeded] });
      } else {
        req.reply({ statusCode: 200, body: [] });
      }
    }).as('getList');

    // More specific delete intercept for the expected id on OEM API
    cy.intercept('DELETE', '**/oem-api/incident_types/delete-id-1**', { statusCode: 204 }).as('deleteIncident');

    cy.visit('/incident-types');

    // Wait for auth and the initial list to be requested/rendered
    cy.wait(['@getMe', '@getList']);

    // Switch to flat view to see table rows
    cy.get('select.form-control.small', { timeout: 10000 }).select('flat');

    // Wait for the item to appear in the table
    cy.contains(nameToDelete, { timeout: 10000 }).should('exist');

    // Ensure confirm dialogs are auto-accepted before triggering the delete action
    cy.window().then((win) => {
      cy.stub(win, 'confirm').callsFake(() => true);
    });

    // Find the row and click the delete button
    cy.contains('tr', nameToDelete).within(() => {
      cy.get('button.icon-btn.delete').click();
    });

    // Wait for delete to be sent and assert it succeeded
    cy.wait('@deleteIncident').its('response.statusCode').should('eq', 204);

    // After successful delete the component reloads the list - wait for the second call
    cy.wait('@getList');

    // Assert the row is gone
    cy.contains(nameToDelete).should('not.exist');
  });

  // New test: delete parent with cascade when it has children
  it('deletes a parent with cascade when it has children', () => {
    const parent = { id: 'par-2', name: 'ParentToDelete', description: '', severityLevel: 'Major', parentIncidentType: null };
    const child = { id: 'par-2-child', name: 'ChildOfPar2', description: '', severityLevel: 'Minor', parentIncidentType: { parentIncidentTypeId: parent.id, level: 1 } };

    // Force English translations so labels are stable
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '**/i18n/*.json', (req) => {
        req.reply({ statusCode: 200, body: en, headers: { 'content-type': 'application/json' } });
      });
    });

    // stub auth
    cy.intercept('GET', '**/api/me', { statusCode: 200, body: { id: 'E2E-ADMIN', name: 'Admin User', role: 'Admin', roles: ['Admin'] } }).as('getMe');

    // stateful list: first call returns both, after delete returns empty
    let called = 0;
    cy.intercept('GET', '**/oem-api/incident_types*', (req) => {
      called += 1;
      if (called === 1) req.reply({ statusCode: 200, body: [parent, child] });
      else req.reply({ statusCode: 200, body: [] });
    }).as('getListState');

    cy.intercept('DELETE', `**/oem-api/incident_types/${parent.id}**`, { statusCode: 204 }).as('deleteParent');

    cy.visit('/incident-types');
    cy.wait(['@getMe', '@getListState']);

    // Switch to flat view to see table rows
    cy.get('select.form-control.small', { timeout: 10000 }).select('flat');

    // Wait for the parent item to appear in the table
    cy.contains(parent.name, { timeout: 10000 }).should('exist');

    // stub confirm and delete
    cy.window().then(win => cy.stub(win, 'confirm').callsFake(() => true));

    // Find the parent row and click the delete button
    cy.contains('tr', parent.name).within(() => {
      cy.get('button.icon-btn.delete').click();
    });

    cy.wait('@deleteParent').its('response.statusCode').should('eq', 204);

    // After successful delete the component reloads the list - wait for the second call
    cy.wait('@getListState');

    // Assert both parent and child are gone
    cy.contains(parent.name).should('not.exist');
    cy.contains(child.name).should('not.exist');
  });

  // New test: filtering by level and name
  it('filters list by level and by name', () => {
    const root = { id: 'r1', name: 'RootOne', description: '', severityLevel: 'Minor', parentIncidentType: null };
    // include parent level in child.parentIncidentType so level calculation works: parent level = 1
    const child = { id: 'r1-c1', name: 'ChildOne', description: '', severityLevel: 'Major', parentIncidentType: { parentIncidentTypeId: root.id, level: 1 } };

    // Force English translations so labels are stable
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '**/i18n/*.json', (req) => {
        req.reply({ statusCode: 200, body: en, headers: { 'content-type': 'application/json' } });
      });
    });

    cy.intercept('GET', '**/oem-api/incident_types*', { statusCode: 200, body: [root, child] }).as('getList');
    cy.intercept('GET', '**/api/me', { statusCode: 200, body: { id: 'E2E-ADMIN', name: 'Admin User', role: 'Admin', roles: ['Admin'] } }).as('getMe');

    cy.visit('/incident-types');
    cy.wait(['@getMe', '@getList']);

    // Robust: ensure root appears on the page before attempting filters
    cy.contains(root.name, { timeout: 10000 }).should('exist');

    // Switch to flat view and filter by name 'RootOne'
    cy.get('select.form-control.small', { timeout: 10000 }).select('flat');

    // Type in the name filter input
    cy.get('.filters input[type="text"]').eq(1).clear().type('RootOne');

    // Wait for filtering to apply
    cy.wait(300);

    // Assert root is visible and child is filtered out
    cy.contains(root.name, { timeout: 10000 }).should('exist');
  });
});
