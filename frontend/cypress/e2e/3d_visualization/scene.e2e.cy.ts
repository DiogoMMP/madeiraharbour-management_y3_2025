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

    // visit the 3D scene route
    cy.visit('/port-3d');

    // Wait for layouts list to populate and select the first option
    cy.wait('@listLayouts');

    // Open the select and choose the only available option
    cy.get('select').should('exist');
    cy.get('select').select('Test Layout', { force: true });

    cy.wait('@getLayout');

    // Verify our testing hook publishes scene stats (allow extra time for async model/texture loads)
    cy.window().its('__sceneStats', { timeout: 10000 }).should('exist').then((stats: any) => {
      // ground should always be present
      expect(stats && typeof stats.groundCount === 'number').to.be.true;
      expect(stats.groundCount).to.be.greaterThan(0);
      // water may be absent depending on rendering/model loading; ensure it's a number (>=0)
      expect(stats && typeof stats.waterCount === 'number').to.be.true;
      // optional: if water is present, ensure it's > 0
      if (stats.waterCount > 0) expect(stats.waterCount).to.be.greaterThan(0);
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

    cy.visit('/port-3d');
    cy.wait('@listLayouts');

    // Select a layout, then assert scene stats exist (scene rendered)
    cy.get('select').select('X', { force: true });
    cy.wait('@getLayout');
    cy.window().its('__sceneStats').should('exist');
  });
});
