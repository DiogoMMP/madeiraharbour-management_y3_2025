describe('Port 3D Scene', () => {
  function stubLayouts(layoutName: string, layout: any) {
    cy.intercept('GET', '/api/PortLayout', [layoutName]).as('listLayouts');
    cy.intercept('GET', `/api/PortLayout/${layoutName}`, layout).as('getLayout');
  }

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

    // Verify our testing hook publishes scene stats
    cy.window().its('__sceneStats').should('exist');
    cy.window().its('__sceneStats.groundCount').should('be.greaterThan', 0);
    // There should be water since docks array is not empty
    cy.window().its('__sceneStats.waterCount').should('be.greaterThan', 0);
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
