/*
  Storage Areas Update E2E tests

  Purpose:
  - Validate update page loads existing item, shows and validates form, and updates successfully.
  - Cover distances and containers minimal interactions via stubs.
*/

describe('Storage Areas Update - core flows', () => {
  const basePath = '/storage-areas/update/SA00001';

  beforeEach(() => {
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '/i18n/*.json', (req) => req.reply({ statusCode: 200, body: en }));
    });
    cy.intercept('GET', '/api/me', { statusCode: 200, body: { id: 'E2E-ADMIN', role: 'Admin', name: 'Admin User' } });
  });

  it('loads storage area and populates the form', () => {
    const dto = {
      storageId: 'SA00001',
      storageType: 'Yard',
      ocuppancy: 0,
      capacity: 100,
      location: 'North Yard',
      rows: 10,
      bays: 5,
      tiers: 2,
      containerId: ['CONT-001', 'CONT-002'],
      distances: { 'Dock 00001': 150, 'Dock 00002': 300 }
    };

    cy.intercept('GET', '/api/StorageArea', { statusCode: 200, body: [dto] }).as('getAll');
    cy.intercept('GET', '/api/StorageArea/*', { statusCode: 200, body: dto }).as('getById');

    cy.visit(basePath);

    cy.get('input[formcontrolname="storageId"]', { timeout: 20000 }).should('have.value', 'SA00001');
    cy.get('[formcontrolname="storageType"]').should($el => {
      const tag = $el.prop('tagName');
      if (String(tag).toLowerCase() === 'select') {
        expect(($el.val() || '').toString()).to.exist;
      } else {
        expect($el).to.have.value('Yard');
      }
    });
    cy.get('input[formcontrolname="location"]').should('have.value', 'North Yard');
    cy.get('input[formcontrolname="rows"]').should('have.value', '10');
    cy.get('input[formcontrolname="bays"]').should('have.value', '5');
    cy.get('input[formcontrolname="tiers"]').should('have.value', '2');
    cy.get('input[formcontrolname="capacity"]').should('have.value', '100');

    // distances table visible with two rows
    cy.contains('h3', 'Distances').should('exist');
    cy.contains('td', 'Dock 00001').should('exist');
    cy.contains('td', 'Dock 00002').should('exist');

    // containers section shows containers
    cy.contains('h3', 'Containers').should('exist');
    cy.contains('td', 'CONT-001').should('exist');
    cy.contains('td', 'CONT-002').should('exist');
  });

  it('shows required validation when a mandatory field is cleared', () => {
    const dto = {
      storageId: 'SA00001',
      storageType: 'Yard',
      ocuppancy: 0,
      capacity: 100,
      location: 'North Yard',
      rows: 10,
      bays: 5,
      tiers: 2,
      distances: {}
    };

    cy.intercept('GET', '/api/StorageArea', { statusCode: 200, body: [dto] }).as('getAll');
    cy.intercept('GET', '/api/StorageArea/*', { statusCode: 200, body: dto }).as('getById');

    cy.visit(basePath);
    cy.get('input[formcontrolname="storageId"]', { timeout: 20000 }).should('have.value', 'SA00001');

    cy.get('input[formcontrolname="location"]').clear();
    cy.get('.resource-save-btn').click();

    cy.get('input[formcontrolname="location"]').parents('.row').within(() => {
      cy.contains('Required field').should('exist');
    });
  });

  it('submits update successfully and navigates back to list', () => {
    const dto = {
      storageId: 'SA00001',
      storageType: 'Yard',
      ocuppancy: 0,
      capacity: 100,
      location: 'North Yard',
      rows: 10,
      bays: 5,
      tiers: 2,
      distances: {}
    };

    cy.intercept('GET', '/api/StorageArea', { statusCode: 200, body: [dto] }).as('getAll');
    cy.intercept('GET', '/api/StorageArea/*', { statusCode: 200, body: dto }).as('getById');

    cy.intercept('PUT', '/api/StorageArea/update/*', (req) => {
      expect(req.body).to.have.property('location');
      req.reply({ statusCode: 200, body: { ...dto, ...req.body } });
    }).as('update');

    cy.visit(basePath);

    cy.get('input[formcontrolname="location"]').clear().type('North Yard Updated');
    cy.get('.resource-save-btn').click();

    cy.wait('@update');
    cy.location('pathname', { timeout: 10000 }).should('include', '/storage-areas');
  });

  it('allows editing a distance inline and handles server error inline', () => {
    const dto = {
      storageId: 'SA00001',
      storageType: 'Yard',
      ocuppancy: 0,
      capacity: 100,
      location: 'North Yard',
      rows: 10,
      bays: 5,
      tiers: 2,
      distances: { 'Dock X': 50 }
    };

    cy.intercept('GET', '/api/StorageArea', { statusCode: 200, body: [dto] }).as('getAll');
    cy.intercept('GET', '/api/StorageArea/*', { statusCode: 200, body: dto }).as('getById');
    cy.intercept('PUT', '/api/StorageArea/distance/add/*/Dock%20X', { statusCode: 400, body: 'Invalid meters' }).as('setDistance');

    cy.visit(basePath);

    // toggle edit for Dock X
    cy.contains('tr', 'Dock X').within(() => {
      cy.contains('button', 'Edit').click();
      cy.get('input[aria-label*="Meters"]').clear().type('-1');
      cy.contains('button', 'Save').click();
    });

    // inline error should appear
    cy.contains('tr', 'Dock X').within(() => {
      cy.contains('Invalid meters').should('exist');
    });
  });

  // Recomputes capacity automatically when rows, bays or tiers change
  it('computes capacity automatically from rows × bays × tiers', () => {
    const dto = {
      storageId: 'SA00001',
      storageType: 'Yard',
      ocuppancy: 0,
      capacity: 100,
      location: 'North Yard',
      rows: 10,
      bays: 5,
      tiers: 2,
      distances: {}
    };

    cy.intercept('GET', '/api/StorageArea', { statusCode: 200, body: [dto] }).as('getAll');
    cy.intercept('GET', '/api/StorageArea/*', { statusCode: 200, body: dto }).as('getById');

    cy.visit(basePath);

    // set small numbers and check capacity updates
    cy.get('input[formcontrolname="rows"]').clear().type('2');
    cy.get('input[formcontrolname="bays"]').clear().type('3');
    cy.get('input[formcontrolname="tiers"]').clear().type('4');

    // give reactive form a short moment to update
    cy.wait(200);

    cy.get('input[formcontrolname="capacity"]').should('have.value', '24');
  });


  // Storage area not completed so no tests for containers management here

  it('removes a distance and updates the UI on success', () => {
    const initialDto = {
      storageId: 'SA00001',
      storageType: 'Yard',
      ocuppancy: 0,
      capacity: 100,
      location: 'North Yard',
      rows: 10,
      bays: 5,
      tiers: 2,
      // two distances so we can assert only the removed one disappears
      distances: { 'Dock X': 50, 'Dock Y': 75 } as Record<string, number>
    };

    // keep a mutable copy that subsequent GETs will return
    let currentDto = { ...initialDto };

    cy.intercept('GET', '/api/StorageArea', { statusCode: 200, body: [initialDto] }).as('getAll');
    cy.intercept('GET', '/api/StorageArea/*', (req) => {
      req.reply({ statusCode: 200, body: currentDto });
    }).as('getById');

    // intercept the remove endpoint for Dock X and reply success, also update the state used by the GET handler
    cy.intercept('PUT', '/api/StorageArea/distance/remove/*/Dock%20X', (req) => {
      currentDto = { ...currentDto, distances: { 'Dock Y': 75 } };
      req.reply({ statusCode: 200, body: currentDto });
    }).as('removeDistance');

    cy.visit(basePath);

    // ensure both docks are present initially
    cy.contains('tr', 'Dock X').should('exist');
    cy.contains('tr', 'Dock Y').should('exist');

    // confirm dialog must return true to proceed
    cy.window().then((win) => {
      cy.stub(win, 'confirm').returns(true);
    });

    // click remove for Dock X
    cy.contains('tr', 'Dock X').within(() => {
      // assume button label is 'Remove' in the UI (matches project conventions)
      cy.contains('button', 'Remove').click();
    });

    // wait for remove and the subsequent reload
    cy.wait('@removeDistance');
    cy.wait('@getById');

    // Dock X row should no longer be present, Dock Y remains
    cy.contains('tr', 'Dock X').should('not.exist');
    cy.contains('tr', 'Dock Y').should('exist');
  });

});
