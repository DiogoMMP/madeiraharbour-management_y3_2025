/*
  Storage Areas Register E2E tests

  Purpose:
  - Validate register form required fields, computed capacity, and successful submit.
  - Stub backend endpoints where needed for determinism.
*/

describe('Storage Areas Register - core flows', () => {
  const basePath = '/storage-areas/register';

  beforeEach(() => {
    // stub translations so labels/btn texts are stable
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '**/i18n/*.json', (req) => req.reply({ statusCode: 200, body: en, headers: { 'content-type': 'application/json' } }));
    });
    // avoid auth issues
    cy.intercept('GET', '/api/me', { statusCode: 200, body: { id: 'E2E-ADMIN', role: 'Admin', name: 'Admin User' } });
    // For type select, the component calls getAll to build unique types
    cy.intercept('GET', '**/api/StorageArea', { statusCode: 200, body: [
      { storageId: 'SAZ001', storageType: 'Yard', location: 'X', rows: 1, bays: 1, tiers: 1, capacity: 1, ocuppancy: 0 },
      { storageId: 'SAZ002', storageType: 'Warehouse', location: 'Y', rows: 1, bays: 1, tiers: 1, capacity: 1, ocuppancy: 0 },
    ] }).as('getAll');
  });

  it('shows validation errors when submitting empty form', () => {
    cy.visit(basePath);
    cy.wait('@getAll');

    cy.get('form', { timeout: 10000 }).should('exist');
    cy.get('.resource-save-btn', { timeout: 10000 }).click();

    // storageId
    cy.get('input[formcontrolname="storageId"]').parents('.row').within(() => {
      cy.contains('Required field').should('exist');
    });
    // storageType (select or input)
    cy.get('[formcontrolname="storageType"]').parents('.row').within(() => {
      cy.contains('Required field').should('exist');
    });
    // location
    cy.get('input[formcontrolname="location"]').parents('.row').within(() => {
      cy.contains('Required field').should('exist');
    });
  });

  it('computes capacity automatically from rows, bays and tiers', () => {
    cy.intercept('GET', '**/api/StorageArea', { statusCode: 200, body: [] }).as('getAllEmpty');
    cy.visit(basePath);
    cy.wait('@getAllEmpty');

    cy.get('form', { timeout: 10000 }).should('exist');
    cy.get('input[formcontrolname="rows"]').clear().type('2');
    cy.get('input[formcontrolname="bays"]').clear().type('3');
    cy.get('input[formcontrolname="tiers"]').clear().type('4');
    cy.get('input[formcontrolname="capacity"]').should('have.value', '24');
  });

  it('submits successful create and navigates back to list', () => {
    cy.intercept('POST', '**/api/StorageArea', (req) => {
      // Basic payload assertions
      expect(req.body).to.have.property('storageId');
      expect(req.body).to.have.property('storageType');
      expect(req.body).to.have.property('capacity');
      expect(req.body).to.have.property('location');
      req.reply({ statusCode: 201, body: req.body });
    }).as('create');

    cy.visit(basePath);
    cy.wait('@getAll');
    cy.get('form', { timeout: 10000 }).should('exist');

    cy.get('input[formcontrolname="storageId"]').type('SA54321');
    // pick a type from select
    cy.get('[formcontrolname="storageType"]').then($el => {
      const tag = $el.prop('tagName');
      if (String(tag).toLowerCase() === 'select') {
        cy.wrap($el).select('Yard');
      } else {
        cy.wrap($el).type('Yard');
      }
    });
    cy.get('input[formcontrolname="location"]').type('Test Location');
    cy.get('input[formcontrolname="rows"]').clear().type('2');
    cy.get('input[formcontrolname="bays"]').clear().type('3');
    cy.get('input[formcontrolname="tiers"]').clear().type('4');

    cy.get('.resource-save-btn').click();

    cy.wait('@create');
    cy.location('pathname', { timeout: 10000 }).should('include', '/storage-areas/list');
  });

  it('shows server validation message when duplicate id is returned as error string', () => {
    cy.intercept('POST', '**/api/StorageArea', {
      statusCode: 400,
      body: "StorageId 'SA10000' already exists"
    }).as('createDup');

    cy.visit(basePath);
    cy.wait('@getAll');
    cy.get('form', { timeout: 10000 }).should('exist');

    cy.get('input[formcontrolname="storageId"]').type('SA10000');
    cy.get('[formcontrolname="storageType"]').then($el => {
      if (String($el.prop('tagName')).toLowerCase() === 'select') cy.wrap($el).select('Warehouse');
      else cy.wrap($el).type('Warehouse');
    });
    cy.get('input[formcontrolname="location"]').type('Dup Loc');
    cy.get('input[formcontrolname="rows"]').clear().type('1');
    cy.get('input[formcontrolname="bays"]').clear().type('1');
    cy.get('input[formcontrolname="tiers"]').clear().type('1');

    cy.get('.resource-save-btn').click();
    cy.wait('@createDup');

    cy.get('input[formcontrolname="storageId"]').parents('.row').within(() => {
      cy.contains('Storage ID SA10000 already exists.').should('exist');
    });
  });
});
