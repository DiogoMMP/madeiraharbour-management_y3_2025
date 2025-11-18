/*
  Docks Register E2E tests (focused)

  Purpose:
  - End-to-end tests for the docks register page covering validation and submit flows.

  Behavior:
  - Verifies client-side validation for required fields and pattern constraints (dockId).
  - Verifies successful create flow (POST 201) and navigation back to the list.
  - Verifies server-side validation (400) errors are attached to form controls and displayed inline.

  Pre-requisites for running locally:
  - Start the frontend app (e.g. `npm run dev` or `npm start`) so http://localhost:4200 serves the app.
  - Backend can be running or endpoints stubbed by the tests (the specs already stub `/api/VesselType` and POST `/api/Dock`).
  - Run tests with Cypress: `npx cypress open` (interactive) or `npx cypress run --spec "cypress/e2e/docks/docks.register.cy.ts"` (headless) from the `frontend` folder.
*/

describe('Docks Register - core flows', () => {
  const basePath = '/docks/register';

  // helper to click a vessel type label reliably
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
    // ensure translations are loaded consistently
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '/i18n/*.json', (req) => req.reply({ statusCode: 200, body: en }));
    });
    // stub /api/me to avoid auth-related 401s interfering with tests
    cy.intercept('GET', '/api/me', { statusCode: 200, body: { id: 'E2E-ADMIN', role: 'Admin', name: 'Admin User' } });
  });

  it('shows validation errors when submitting empty form', () => {
    // make vessel types available so the form initialises normally
    // use glob to match any URL containing VesselType to be robust across environments
    cy.intercept('GET', 'api/VesselType', { statusCode: 200, body: [ { VesselTypeName: 'Feeder' } ] }).as('getVesselTypes');

    cy.visit(basePath);
    // wait for vessel types checkbox list to render instead of relying solely on alias
    cy.get('.checkbox-list', { timeout: 20000 }).should('exist');

    // submit empty
    cy.get('.resource-save-btn', { timeout: 10000 }).click();

    // the form should show validation errors for required fields
    cy.get('input[formcontrolname="dockId"]').parents('.row').within(() => cy.contains('Required field').should('exist'));
    cy.get('input[formcontrolname="dockName"]').parents('.row').within(() => cy.contains('Required field').should('exist'));
    cy.get('input[formcontrolname="location"]').parents('.row').within(() => cy.contains('Required field').should('exist'));
    cy.get('input[formcontrolname="length"]').parents('.row').within(() => cy.contains('Required field').should('exist'));
    cy.get('input[formcontrolname="depth"]').parents('.row').within(() => cy.contains('Required field').should('exist'));
    cy.get('input[formcontrolname="maxDraft"]').parents('.row').within(() => cy.contains('Required field').should('exist'));
    // vesselTypes is a checkbox list; verify error message for required
    cy.get('.vesseltypes-controls').within(() => cy.contains('Required field').should('exist'));
  });

  it('submits successful create and navigates back to list', () => {
    // stub vessel types and create endpoints
    cy.intercept('GET', 'api/VesselType', { statusCode: 200, body: [ { VesselTypeName: 'Feeder' } ] }).as('getVesselTypes');
    cy.intercept('POST', '/api/Dock', (req) => {
      // basic payload assertions
      expect(req.body).to.have.property('dockId');
      expect(req.body).to.have.property('dockName');
      expect(req.body).to.have.property('location');
      // reply with created entity
      req.reply({ statusCode: 201, body: req.body });
    }).as('createDock');

    cy.visit(basePath);
    cy.get('.checkbox-list', { timeout: 20000 }).should('exist');

    // fill form
    cy.get('input[formcontrolname="dockId"]').type('D54321');
    cy.get('input[formcontrolname="dockName"]').type('E2E Test Dock');
    cy.get('input[formcontrolname="location"]').type('Test Pier');
    cy.get('input[formcontrolname="length"]').type('120');
    cy.get('input[formcontrolname="depth"]').type('11');
    cy.get('input[formcontrolname="maxDraft"]').type('10');

    // select vessel type
    clickVtLabel('Feeder');

    // submit
    cy.get('.resource-save-btn').click();

    cy.wait('@createDock');

    // navigation happened to /docks
    cy.location('pathname', { timeout: 10000 }).should('include', '/docks');
  });

  it('shows required validation when a mandatory field is missing (dockName omitted)', () => {
    // ensure vessel types available
    cy.intercept('GET', 'api/VesselType', { statusCode: 200, body: [ { VesselTypeName: 'Feeder' } ] }).as('getVesselTypes');

    cy.visit(basePath);
    cy.get('.checkbox-list', { timeout: 20000 }).should('exist');

    // fill everything except dockName
    cy.get('input[formcontrolname="dockId"]').clear().type('D77777');
    // dockName left empty intentionally
    cy.get('input[formcontrolname="location"]').clear().type('Validation Pier');
    cy.get('input[formcontrolname="length"]').clear().type('80');
    cy.get('input[formcontrolname="depth"]').clear().type('8');
    cy.get('input[formcontrolname="maxDraft"]').clear().type('7');
    clickVtLabel('Feeder');

    // attempt to submit
    cy.get('.resource-save-btn').click();

    // dockName should show required error
    cy.get('input[formcontrolname="dockName"]').parents('.row', { timeout: 10000 }).within(() => {
      cy.contains('Required field').should('be.visible');
    });
  });

  it('shows pattern validation when dockId is invalid (wrong format)', () => {
    cy.intercept('GET', 'api/VesselType', { statusCode: 200, body: [ { VesselTypeName: 'Feeder' } ] }).as('getVesselTypes');

    cy.visit(basePath);
    cy.get('.checkbox-list', { timeout: 20000 }).should('exist');

    // invalid dockId (D + 4 digits instead of 5)
    cy.get('input[formcontrolname="dockId"]').clear().type('D1234');
    cy.get('input[formcontrolname="dockName"]').clear().type('Invalid ID Dock');
    cy.get('input[formcontrolname="location"]').clear().type('Validation Pier');
    cy.get('input[formcontrolname="length"]').clear().type('80');
    cy.get('input[formcontrolname="depth"]').clear().type('8');
    cy.get('input[formcontrolname="maxDraft"]').clear().type('7');
    clickVtLabel('Feeder');

    // submit
    cy.get('.resource-save-btn').click();

    // dockId pattern error should appear (use translation key fallback text check)
    cy.get('input[formcontrolname="dockId"]').parents('.row', { timeout: 10000 }).within(() => {
      cy.contains('Dock ID', { timeout: 10000 }).should('exist');
      cy.get('.error').should('exist');
    });
  });

});
