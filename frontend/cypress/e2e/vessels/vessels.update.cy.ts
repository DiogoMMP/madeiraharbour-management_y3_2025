// Vessels Update E2E tests

describe('Vessels - Update E2E', () => {
  const basePath = '/vessels/update';

  beforeEach(() => {
    // translations stub (wildcard to catch absolute/relative)
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '**/i18n/*.json', (req) => req.reply({ statusCode: 200, body: en }));
    });
    // auth wildcard (guards sometimes request absolute URL) — always Admin
    cy.intercept('GET', '**/api/me', { statusCode: 200, body: { id: 'E2E-ADMIN', role: 'Admin', roles: ['Admin'], name: 'Admin User' } }).as('getMe');
    // common stubs for vessel types and any dock lookups (used by validation logic)
    cy.intercept('GET', '**/api/VesselType', { statusCode: 200, body: [
      { vesselTypeName: 'TypeA', VesselTypeName: 'TypeA' },
      { vesselTypeName: 'TypeB', VesselTypeName: 'TypeB' },
      { vesselTypeName: 'TypeC', VesselTypeName: 'TypeC' },
      { vesselTypeName: 'TypeX', VesselTypeName: 'TypeX' }
    ] }).as('getVesselTypes');
    // generic dock lookups
    cy.intercept('GET', '**/api/Dock/*', (req) => {
      const id = decodeURIComponent(req.url.split('/').pop() || 'D1');
      req.reply({ statusCode: 200, body: { dockId: id, dockName: `Dock ${id}`, vesselTypes: ['TypeA','TypeB','TypeC'] } });
    }).as('getDockGeneric');
    // shipping agent (if form loads agent name/id)
    cy.intercept('GET', '**/api/ShippingAgent/*', { id: 'E2E-ADMIN', role: 'Admin', roles: ['Admin'], name: 'Admin User'}).as('getAgent');
  });

  it('loads existing vessel and shows disabled IMO; submits update preserving IMO', () => {
    const imo = '1234567';
    const sample = { imo: imo, vesselName: 'Alpha', vesselTypeName: 'TypeA', size: 55, dockId: null, shippingAgentId: 'OP1' };
    cy.intercept('GET', `**/api/Vessel/${imo}`, { statusCode: 200, body: sample }).as('getVessel');
    cy.intercept('PUT', `**/api/Vessel/Update_Vessel/${imo}`, (req) => {
      expect(req.body.imo).to.equal(imo);
      expect(req.body.vesselName).to.equal('Alpha Updated');
      expect(req.body.size).to.equal(100);
      req.reply({ statusCode: 200, body: req.body });
    }).as('updateVessel');

    cy.visit(`${basePath}/${imo}`);
    cy.wait(['@getMe','@getVessel', '@getVesselTypes']);

    cy.get('input[formcontrolname="imo"]').should('exist').and('have.value', imo).and('be.disabled');

    cy.get('input[formcontrolname="vesselName"]').should('exist').as('name');
    cy.get('@name').focus().should('be.visible');
    cy.get('@name').clear();
    cy.get('@name').type('Alpha Updated');

    cy.get('input[formcontrolname="size"]').should('exist').as('sizeCtrl');
    cy.get('@sizeCtrl').focus().clear().type('100');

    cy.contains('button', /Save|Salvar/i).click({ force: true });
    cy.wait('@updateVessel');
    cy.location('pathname', { timeout: 15000 }).should('include', '/vessels');
  });

  it('shows validation errors when required fields are empty on update', () => {
    const imo = '2222222';
    const sample = { imo: imo, vesselName: 'Beta', vesselTypeName: 'TypeB', size: 42 };
    cy.intercept('GET', `**/api/Vessel/${imo}`, { statusCode: 200, body: sample }).as('getVessel');
    cy.visit(`${basePath}/${imo}`);
    cy.wait(['@getMe','@getVessel', '@getVesselTypes']);

    // Clear the vessel name field
    cy.get('input[formcontrolname="vesselName"]').should('exist').focus().clear().blur();

    // Click save to trigger validation
    cy.contains('button', /Save|Salvar/i).click({ force: true });

    // Wait for validation to trigger, then check error message exists
    // The error div is inside the same .row div as the input
    cy.get('input[formcontrolname="vesselName"]').parents('.row').first().within(() => {
      cy.get('.error').should('exist');
    });
  });

  it('maps server validation errors from update to controls and displays global error', () => {
    const imo = '3333333';
    const sample = { imo: imo, vesselName: 'Gamma', vesselTypeName: 'TypeC', size: 10 };
    cy.intercept('GET', `**/api/Vessel/${imo}`, { statusCode: 200, body: sample }).as('getVessel');
    const serverBody = { errors: { imo: ['Invalid imo'], vesselName: ['Too short'] } };
    cy.intercept('PUT', `**/api/Vessel/Update_Vessel/${imo}`, (req) => req.reply({ statusCode: 400, body: serverBody })).as('updateFail');
    cy.visit(`${basePath}/${imo}`);
    cy.wait(['@getMe','@getVessel', '@getVesselTypes']);

    cy.get('input[formcontrolname="vesselName"]').should('exist').as('name3');
    cy.get('@name3').focus().clear().type('G');
    cy.contains('button', /Save|Salvar/i).click({ force: true });
    cy.wait('@updateFail');

    cy.get('.error', { timeout: 10000 }).should(($els) => {
      expect($els.text()).to.match(/Invalid|Too/);
    });
    cy.get('input[formcontrolname="vesselName"]').parents('.row').within(() => {
      cy.get('.error').should('exist').and('contain.text', 'Too short');
    });
  });

  it('does not allow changing dockId on update (dockId is readonly/disabled)', () => {
    const imo = '4444444';
    const sample = { imo: imo, vesselName: 'Delta', vesselTypeName: 'TypeA', size: 30, dockId: 'D1', shippingAgentId: 'OP2' };
    cy.intercept('GET', `**/api/Vessel/${imo}`, { statusCode: 200, body: sample }).as('getVessel');
    cy.visit(`${basePath}/${imo}`);
    cy.wait(['@getMe','@getVessel', '@getVesselTypes']);
    // assert existence, readonly attribute and disabled state separately to avoid subject mutation by chai-jquery
    cy.get('input[formcontrolname="dockId"]').should('exist');
    cy.get('input[formcontrolname="dockId"]').should('have.attr', 'readonly');
    cy.get('input[formcontrolname="dockId"]').should('be.disabled');
  });

  it('shows error and blocks submit when changing vesselType to one not supported by assigned dock', () => {
    const imo = '5555555';
    const sample = { imo: imo, vesselName: 'Epsilon', vesselTypeName: 'TypeA', size: 70, dockId: 'D1', shippingAgentId: 'OP3' };
    cy.intercept('GET', `**/api/Vessel/${imo}`, { statusCode: 200, body: sample }).as('getVessel');
    cy.intercept('GET', '**/api/Dock/D1', { statusCode: 200, body: { dockId: 'D1', dockName: 'Dock 1', vesselTypes: ['TypeA', 'TypeB'] } }).as('getDock');
    cy.visit(`${basePath}/${imo}`);
    cy.wait(['@getMe','@getVessel', '@getVesselTypes']);

    // The template renders vessel types as checkbox items with class 'checkbox-label' -> find the TypeX checkbox and click it
    cy.contains('.checkbox-label', 'TypeX').parents('.checkbox-item').within(() => {
      cy.get('input[type="checkbox"]').click({ force: true });
    });
    cy.wait('@getDock');
    let putCalled = 0;
    cy.intercept('PUT', `**/api/Vessel/Update_Vessel/${imo}`, (req) => { putCalled++; req.reply({ statusCode: 500 }); }).as('maybePut');
    cy.contains('button', /Save|Salvar/i).click({ force: true });
    cy.location('pathname', { timeout: 3000 }).should('include', `/vessels/update/${imo}`);
    cy.wrap(null).then(() => expect(putCalled).to.equal(0));
  });

  it('after successful update the list shows the updated vessel', () => {
    const imo = '6666666';
    const sample = { imo: imo, vesselName: 'Zeta', vesselTypeName: 'TypeA', size: 55, dockId: null, shippingAgentId: 'OP4' };
    cy.intercept('GET', `**/api/Vessel/${imo}`, { statusCode: 200, body: sample }).as('getVessel');
    cy.intercept('PUT', `**/api/Vessel/Update_Vessel/${imo}`, (req) => req.reply({ statusCode: 200, body: req.body })).as('updateVessel');
    cy.intercept('GET', '**/api/Vessel', { statusCode: 200, body: [ { imo: imo, vesselName: 'Zeta Updated', vesselTypeName: 'TypeA', size: 99, dockId: null, shippingAgentId: 'OP4' } ] }).as('getList');
    cy.visit(`${basePath}/${imo}`);
    cy.wait(['@getMe','@getVessel', '@getVesselTypes']);
    cy.get('input[formcontrolname="vesselName"]').should('exist').as('name4');
    cy.get('@name4').focus().clear().type('Zeta Updated');
    cy.get('input[formcontrolname="size"]').should('exist').as('size4');
    cy.get('@size4').focus().clear().type('99');
    cy.contains('button', /Save|Salvar/i).click({ force: true });
    cy.wait(['@updateVessel','@getList']);
    cy.location('pathname', { timeout: 10000 }).should('include', '/vessels');
    cy.contains('Zeta Updated').should('exist');
  });

  it('Cancel returns to the list and does not call update', () => {
    const imo = '7777777';
    const sample = { imo: imo, vesselName: 'Theta', vesselTypeName: 'TypeB', size: 88, dockId: null, shippingAgentId: 'OP5' };
    cy.intercept('GET', `**/api/Vessel/${imo}`, { statusCode: 200, body: sample }).as('getVessel');
    let putCalled = 0;
    cy.intercept('PUT', '**/api/Vessel/Update_Vessel/*', (req) => { putCalled++; req.reply({ statusCode: 500 }); }).as('put');
    cy.intercept('GET', '**/api/Vessel', { statusCode: 200, body: [] }).as('getList');
    cy.visit(`${basePath}/${imo}`);
    cy.wait(['@getMe','@getVessel', '@getVesselTypes']);
    cy.contains('button', /Cancel|Cancelar|Back|Voltar/i).click({ force: true });
    cy.wait('@getList');
    cy.location('pathname', { timeout: 5000 }).should('include', '/vessels');
    cy.wrap(null).then(() => expect(putCalled).to.equal(0));
  });
});
