// Vessels Update E2E tests

describe('Vessels - Update E2E', () => {
  const basePath = '/vessels/update';

  beforeEach(() => {
    // translations stub
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '/i18n/*.json', (req) => req.reply({ statusCode: 200, body: en }));
    });
    cy.intercept('GET', '/api/me', { statusCode: 200, body: { authenticated: false } });
  });

  it('loads existing vessel and shows disabled IMO; submits update preserving IMO', () => {
    const imo = '1234567';
    const sample = { imo: imo, vesselName: 'Alpha', vesselTypeName: 'TypeA', size: 55, dockId: null, shippingAgentId: 'OP1' };
    cy.intercept('GET', `/api/Vessel/${imo}`, { statusCode: 200, body: sample }).as('getVessel');

    // when update is called, ensure payload keeps original IMO and contains updated name/size
    cy.intercept('PUT', `/api/Vessel/Update_Vessel/${imo}`, (req) => {
      expect(req.body.imo).to.equal(imo);
      expect(req.body.vesselName).to.equal('Alpha Updated');
      expect(req.body.size).to.equal(100);
      req.reply({ statusCode: 200, body: req.body });
    }).as('updateVessel');

    cy.visit(`${basePath}/${imo}`);
    cy.wait('@getVessel');

    cy.get('input[formcontrolname="imo"]').should('have.value', imo).and('be.disabled');

    // try to override IMO in DOM (should be ignored by component when submitting)
    cy.get('input[formcontrolname="imo"]').invoke('val', '0000000');

    cy.get('input[formcontrolname="vesselName"]')
      .clear()
      .type('Alpha Updated');
    cy.get('input[formcontrolname="size"]').clear().type('100');

    cy.contains('button', 'Save').click({ force: true });

    cy.wait('@updateVessel');

    cy.location('pathname', { timeout: 15000 }).should('include', '/vessels');
  });

  it('shows validation errors when required fields are empty on update', () => {
    const imo = '2222222';
    const sample = { imo: imo, vesselName: 'Beta', vesselTypeName: 'TypeB', size: 42 };
    cy.intercept('GET', `/api/Vessel/${imo}`, { statusCode: 200, body: sample }).as('getVessel');

    cy.visit(`${basePath}/${imo}`);
    cy.wait('@getVessel');

    // clear required fields and submit
    cy.get('input[formcontrolname="vesselName"]').clear();
    cy.contains('button', 'Save').click({ force: true });

    cy.get('input[formcontrolname="vesselName"]').parents('.row').within(() => {
      cy.get('.error').should('exist');
    });
  });

  it('maps server validation errors from update to controls and displays global error', () => {
    const imo = '3333333';
    const sample = { imo: imo, vesselName: 'Gamma', vesselTypeName: 'TypeC', size: 10 };
    cy.intercept('GET', `/api/Vessel/${imo}`, { statusCode: 200, body: sample }).as('getVessel');

    const serverBody = { errors: { imo: ['Invalid imo'], vesselName: ['Too short'] } };
    cy.intercept('PUT', `/api/Vessel/Update_Vessel/${imo}`, (req) => {
      req.reply({ statusCode: 400, body: serverBody });
    }).as('updateFail');

    cy.visit(`${basePath}/${imo}`);
    cy.wait('@getVessel');

    cy.get('input[formcontrolname="vesselName"]').clear().type('G');
    cy.contains('button', 'Save').click({ force: true });

    cy.wait('@updateFail');

    // Accept either 'Invalid' or 'Too' in any .error element's text
    cy.get('.error', { timeout: 10000 }).should(($els) => {
      const txt = $els.text();
      // ensure at least one of the expected keywords appears in the aggregated text
      expect(txt).to.match(/Invalid|Too/);
    });

    cy.get('input[formcontrolname="vesselName"]').parents('.row').within(() => {
      cy.get('.error').should('exist').and('contain.text', 'Too short');
    });
  });

  it('does not allow changing dockId on update (dockId is readonly/disabled)', () => {
    const imo = '4444444';
    const sample = { imo: imo, vesselName: 'Delta', vesselTypeName: 'TypeA', size: 30, dockId: 'D1', shippingAgentId: 'OP2' };
    cy.intercept('GET', `/api/Vessel/${imo}`, { statusCode: 200, body: sample }).as('getVessel');

    cy.visit(`${basePath}/${imo}`);
    cy.wait('@getVessel');

    // dockId input should be readonly and disabled (component disables control and template uses readonly)
    cy.get('input[formcontrolname="dockId"]').should('exist').and('have.attr', 'readonly');
    cy.get('input[formcontrolname="dockId"]').should('be.disabled');
  });

  it('shows error and blocks submit when changing vesselType to one not supported by assigned dock', () => {
    const imo = '5555555';
    // vessel initially assigned to dock D1 with TypeA
    const sample = { imo: imo, vesselName: 'Epsilon', vesselTypeName: 'TypeA', size: 70, dockId: 'D1', shippingAgentId: 'OP3' };
    cy.intercept('GET', `/api/Vessel/${imo}`, { statusCode: 200, body: sample }).as('getVessel');

    // stub dock D1 to only support TypeA and TypeB
    cy.intercept('GET', '/api/Dock/D1', { statusCode: 200, body: { dockId: 'D1', dockName: 'Dock 1', vesselTypes: ['TypeA', 'TypeB'] } }).as('getDock');

    // make available vessel types (includes an unsupported TypeX)
    cy.intercept('GET', '/api/VesselType', { statusCode: 200, body: [ { VesselTypeName: 'TypeA' }, { VesselTypeName: 'TypeB' }, { VesselTypeName: 'TypeX' } ] }).as('getVesselTypes');

    cy.visit(`${basePath}/${imo}`);
    cy.wait('@getVessel');
    cy.wait('@getVesselTypes');

    // select an unsupported type (TypeX)
    cy.contains('.radio-label', 'TypeX').parents('.radio-item').within(() => {
      cy.get('input.vessel-type-radio').click({ force: true });
    });

    // wait for the component to query the dock (validation) after changing the type
    cy.wait('@getDock');

    // ensure validation was attempted (dock call happened)
    cy.get('@getDock');

    // Track whether an update PUT happens (it should not when validation fails)
    let putCalled = 0;
    cy.intercept('PUT', `/api/Vessel/Update_Vessel/${imo}`, (req) => { putCalled++; req.reply({ statusCode: 500 }); }).as('maybePut');

    // attempt to save; the component should block submit (we remain on the update page)
    cy.contains('button', 'Save').click({ force: true });

    // small wait to allow any potential navigation (should not happen)
    cy.location('pathname', { timeout: 2000 }).should('include', `/vessels/update/${imo}`);

    // assert the PUT was not called
    cy.wrap(null).then(() => { expect(putCalled).to.equal(0); });
  });

  it('after successful update the list shows the updated vessel', () => {
    const imo = '6666666';
    const sample = { imo: imo, vesselName: 'Zeta', vesselTypeName: 'TypeA', size: 55, dockId: null, shippingAgentId: 'OP4' };
    cy.intercept('GET', `/api/Vessel/${imo}`, { statusCode: 200, body: sample }).as('getVessel');

    // respond to update with the payload (success)
    cy.intercept('PUT', `/api/Vessel/Update_Vessel/${imo}`, (req) => {
      // reply with the updated payload
      req.reply({ statusCode: 200, body: req.body });
    }).as('updateVessel');

    // stub the list endpoint so that when the page navigates to /vessels the updated item appears
    cy.intercept('GET', '/api/Vessel', (req) => {
      req.reply({ statusCode: 200, body: [ { imo: imo, vesselName: 'Zeta Updated', vesselTypeName: 'TypeA', size: 99, dockId: null, shippingAgentId: 'OP4' } ] });
    }).as('getList');

    cy.visit(`${basePath}/${imo}`);
    cy.wait('@getVessel');

    cy.get('input[formcontrolname="vesselName"]').clear().type('Zeta Updated');
    cy.get('input[formcontrolname="size"]').clear().type('99');

    cy.contains('button', 'Save').click({ force: true });

    cy.wait('@updateVessel');
    cy.wait('@getList');

    cy.location('pathname', { timeout: 10000 }).should('include', '/vessels');
    cy.contains('Zeta Updated').should('exist');
  });

  it('Cancel returns to the list and does not call update', () => {
    const imo = '7777777';
    const sample = { imo: imo, vesselName: 'Theta', vesselTypeName: 'TypeB', size: 88, dockId: null, shippingAgentId: 'OP5' };
    cy.intercept('GET', `/api/Vessel/${imo}`, { statusCode: 200, body: sample }).as('getVessel');

    // track whether a PUT happens
    let putCalled = 0;
    cy.intercept('PUT', '/api/Vessel/Update_Vessel/*', (req) => { putCalled++; req.reply({ statusCode: 500 }); }).as('put');

    // stub list endpoint to allow navigation back to list
    cy.intercept('GET', '/api/Vessel', { statusCode: 200, body: [] }).as('getList');

    cy.visit(`${basePath}/${imo}`);
    cy.wait('@getVessel');

    // click Cancel and ensure we end on the list page
    cy.contains('button', 'Cancel').click({ force: true });

    cy.wait('@getList');
    cy.location('pathname', { timeout: 5000 }).should('include', '/vessels');

    // assert the update PUT was not called
    cy.wrap(null).then(() => { expect(putCalled).to.equal(0); });
  });
});
