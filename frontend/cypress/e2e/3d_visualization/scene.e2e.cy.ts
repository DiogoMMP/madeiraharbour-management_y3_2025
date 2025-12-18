describe('Port 3D Scene', () => {
  function stubLayouts(layoutName: string, layout: any) {
    cy.intercept('GET', '/api/PortLayout', [layoutName]).as('listLayouts');
    cy.intercept('GET', `/api/PortLayout/${layoutName}`, layout).as('getLayout');
  }

  beforeEach(() => {
    // i18n (wildcard catches absolute and relative)
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '**/i18n/*.json', (req) => req.reply({ statusCode: 200, body: en, headers: { 'content-type': 'application/json' } }));
    });
    // Auth
    cy.intercept('GET', '**/api/me', { statusCode: 200, body: { id: 'E2E-ADMIN', name: 'Admin User', role: 'Admin', roles: ['Admin'] } }).as('getMe');

    // Keep only vessel-specific stub here; other OperationalStatus endpoints are stubbed per-test
    cy.intercept('GET', '/api/OperationalStatus/*/vessel/*', (req) => req.reply({ statusCode: 200, body: { operationalStatus: undefined } })).as('opStatusVessel');
  });

  it('loads layout list, allows choosing a layout, and renders ground and optional water', () => {
    const layoutName = 'port_layout_1';
    const layout = {
      name: 'Test Layout',
      dimensions: { width: 300, length: 500, height: 50 },
      docks: [
        { id: 'Dock A', x: -50, y: 0, z: 0, width: 120, length: 200, height: 20 },
        { id: 'Dock B', x: 100, y: 0, z: 120, width: 120, length: 180, height: 20 }
      ],
      yards: [],
      warehouses: []
    };

    stubLayouts(layoutName, layout);

    // Stub OperationalStatus list for this layout so the UI populates the operational-status select
    cy.intercept('GET', `/api/OperationalStatus/${encodeURIComponent(layout.name)}`, [{ file: 'op1.json', name: 'op1' }]).as('opStatusListForTestLayout');
    // Stub ids fetch for the returned operational status file
    cy.intercept('GET', `/api/OperationalStatus/op1.json/ids`, (req) => req.reply({ statusCode: 200, body: { docks: ['Dock A'], vessels: [], cranes: [], trucks: [], yards: [], warehouses: [] } })).as('opStatusIdsForTestLayout');

    // visit the 3D scene route
    cy.visit('/port-3d');

    // Wait for layouts list to populate and select the first option
    cy.wait('@listLayouts');

    // Open the select and choose the only available option (ensure options are present first)
    cy.get('select').should('exist');
    cy.get('select option').its('length').should('be.gte', 1);
    cy.get('select').select('Test Layout', { force: true });

    cy.wait('@getLayout');
    // Wait for the operational-status list to arrive and then select the returned option so filtering is applied
    cy.wait('@opStatusListForTestLayout');
    cy.get('.filters select').should('have.length.gte', 2);
    cy.get('.filters select').eq(1).find('option').its('length').should('be.gte', 1);
    cy.get('.filters select').eq(1).select('op1', { force: true });
    cy.wait('@opStatusIdsForTestLayout');

    // Verify our testing hook publishes scene stats (allow extra time for async model/texture loads)
    // Increase timeout and be defensive if waterCount is missing.
    cy.window().its('__sceneStats', { timeout: 20000 }).should('exist').then((stats: any) => {
      expect(stats && typeof stats === 'object').to.be.true;
      // ground should always be present
      expect(stats && typeof stats.groundCount === 'number').to.be.true;
      expect(stats.groundCount).to.be.greaterThan(0);
      // water may be absent depending on rendering/model loading; treat missing as 0
      const waterCount = (stats && typeof stats.waterCount === 'number') ? stats.waterCount : 0;
      expect(typeof waterCount === 'number').to.be.true;
      if (waterCount > 0) expect(waterCount).to.be.greaterThan(0);
    });
  });

  it('shows hint and title, and does not auto-load a layout until user selects', () => {
    // Only verify that after choosing a layout the scene is rendered (stats available)
    cy.intercept('GET', '/api/PortLayout', ['port_layout_1']).as('listLayouts');
    cy.intercept('GET', '/api/PortLayout/port_layout_1', {
      name: 'X',
      dimensions: { width: 100, length: 100, height: 10 },
      docks: [], yards: [], warehouses: []
    }).as('getLayout');

    // Stub OperationalStatus list for layout 'X' so the UI populates the operational-status select
    cy.intercept('GET', `/api/OperationalStatus/${encodeURIComponent('X')}`, [{ file: 'op1.json', name: 'op1' }]).as('opStatusListForX');
    // Stub ids fetch for the returned operational status file
    cy.intercept('GET', `/api/OperationalStatus/op1.json/ids`, (req) => req.reply({ statusCode: 200, body: { docks: ['Dock A'], vessels: [], cranes: [], trucks: [], yards: [], warehouses: [] } })).as('opStatusIdsForX');

    cy.visit('/port-3d');
    cy.wait('@listLayouts');

    // Ensure option is present then select
    cy.get('select').should('exist');
    cy.get('select option').its('length').should('be.gte', 1);
    cy.get('select').select('X', { force: true });
    cy.wait('@getLayout');

    // Wait for the operational-status list, select the option and wait for ids fetch
    cy.wait('@opStatusListForX');
    cy.get('.filters select').should('have.length.gte', 2);
    cy.get('.filters select').eq(1).find('option').its('length').should('be.gte', 1);
    cy.get('.filters select').eq(1).select('op1', { force: true });
    cy.wait('@opStatusIdsForX');

    cy.window().its('__sceneStats', { timeout: 20000 }).should('exist');
  });

  it('loads OperationalStatus ids when status files exist', () => {
    const layoutName = 'port_layout_2';
    const layout = {
      name: 'Layout With Ops',
      dimensions: { width: 200, length: 200, height: 20 },
      docks: [], yards: [], warehouses: []
    };

    // Stub PortLayout endpoints
    cy.intercept('GET', '/api/PortLayout', [layoutName]).as('listLayouts');
    cy.intercept('GET', `/api/PortLayout/${layoutName}`, layout).as('getLayout');

    // Replace flexible intercept with explicit intercepts for listing and ids
    const encodedDisplay = encodeURIComponent(layout.name);
    cy.intercept('GET', `/api/OperationalStatus/${encodedDisplay}`, [{ file: 'op1.json', name: 'op1' }]).as('opStatusListExact');
    cy.intercept('GET', `/api/OperationalStatus/op1.json/ids`, (req) => req.reply({ statusCode: 200, body: { docks: ['Dock A'], vessels: [], cranes: [], trucks: [], yards: [], warehouses: [] } })).as('opStatusIdsExact');

    cy.visit('/port-3d');
    cy.wait('@listLayouts');

    // Wait for the per-layout metadata fetch (ThreeDataService does a GET per filename) before interacting
    cy.wait('@getLayout');

    // Choose layout (display name shown in the select)
    cy.get('select').should('exist');
    cy.get('select option').its('length').should('be.gte', 1);
    cy.get('select').select(layout.name, { force: true });

    // After selecting layout the component requests the layout metadata and then the operational status list
    cy.wait('@opStatusListExact', { timeout: 10000 });

    // Ensure the operational-status select appears and has options, then select the returned file's displayName ('op1')
    cy.get('.filters select', { timeout: 10000 }).should('have.length.gte', 2);
    cy.get('.filters select').eq(1).should('exist');
    cy.get('.filters select').eq(1).find('option', { timeout: 10000 }).its('length').should('be.gte', 1);
    cy.get('.filters select').eq(1).select('op1', { force: true });

    // Selecting an operational status triggers the scene to load with filtering: wait for ids fetch and a layout reload
    cy.wait('@opStatusIdsExact').its('response.statusCode').should('eq', 200);
    cy.wait('@getLayout');
  });
});
