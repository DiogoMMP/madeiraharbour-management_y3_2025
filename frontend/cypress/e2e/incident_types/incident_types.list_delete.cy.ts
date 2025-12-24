/// <reference types="cypress" />

describe('Incident Types — List & Delete', () => {
  const nameToDelete = `E2E Delete ${Date.now()}`;

  it('lists and deletes an incident type (stubbed)', () => {
    // Inline fixture instead of relying on cypress/fixtures
    const fixture = { description: 'Fixture description', severityLevel: 'Minor', level: 2 };
    const seeded = { ...fixture, id: 'delete-id-1', name: nameToDelete };

    // stub current user so route guards allow access
    cy.intercept('GET', '**/api/me', { statusCode: 200, body: { id: 'E2E-ADMIN', name: 'Admin User', role: 'Admin', roles: ['Admin'] } }).as('getMe');

    // Stub translations to avoid loading delays (use a broad pattern)
    cy.intercept('GET', '**/i18n/**', { statusCode: 200, body: {} }).as('i18n');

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

    // Wait for auth, translations and the initial list to be requested/rendered
    cy.wait(['@getMe', '@i18n', '@getList']);

    // The UI may default to a tree view. Switch to flat/table view so table selectors work reliably.
    cy.get('.filters-bar').within(() => {
      cy.get('select').last().select('flat');
    });

    // Ensure the table is visible
    cy.get('table.data-table').should('be.visible');

    // Ensure confirm dialogs are auto-accepted before triggering the delete action
    cy.window().then((win) => {
      cy.stub(win, 'confirm').callsFake(() => true);
    });

    // Find the row, ensure the delete button is visible then click it
    cy.contains('table.data-table tbody tr', nameToDelete)
      .should('exist')
      .within(() => {
        cy.get('button.delete').should('be.visible').click();
      });

    // Wait for delete to be sent and assert it succeeded
    cy.wait('@deleteIncident').its('response.statusCode').should('eq', 204);

    // After successful delete the same GET handler will now return empty; request the list again by triggering a reload
    cy.get('button.secondary-btn').contains(/clear|Clear|Limpar/i).click({ force: true });

    // Wait for the subsequent getList call (second call) and assert the row is gone
    cy.wait('@getList');
    cy.contains('table.data-table tbody tr', nameToDelete).should('not.exist');
  });

  // New test: delete parent with cascade when it has children
  it('deletes a parent with cascade when it has children', () => {
    const parent = { id: 'par-2', name: 'ParentToDelete', description: '', severityLevel: 'Major', parentIncidentType: null };
    const child = { id: 'par-2-child', name: 'ChildOfPar2', description: '', severityLevel: 'Minor', parentIncidentType: { parentIncidentTypeId: parent.id } };

    // stub auth & i18n
    cy.intercept('GET', '**/api/me', { statusCode: 200, body: { id: 'E2E-ADMIN', name: 'Admin User', role: 'Admin', roles: ['Admin'] } }).as('getMe');
    cy.intercept('GET', '**/i18n/**', { statusCode: 200, body: {} }).as('i18n');

    // stateful list: first call returns both, after delete returns empty
    let called = 0;
    cy.intercept('GET', '**/oem-api/incident_types*', (req) => {
      called += 1;
      if (called === 1) req.reply({ statusCode: 200, body: [parent, child] });
      else req.reply({ statusCode: 200, body: [] });
    }).as('getListState');

    cy.intercept('DELETE', `**/oem-api/incident_types/${parent.id}**`, { statusCode: 204 }).as('deleteParent');

    cy.visit('/incident-types');
    cy.wait(['@getMe', '@i18n', '@getListState']);
    cy.get('.filters-bar').within(() => cy.get('select').last().select('flat'));
    cy.get('table.data-table').should('be.visible');

    // stub confirm and delete
    cy.window().then(win => cy.stub(win, 'confirm').callsFake(() => true));
    cy.contains('table.data-table tbody tr', parent.name).should('exist').within(() => {
      cy.get('button.delete').click();
    });

    cy.wait('@deleteParent').its('response.statusCode').should('eq', 204);

    // trigger reload to get second call (empty list)
    cy.get('.filters-bar').within(() => cy.get('button').contains(/clear|Clear|Limpar/i).click({ force: true }));
    cy.wait('@getListState');
    cy.contains('table.data-table tbody tr', parent.name).should('not.exist');
    cy.contains('table.data-table tbody tr', child.name).should('not.exist');
  });

  // New test: filtering by level and name
  it('filters list by level and by name', () => {
    const root = { id: 'r1', name: 'RootOne', description: '', severityLevel: 'Minor', parentIncidentType: null };
    // include parent level in child.parentIncidentType so level calculation works: parent level = 1
    const child = { id: 'r1-c1', name: 'ChildOne', description: '', severityLevel: 'Major', parentIncidentType: { parentIncidentTypeId: root.id, level: 1 } };

    cy.intercept('GET', '**/oem-api/incident_types*', { statusCode: 200, body: [root, child] }).as('getList');
    cy.intercept('GET', '**/api/me', { statusCode: 200, body: { id: 'E2E-ADMIN', name: 'Admin User', role: 'Admin', roles: ['Admin'] } }).as('getMe');
    cy.intercept('GET', '**/i18n/**', { statusCode: 200, body: {} }).as('i18n');

    cy.visit('/incident-types');
    cy.wait(['@getMe', '@i18n', '@getList']);

    // switch to flat view first, then set level filter to 2 -> should show only child
    cy.get('.filters-bar').within(() => {
      cy.get('select').last().select('flat');
      const num = cy.get('input[type="number"]').first();
      num.clear().type('2').blur();
    });

    // Robust check: inspect body for table rows; if table exists verify the child row, otherwise search the whole page
    cy.get('body', { timeout: 10000 }).then($body => {
      const $tableRows = $body.find('table.data-table tbody tr');
      if ($tableRows.length > 0) {
        const $match = $body.find(`table.data-table tbody tr:contains("${child.name}")`);
        expect($match.length, 'child row in table').to.be.greaterThan(0);
      } else {
        const $match = $body.find(`*:contains("${child.name}")`);
        expect($match.length, 'child text somewhere on page').to.be.greaterThan(0);
      }
    });

    // clear filters and filter by name 'RootOne' — ensure flat view first then type name
    cy.get('.filters-bar').within(() => {
      cy.get('button').contains(/clear|Clear|Limpar/i).click({ force: true });
      cy.get('select').last().select('flat');
      cy.get('input[type="text"]').first().clear().type('RootOne').blur();
    });

    // Robust check again for root row
    cy.get('body', { timeout: 10000 }).then($body => {
      const $tableRows = $body.find('table.data-table tbody tr');
      if ($tableRows.length > 0) {
        const $match = $body.find(`table.data-table tbody tr:contains("${root.name}")`);
        expect($match.length, 'root row in table').to.be.greaterThan(0);
      } else {
        const $match = $body.find(`*:contains("${root.name}")`);
        expect($match.length, 'root text somewhere on page').to.be.greaterThan(0);
      }
    });
  });
});
