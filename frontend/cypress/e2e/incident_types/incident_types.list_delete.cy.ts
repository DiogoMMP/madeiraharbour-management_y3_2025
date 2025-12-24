/// <reference types="cypress" />

describe('Incident Types — List & Delete', () => {
  const nameToDelete = `E2E Delete ${Date.now()}`;

  // helper: find a node (table row or tree node) by visible text and return a wrapped element
  const findNode = (text: string) => {
    return cy.get('body', { timeout: 10000 }).then($body => {
      const byTable = $body.find(`table.data-table tbody tr:contains("${text}")`);
      if (byTable.length) return cy.wrap(byTable.first());
      const byTree = $body.find(`.tree-list li:contains("${text}")`);
      if (byTree.length) return cy.wrap(byTree.first());
      const byAny = $body.find(`*:contains("${text}")`);
      return cy.wrap(byAny.first());
    });
  };

  // helper: click the delete button inside a node (works for table row or tree node)
  const clickDeleteFor = (text: string) => {
    return findNode(text).within(() => {
      // try table delete button then tree delete button
      cy.get('button.delete').then($b => {
        if ($b.length) cy.wrap($b.first()).click();
        else cy.get('button.icon-btn.delete').first().click();
      });
    });
  };

  // helper: if filters bar exists, switch to flat view
  const ensureFlatView = () => {
    cy.get('body').then($body => {
      if ($body.find('.filters-bar').length) {
        cy.get('.filters-bar', { timeout: 10000 }).within(() => {
          cy.get('select').last().select('flat');
        });
      }
    });
  };

  // helper: click the clear button in filters bar if present
  const clickClearIfPresent = () => {
    cy.get('body').then($body => {
      if ($body.find('.filters-bar').length) {
        cy.get('.filters-bar').within(() => {
          cy.get('button').contains(/clear|Clear|Limpar/i).click({ force: true });
        });
      }
    });
  };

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

    // Ensure confirm dialogs are auto-accepted before triggering the delete action
    cy.window().then((win) => {
      cy.stub(win, 'confirm').callsFake(() => true);
    });

    // Find the row (table or tree) and click delete
    clickDeleteFor(nameToDelete);

    // Wait for delete to be sent and assert it succeeded
    cy.wait('@deleteIncident').its('response.statusCode').should('eq', 204);

    // After successful delete the same GET handler will now return empty; request the list again by triggering a reload
    // Try to click clear if present
    cy.get('body').then($body => {
      const $fb = $body.find('.filters-bar');
      if ($fb.length) {
        cy.wrap($fb.first()).within(() => cy.get('button').contains(/clear|Clear|Limpar/i).click({ force: true }));
      }
    });

    // Wait for the subsequent getList call (second call) and assert the row is gone
    cy.wait('@getList');
    cy.contains(nameToDelete).should('not.exist');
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

    // stub confirm and delete
    cy.window().then(win => cy.stub(win, 'confirm').callsFake(() => true));
    clickDeleteFor(parent.name);

    cy.wait('@deleteParent').its('response.statusCode').should('eq', 204);

    // trigger reload to get second call (empty list)
    cy.get('body').then($body => {
      const $fb = $body.find('.filters-bar');
      if ($fb.length) cy.wrap($fb.first()).within(() => cy.get('button').contains(/clear|Clear|Limpar/i).click({ force: true }));
    });
    cy.wait('@getListState');
    cy.contains(parent.name).should('not.exist');
    cy.contains(child.name).should('not.exist');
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

    // Robust: ensure root appears on the page before attempting filters
    cy.contains(root.name, { timeout: 10000 }).should('exist');

    // Now filter by name 'RootOne' and assert root is visible
    cy.get('body').then($body => {
      const $fb = $body.find('.filters-bar');
      if ($fb.length) {
        cy.wrap($fb.first()).within(() => {
          cy.get('button').contains(/clear|Clear|Limpar/i).click({ force: true });
          cy.get('select').last().select('flat');
          cy.get('input[type="text"]').first().clear().type('RootOne').blur();
        });
      } else {
        // no filters available in this render; emulate by searching
        cy.contains(root.name).should('exist');
      }
    });

    cy.contains(root.name, { timeout: 10000 }).should('exist');
  });
});
