// Cypress E2E tests for Vessels (list, register, update)

describe('Vessels E2E', () => {
  const basePath = '/vessels';

  beforeEach(() => {
    // stub translations
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '**/i18n/*.json', (req) => req.reply({ statusCode: 200, body: en }));
    });
    // stub auth/me (wildcard to catch absolute or relative)
    cy.intercept('GET', '**/api/me', { statusCode: 200, body: { id: 'E2E-ADMIN', role: 'Admin', name: 'Admin User' } });
  });

  it('loads vessel list and shows entries', () => {
    const sample = [
      { imo: '1234567', vesselName: 'Alpha', vesselTypeName: 'TypeA', dockId: null, shippingAgentId: 'OP1', size: 55 },
      { imo: '9999999', vesselName: 'Beta', vesselTypeName: 'TypeB', dockId: 'D00001', shippingAgentId: 'OP2', size: 88 }
    ];
    cy.intercept('GET', '/api/Vessel', { statusCode: 200, body: sample }).as('getVessels');

    cy.visit(basePath);
    cy.wait('@getVessels');

    cy.get('table').should('exist');
    cy.contains('td', '1234567').should('be.visible');
    cy.contains('td', 'Alpha').should('be.visible');
    cy.contains('td', '9999999').should('be.visible');
    cy.contains('td', 'Beta').should('be.visible');
  });

  it('filters list by IMO using backend when not found locally', () => {
    const sampleAll = [ { imo: '1111111', vesselName: 'LocalOne', vesselTypeName: 'TypeA', dockId: null, shippingAgentId: 'OP1', size: 10 } ];
    cy.intercept('GET', '/api/Vessel', { statusCode: 200, body: sampleAll }).as('getVessels');
    cy.intercept('GET', '/api/Vessel/9999999', { statusCode: 200, body: { imo: '9999999', vesselName: 'Remote', vesselTypeName: 'TypeX', dockId: null, shippingAgentId: 'OPX', size: 33 } }).as('getByImo');

    cy.visit(basePath);
    cy.wait('@getVessels');

    cy.get('input[aria-label="IMO filter"]').clear().type('9999999').blur();
    // component should call GET /api/Vessel/9999999
    cy.wait('@getByImo');
    cy.contains('td', '9999999').should('be.visible');
    cy.contains('td', 'Remote').should('be.visible');
  });

  it('filters list by name locally when available', () => {
    const sample = [
      { imo: '2000001', vesselName: 'Alpha One', vesselTypeName: 'TypeA', dockId: null, shippingAgentId: 'OP1', size: 20 },
      { imo: '2000002', vesselName: 'Zeta Two', vesselTypeName: 'TypeB', dockId: 'D00002', shippingAgentId: 'OP2', size: 30 }
    ];
    cy.intercept('GET', '/api/Vessel', { statusCode: 200, body: sample }).as('getVessels');

    cy.visit(basePath);
    cy.wait('@getVessels');

    cy.get('input[aria-label="Name filter"]').clear().type('Alpha').blur();
    // local filter should display only matching row
    cy.contains('td', 'Alpha One').should('be.visible');
    cy.contains('td', 'Zeta Two').should('not.exist');
  });

  it('filters by vessel type locally when cached', () => {
    const sample = [
      { imo: '3000001', vesselName: 'TypeA Vessel', vesselTypeName: 'TypeA', dockId: 'D01', shippingAgentId: 'OPX', size: 12 },
      { imo: '3000002', vesselName: 'TypeB Vessel', vesselTypeName: 'TypeB', dockId: 'D02', shippingAgentId: 'OPY', size: 24 }
    ];
    cy.intercept('GET', '/api/Vessel', { statusCode: 200, body: sample }).as('getVessels');

    cy.visit(basePath);
    cy.wait('@getVessels');

    cy.get('select[aria-label="Type filter"]').select('TypeA');
    cy.get('table').within(() => {
      cy.contains('td', 'TypeA Vessel').should('be.visible');
      cy.contains('td', 'TypeB Vessel').should('not.exist');
    });
  });

  it('filters by operator locally when cached', () => {
    const sample = [
      { imo: '3100001', vesselName: 'OpX Vessel', vesselTypeName: 'T1', dockId: 'D11', shippingAgentId: 'OPX', size: 14 },
      { imo: '3100002', vesselName: 'OpY Vessel', vesselTypeName: 'T2', dockId: 'D12', shippingAgentId: 'OPY', size: 26 }
    ];
    cy.intercept('GET', '/api/Vessel', { statusCode: 200, body: sample }).as('getVessels');

    cy.visit(basePath);
    cy.wait('@getVessels');

    cy.get('select[aria-label="Operator filter"]').select('OPX');
    cy.get('table').within(() => {
      cy.contains('td', 'OpX Vessel').should('be.visible');
      cy.contains('td', 'OpY Vessel').should('not.exist');
    });
  });

  it('filters by dock id locally when cached', () => {
    const sample = [
      { imo: '3200001', vesselName: 'DockD1', vesselTypeName: 'T1', dockId: 'D01', shippingAgentId: 'OP1', size: 7 },
      { imo: '3200002', vesselName: 'DockD2', vesselTypeName: 'T1', dockId: 'D02', shippingAgentId: 'OP1', size: 9 }
    ];
    cy.intercept('GET', '/api/Vessel', { statusCode: 200, body: sample }).as('getVessels');

    cy.visit(basePath);
    cy.wait('@getVessels');

    cy.get('select[aria-label="Dock filter"]').select('D01');
    cy.get('table').within(() => {
      cy.contains('td', 'DockD1').should('be.visible');
      cy.contains('td', 'DockD2').should('not.exist');
    });
  });

  it('clear filters button resets and shows all vessels', () => {
    const sample = [
      { imo: '4000001', vesselName: 'ClearOne', vesselTypeName: 'T1', dockId: null, shippingAgentId: 'OP1', size: 5 },
      { imo: '4000002', vesselName: 'ClearTwo', vesselTypeName: 'T2', dockId: 'D10', shippingAgentId: 'OP2', size: 6 }
    ];
    cy.intercept('GET', '/api/Vessel', { statusCode: 200, body: sample }).as('getVessels');

    cy.visit(basePath);
    cy.wait('@getVessels');

    // apply a filter
    cy.get('input[aria-label="Name filter"]').clear().type('ClearOne').blur();
    cy.contains('td', 'ClearOne').should('be.visible');

    // click clear
    // translations use 'Clear' (Camel) — use case-insensitive regex to be robust
    cy.contains('button', /clear/i).click();

    // now both entries visible
    cy.contains('td', 'ClearOne').should('be.visible');
    cy.contains('td', 'ClearTwo').should('be.visible');
  });

  it('clicking add button navigates to register page', () => {
    const sample = [ { imo: '5000001', vesselName: 'NavOne', vesselTypeName: 'T', dockId: null, shippingAgentId: 'OP', size: 1 } ];
    cy.intercept('GET', '/api/Vessel', { statusCode: 200, body: sample }).as('getVessels');

    cy.visit(basePath);
    cy.wait('@getVessels');

    cy.get('button.add-btn').click();
    cy.location('pathname', { timeout: 10000 }).should('include', '/vessels/register');
  });

  it('clicking edit navigates to update and shows vessel values', () => {
    const sample = [ { imo: '6000001', vesselName: 'EditMe', vesselTypeName: 'TE', dockId: 'D55', shippingAgentId: 'OP55', size: 77 } ];
    cy.intercept('GET', '/api/Vessel', { statusCode: 200, body: sample }).as('getVessels');
    cy.intercept('GET', `/api/Vessel/${sample[0].imo}`, { statusCode: 200, body: sample[0] }).as('getVessel');
    cy.intercept('GET', '/api/VesselType', { statusCode: 200, body: [{ VesselTypeName: 'TE' }] }).as('getVesselTypes');

    cy.visit(basePath);
    cy.wait('@getVessels');

    // click the edit button in the same row
    cy.contains('tr', '6000001').within(() => {
      cy.get('button.action-btn .label').click({ force: true });
    });

    // wait for navigation first (routerLink click should change location) then ensure the GET by IMO happened
    cy.location('pathname', { timeout: 10000 }).should('include', `/vessels/update/${sample[0].imo}`);
    cy.wait('@getVessel');
    cy.wait('@getVesselTypes');

    // update page should show the correct values in inputs (allow extra time)
    cy.get('input[formcontrolname="imo"]', { timeout: 10000 }).should('have.value', sample[0].imo).and('be.disabled');
    cy.get('input[formcontrolname="vesselName"]').should('have.value', sample[0].vesselName);
    cy.get('input[formcontrolname="size"]').should('have.value', String(sample[0].size));
  });

  // keep the register flow test (ensure endpoint matches backend Create_Vessel)
  it('can open register and create vessel (Create_Vessel endpoint)', () => {
    cy.intercept('GET', '/api/VesselType', { statusCode: 200, body: [ { name: 'TypeA' } ] }).as('getTypes');
    cy.visit(basePath + '/register');
    cy.wait('@getTypes');

    cy.get('input[formcontrolname="imo"]').clear().type('7777777');
    cy.get('input[formcontrolname="vesselName"]').clear().type('Cypress Vessel');
    // try select if available, otherwise skip – keep robust by setting shippingAgentId and size
    cy.get('input[formcontrolname="size"]').clear().type('100');
    cy.get('input[formcontrolname="shippingAgentId"]').clear().type('OP123');

    // select the vessel type returned by the mocked GET /api/VesselType
    // try to click a label containing the type text (works for radio buttons or labeled options)
    cy.contains('label', 'TypeA').click({ force: true });

    cy.intercept('POST', '/api/Vessel/Create_Vessel', (req) => {
      expect(req.body).to.have.property('imo', '7777777');
      expect(req.body).to.have.property('vesselName', 'Cypress Vessel');
      req.reply({ statusCode: 201, body: req.body });
    }).as('createVessel');

    cy.contains('button', 'Save').click({ force: true });
    cy.wait('@createVessel');
  });

  it('update uses Update_Vessel endpoint and preserves IMO on submit', () => {
    const imo = '8888888';
    const sample = { imo: imo, vesselName: 'PreserveIMO', vesselTypeName: 'T', dockId: null, shippingAgentId: 'OP', size: 10 };
    cy.intercept('GET', '/api/Vessel', { statusCode: 200, body: [sample] }).as('getVessels');
    cy.intercept('GET', `/api/Vessel/${imo}`, { statusCode: 200, body: sample }).as('getVessel');
    cy.intercept('GET', '/api/VesselType', { statusCode: 200, body: [{ VesselTypeName: 'T' }] }).as('getVesselTypes');

    cy.intercept('PUT', `/api/Vessel/Update_Vessel/${imo}`, (req) => {
      expect(req.body.imo).to.equal(imo);
      expect(req.body.vesselName).to.equal('PreserveIMO Updated');
      req.reply({ statusCode: 200, body: req.body });
    }).as('updateVessel');

    cy.visit(`${basePath}`);
    cy.wait('@getVessels');

    cy.contains('tr', imo).within(() => {
      cy.get('button.action-btn').click();
    });

    cy.wait('@getVessel');
    cy.wait('@getVesselTypes');
    cy.location('pathname', { timeout: 10000 }).should('include', `/vessels/update/${imo}`);

    cy.get('input[formcontrolname="vesselName"]').clear().type('PreserveIMO Updated');
    cy.contains('button', 'Save').click({ force: true });
    cy.wait('@updateVessel');
  });

});
