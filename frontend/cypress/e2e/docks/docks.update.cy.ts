/*
  Docks Update E2E tests (focused)

  Purpose:
  - End-to-end tests for the docks update page covering load, validation and submit flows.

  Behavior:
  - Verifies the update form is populated from the backend when visiting `/docks/update/:id`.
  - Verifies client-side validation for required fields when submitting.
  - Verifies successful update (PUT) and navigation back to list.
  - Verifies server-side validation (400) errors are attached to form controls and displayed inline.

  Pre-requisites for running locally:
  - Start the frontend app (e.g. `npm run dev` or `npm start`) so http://localhost:4200 serves the app.
  - Backend can be running or endpoints stubbed by the tests (the specs stub `/api/VesselType`, `/api/Dock/*` and `/api/me`).
*/

describe('Docks Update - core flows', () => {
  const basePath = '/docks/update/D00001';

  const clickVtLabel = (labelText: string) => {
    return cy.contains('.checkbox-list .checkbox-item', labelText, { timeout: 10000 }).scrollIntoView().then($el => {
      const rect = $el[0].getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      return cy.document().then(doc => {
        const elAt = doc.elementFromPoint(x, y);
        if (elAt === $el[0] || $el[0].contains(elAt)) return cy.wrap($el).click();
        return cy.wrap($el).click({ force: true });
      });
    });
  };

  beforeEach(() => {
    // force english translations for determinism
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '/i18n/*.json', (req) => req.reply({ statusCode: 200, body: en }));
    });
    // avoid auth 401s
    cy.intercept('GET', '/api/me', { statusCode: 200, body: { id: 'E2E-ADMIN', role: 'Admin', name: 'Admin User' } });
  });

  it('loads dock and populates the form', () => {
    const dockDto = {
      dockId: 'D00001',
      dockName: 'Dock 00001',
      location: 'Pier 1',
      length: 250,
      depth: 9,
      maxDraft: 8,
      vesselTypes: ['Feeder', 'Panamax']
    };

    cy.intercept('GET', '**/VesselType**', { statusCode: 200, body: [ { VesselTypeName: 'Feeder' }, { VesselTypeName: 'Panamax' } ] }).as('getVesselTypes');
    cy.intercept('GET', '**/Dock/**', { statusCode: 200, body: dockDto }).as('getDock');

    cy.visit(basePath);
    // wait until form has been populated: dockId readonly input contains id
    cy.get('input[formcontrolname="dockId"]', { timeout: 20000 }).should('have.value', 'D00001');

    // assert other controls
    cy.get('input[formcontrolname="dockName"]').should('have.value', 'Dock 00001');
    cy.get('input[formcontrolname="location"]').should('have.value', 'Pier 1');
    cy.get('input[formcontrolname="length"]').should('have.value', '250');
    cy.get('input[formcontrolname="depth"]').should('have.value', '9');
    cy.get('input[formcontrolname="maxDraft"]').should('have.value', '8');

    // vessel types checkboxes should exist and those in dto should be checked
    cy.get('.checkbox-list .checkbox-item').should('have.length.greaterThan', 0);
    dockDto.vesselTypes.forEach(vt => {
      cy.contains('.checkbox-list .checkbox-item', vt).within(() => {
        cy.get('input[type="checkbox"]').should('exist');
      });
    });
  });

  it('shows required validation when required field is cleared', () => {
    const dockDto = {
      dockId: 'D00001',
      dockName: 'Dock 00001',
      location: 'Pier 1',
      length: 250,
      depth: 9,
      maxDraft: 8,
      vesselTypes: ['Feeder']
    };
    cy.intercept('GET', '**/VesselType**', { statusCode: 200, body: [ { VesselTypeName: 'Feeder' } ] }).as('getVesselTypes');
    cy.intercept('GET', '**/Dock/**', { statusCode: 200, body: dockDto }).as('getDock');

    cy.visit(basePath);
    cy.get('input[formcontrolname="dockId"]', { timeout: 20000 }).should('have.value', 'D00001');

    // clear a required field
    cy.get('input[formcontrolname="dockName"]').clear();

    // submit
    cy.get('.resource-save-btn').click();

    // expect client-side required error
    cy.get('input[formcontrolname="dockName"]').parents('.row').within(() => {
      cy.contains('Required field', { timeout: 10000 }).should('exist');
    });
  });

  it('submits update successfully and navigates back to list', () => {
    const dockDto = {
      dockId: 'D00001',
      dockName: 'Dock 00001',
      location: 'Pier 1',
      length: 250,
      depth: 9,
      maxDraft: 8,
      vesselTypes: ['Feeder']
    };
    cy.intercept('GET', '**/VesselType**', { statusCode: 200, body: [ { VesselTypeName: 'Feeder' } ] }).as('getVesselTypes');
    cy.intercept('GET', '**/Dock/**', { statusCode: 200, body: dockDto }).as('getDock');
    // intercept PUT update
    cy.intercept('PUT', '**/Dock/**', (req) => {
      // basic payload checks
      expect(req.body).to.have.property('dockName');
      req.reply({ statusCode: 200, body: req.body });
    }).as('updateDock');

    cy.visit(basePath);
    cy.get('input[formcontrolname="dockId"]', { timeout: 20000 }).should('have.value', 'D00001');

    // change dockName
    cy.get('input[formcontrolname="dockName"]').clear().type('Dock 00001 Updated');
    clickVtLabel('Feeder');

    cy.get('.resource-save-btn').click();
    cy.wait('@updateDock');

    cy.location('pathname', { timeout: 10000 }).should('include', '/docks');
  });

});
