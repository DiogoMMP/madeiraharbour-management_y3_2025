/*
  VVE Update Operations E2E tests

  Purpose:
  - End-to-end tests for the Vessel Visit Execution (VVE) update-operations page.

  Behavior:
  - Tests page load and display of VVE details.
  - Tests operations table display.
  - Tests button states based on operations.
  - Tests navigation elements.
  - Tests plan selection dropdown.
  - Tests conflict display.
  - Tests incident display.
*/

describe('VVE Update Operations flow', () => {
  const baseUrl = '/vessel-visit-executions/update-operations';

  // Sample docks
  const sampleDocks = [
    { dockId: 'D00001', name: 'Dock One' },
    { dockId: 'D00002', name: 'Dock Two' },
    { dockId: 'D00003', name: 'Dock Three' }
  ];

  // Sample operation plans
  const samplePlans = [
    {
      id: 'PLAN001',
      planId: 'PLAN001',
      domainId: 'PLAN001',
      name: 'Standard Loading Plan',
      vesselIMO: '1234567',
      operations: [
        { operationType: 'Loading', startISO: '2025-12-27T09:00:00Z', endISO: '2025-12-27T11:00:00Z', dockId: 'D00001' }
      ]
    },
    {
      id: 'PLAN002',
      planId: 'PLAN002',
      domainId: 'PLAN002',
      name: 'Fast Unloading Plan',
      vesselIMO: '1234567',
      operations: [
        { operationType: 'Unloading', startISO: '2025-12-27T10:00:00Z', endISO: '2025-12-27T12:00:00Z', dockId: 'D00002' }
      ]
    }
  ];

  // Sample incidents
  const sampleIncidents = [
    {
      id: 'INC001',
      type: 'Minor',
      startTime: '2025-12-27T10:00:00Z',
      endTime: '2025-12-27T10:30:00Z',
      description: 'Equipment malfunction - crane delay'
    }
  ];

  beforeEach(() => {
    // Stub docks
    cy.intercept('GET', '/api/Dock', { statusCode: 200, body: sampleDocks }).as('getDocks');

    // Stub incidents - default empty
    cy.intercept('GET', '**/oem-api/incidents/status*', { statusCode: 200, body: [] }).as('getIncidents');

    // Stub operation plans - daterange endpoint
    cy.intercept('GET', '**/oem-api/operationplans/vvn/*/daterange*', { statusCode: 200, body: samplePlans }).as('getPlansByDate');

    // Stub operation plans - by VVN IMO
    cy.intercept('GET', '**/oem-api/operationplans/vvn/*', { statusCode: 200, body: samplePlans }).as('getPlans');

    // Stub all operation plans fallback
    cy.intercept('GET', '**/oem-api/operationplans', { statusCode: 200, body: samplePlans }).as('getAllPlans');

    // Stub physical resources
    cy.intercept('GET', '**/api/PhysicalResource/**', { statusCode: 200, body: [] }).as('getCranes');

    // Stub staff
    cy.intercept('GET', '**/api/Staff/**', { statusCode: 200, body: [] }).as('getStaff');

    // Stub complementary tasks - default empty
    cy.intercept('GET', '**/oem-api/complementary-tasks**', { statusCode: 200, body: [] }).as('getTasks');

    // Stub all VVEs list
    cy.intercept('GET', /\/oem-api\/vessel-visit-executions$/, { statusCode: 200, body: { data: [] } }).as('getAllVves');
  });

  // ============================================
  // Page Load and Display Tests
  // ============================================

  it('loads the update-operations page and displays VVE details', () => {
    const vveId = '2025-APRAM-VVE000001';

    cy.intercept('GET', `/oem-api/vessel-visit-executions/${vveId}`, {
      statusCode: 200,
      body: {
        vveId,
        vvnId: 'VVN-001',
        vesselIMO: '1234567',
        arrivalTime: '2025-12-27T08:00:00Z',
        userId: 'operator-1',
        status: 'InProgress',
        dockId: 'D00001',
        operations: []
      }
    }).as('getVve');

    cy.visit(`${baseUrl}/${vveId}`);
    cy.wait(['@getVve', '@getDocks']);

    // Page should display VVE details
    cy.contains('1234567').should('be.visible');
    cy.contains(vveId).should('be.visible');
    cy.get('#plan-select').should('exist');
  });

  it('displays page title heading', () => {
    const vveId = '2025-APRAM-VVE000006';

    cy.intercept('GET', `/oem-api/vessel-visit-executions/${vveId}`, {
      statusCode: 200,
      body: {
        vveId,
        vvnId: 'VVN-001',
        vesselIMO: '1234567',
        arrivalTime: '2025-12-27T08:00:00Z',
        userId: 'operator-1',
        status: 'InProgress',
        dockId: 'D00001',
        operations: []
      }
    }).as('getVve');

    cy.visit(`${baseUrl}/${vveId}`);
    cy.wait(['@getVve', '@getDocks']);

    // Page should have h1 heading
    cy.get('h1').should('be.visible');
  });

  // ============================================
  // Operations Table Tests
  // ============================================

  it('loads VVE with existing operations and displays them in table', () => {
    const vveId = '2025-APRAM-VVE000002';

    cy.intercept('GET', `/oem-api/vessel-visit-executions/${vveId}`, {
      statusCode: 200,
      body: {
        vveId,
        vvnId: 'VVN-001',
        vesselIMO: '1234567',
        arrivalTime: '2025-12-27T08:00:00Z',
        userId: 'operator-1',
        status: 'InProgress',
        dockId: 'D00001',
        operations: [
          {
            operationType: 'Loading',
            startISO: '2025-12-27T09:00:00Z',
            endISO: '2025-12-27T11:00:00Z',
            dockId: 'D00001',
            status: 'Started'
          }
        ]
      }
    }).as('getVve');

    cy.visit(`${baseUrl}/${vveId}`);
    cy.wait(['@getVve', '@getDocks']);

    // Wait for operations to be displayed
    cy.get('table.list-table tbody tr', { timeout: 15000 }).should('have.length.at.least', 1);
    cy.get('table.list-table tbody').should('contain', 'Loading');
  });

  it('displays multiple operations in table', () => {
    const vveId = '2025-APRAM-VVE000007';

    cy.intercept('GET', `/oem-api/vessel-visit-executions/${vveId}`, {
      statusCode: 200,
      body: {
        vveId,
        vvnId: 'VVN-001',
        vesselIMO: '1234567',
        arrivalTime: '2025-12-27T08:00:00Z',
        userId: 'operator-1',
        status: 'InProgress',
        dockId: 'D00001',
        operations: [
          {
            operationType: 'Loading',
            startISO: '2025-12-27T09:00:00Z',
            endISO: '2025-12-27T11:00:00Z',
            dockId: 'D00001',
            status: 'Started'
          },
          {
            operationType: 'Unloading',
            startISO: '2025-12-27T11:00:00Z',
            endISO: '2025-12-27T13:00:00Z',
            dockId: 'D00001',
            status: 'Pending'
          },
          {
            operationType: 'Refueling',
            startISO: '2025-12-27T13:00:00Z',
            endISO: '2025-12-27T14:00:00Z',
            dockId: 'D00002',
            status: 'Pending'
          }
        ]
      }
    }).as('getVve');

    cy.visit(`${baseUrl}/${vveId}`);
    cy.wait(['@getVve', '@getDocks']);

    // Wait for all operations to be displayed
    cy.get('table.list-table tbody tr', { timeout: 15000 }).should('have.length', 3);
    cy.get('table.list-table tbody').should('contain', 'Loading');
    cy.get('table.list-table tbody').should('contain', 'Unloading');
    cy.get('table.list-table tbody').should('contain', 'Refueling');
  });

  it('displays operation status in table', () => {
    const vveId = '2025-APRAM-VVE000008';

    cy.intercept('GET', `/oem-api/vessel-visit-executions/${vveId}`, {
      statusCode: 200,
      body: {
        vveId,
        vvnId: 'VVN-001',
        vesselIMO: '1234567',
        arrivalTime: '2025-12-27T08:00:00Z',
        userId: 'operator-1',
        status: 'InProgress',
        dockId: 'D00001',
        operations: [
          {
            operationType: 'Loading',
            startISO: '2025-12-27T09:00:00Z',
            endISO: '2025-12-27T11:00:00Z',
            dockId: 'D00001',
            status: 'Completed'
          }
        ]
      }
    }).as('getVve');

    cy.visit(`${baseUrl}/${vveId}`);
    cy.wait(['@getVve', '@getDocks']);

    // Wait for operations and check status
    cy.get('table.list-table tbody tr', { timeout: 15000 }).should('have.length.at.least', 1);
    cy.get('table.list-table tbody').should('contain', 'Completed');
  });

  it('displays table headers', () => {
    const vveId = '2025-APRAM-VVE000009';

    cy.intercept('GET', `/oem-api/vessel-visit-executions/${vveId}`, {
      statusCode: 200,
      body: {
        vveId,
        vvnId: 'VVN-001',
        vesselIMO: '1234567',
        arrivalTime: '2025-12-27T08:00:00Z',
        userId: 'operator-1',
        status: 'InProgress',
        dockId: 'D00001',
        operations: [
          {
            operationType: 'Loading',
            startISO: '2025-12-27T09:00:00Z',
            endISO: '2025-12-27T11:00:00Z',
            dockId: 'D00001',
            status: 'Started'
          }
        ]
      }
    }).as('getVve');

    cy.visit(`${baseUrl}/${vveId}`);
    cy.wait(['@getVve', '@getDocks']);

    // Wait for table to be displayed
    cy.get('table.list-table', { timeout: 15000 }).should('exist');
    cy.get('table.list-table thead th').should('have.length.at.least', 5);
  });

  // ============================================
  // Button State Tests
  // ============================================

  it('displays save button disabled when no operations exist', () => {
    const vveId = '2025-APRAM-VVE000003';

    cy.intercept('GET', `/oem-api/vessel-visit-executions/${vveId}`, {
      statusCode: 200,
      body: {
        vveId,
        vvnId: 'VVN-001',
        vesselIMO: '1234567',
        arrivalTime: '2025-12-27T08:00:00Z',
        userId: 'operator-1',
        status: 'InProgress',
        dockId: 'D00001',
        operations: []
      }
    }).as('getVve');

    cy.visit(`${baseUrl}/${vveId}`);
    cy.wait(['@getVve', '@getDocks']);

    // Save button should be disabled when no operations
    cy.get('button.primary-btn').first().should('be.disabled');
  });

  it('displays save button enabled when operations exist', () => {
    const vveId = '2025-APRAM-VVE000004';

    cy.intercept('GET', `/oem-api/vessel-visit-executions/${vveId}`, {
      statusCode: 200,
      body: {
        vveId,
        vvnId: 'VVN-001',
        vesselIMO: '1234567',
        arrivalTime: '2025-12-27T08:00:00Z',
        userId: 'operator-1',
        status: 'InProgress',
        dockId: 'D00001',
        operations: [
          {
            operationType: 'Loading',
            startISO: '2025-12-27T09:00:00Z',
            endISO: '2025-12-27T11:00:00Z',
            dockId: 'D00001',
            status: 'Started'
          }
        ]
      }
    }).as('getVve');

    cy.visit(`${baseUrl}/${vveId}`);
    cy.wait(['@getVve', '@getDocks']);

    // Wait for operations to be displayed
    cy.get('table.list-table tbody tr', { timeout: 15000 }).should('have.length.at.least', 1);

    // Save button should be enabled when operations exist
    cy.get('button.primary-btn').first().should('not.be.disabled');
  });

  // ============================================
  // Navigation Tests
  // ============================================

  it('displays back button that navigates to list', () => {
    const vveId = '2025-APRAM-VVE000005';

    cy.intercept('GET', `/oem-api/vessel-visit-executions/${vveId}`, {
      statusCode: 200,
      body: {
        vveId,
        vvnId: 'VVN-001',
        vesselIMO: '1234567',
        arrivalTime: '2025-12-27T08:00:00Z',
        userId: 'operator-1',
        status: 'InProgress',
        dockId: 'D00001',
        operations: []
      }
    }).as('getVve');

    cy.visit(`${baseUrl}/${vveId}`);
    cy.wait(['@getVve', '@getDocks']);

    // Back button should exist with routerLink
    cy.get('button[routerlink="/vessel-visit-executions"]').should('exist');
  });

  // ============================================
  // Plan Selection Tests
  // ============================================

  it('displays plan select dropdown with options', () => {
    const vveId = '2025-APRAM-VVE000010';

    cy.intercept('GET', `/oem-api/vessel-visit-executions/${vveId}`, {
      statusCode: 200,
      body: {
        vveId,
        vvnId: 'VVN-001',
        vesselIMO: '1234567',
        arrivalTime: '2025-12-27T08:00:00Z',
        userId: 'operator-1',
        status: 'InProgress',
        dockId: 'D00001',
        operations: []
      }
    }).as('getVve');

    cy.visit(`${baseUrl}/${vveId}`);
    cy.wait(['@getVve', '@getDocks']);

    // Plan select should exist and have options
    cy.get('#plan-select').should('exist');
    // Should have at least: empty option, custom option
    cy.get('#plan-select option').should('have.length.at.least', 2);
  });

  it('displays custom plan option in dropdown', () => {
    const vveId = '2025-APRAM-VVE000011';

    cy.intercept('GET', `/oem-api/vessel-visit-executions/${vveId}`, {
      statusCode: 200,
      body: {
        vveId,
        vvnId: 'VVN-001',
        vesselIMO: '1234567',
        arrivalTime: '2025-12-27T08:00:00Z',
        userId: 'operator-1',
        status: 'InProgress',
        dockId: 'D00001',
        operations: []
      }
    }).as('getVve');

    cy.visit(`${baseUrl}/${vveId}`);
    cy.wait(['@getVve', '@getDocks']);

    // Custom option should exist
    cy.get('#plan-select option[value="custom"]').should('exist');
  });

  // ============================================
  // Operations Panel Tests
  // ============================================

  it('shows operations panel when VVE has existing operations', () => {
    const vveId = '2025-APRAM-VVE000012';

    cy.intercept('GET', `/oem-api/vessel-visit-executions/${vveId}`, {
      statusCode: 200,
      body: {
        vveId,
        vvnId: 'VVN-001',
        vesselIMO: '1234567',
        arrivalTime: '2025-12-27T08:00:00Z',
        userId: 'operator-1',
        status: 'InProgress',
        dockId: 'D00001',
        operations: [
          {
            operationType: 'Loading',
            startISO: '2025-12-27T09:00:00Z',
            endISO: '2025-12-27T11:00:00Z',
            dockId: 'D00001',
            status: 'Started'
          }
        ]
      }
    }).as('getVve');

    cy.visit(`${baseUrl}/${vveId}`);
    cy.wait(['@getVve', '@getDocks']);

    // Operations panel should be visible
    cy.get('.operations-panel', { timeout: 15000 }).should('exist');
  });

  it('displays add operation button when operations panel is visible', () => {
    const vveId = '2025-APRAM-VVE000013';

    cy.intercept('GET', `/oem-api/vessel-visit-executions/${vveId}`, {
      statusCode: 200,
      body: {
        vveId,
        vvnId: 'VVN-001',
        vesselIMO: '1234567',
        arrivalTime: '2025-12-27T08:00:00Z',
        userId: 'operator-1',
        status: 'InProgress',
        dockId: 'D00001',
        operations: [
          {
            operationType: 'Loading',
            startISO: '2025-12-27T09:00:00Z',
            endISO: '2025-12-27T11:00:00Z',
            dockId: 'D00001',
            status: 'Started'
          }
        ]
      }
    }).as('getVve');

    cy.visit(`${baseUrl}/${vveId}`);
    cy.wait(['@getVve', '@getDocks']);

    // Wait for operations panel
    cy.get('.operations-panel', { timeout: 15000 }).should('exist');

    // Add operation button should be visible
    cy.get('button.add-btn').should('exist');
  });

  // ============================================
  // Incidents Panel Tests
  // ============================================

  it('displays active incidents section when operations exist', () => {
    const vveId = '2025-APRAM-VVE000014';

    cy.intercept('GET', `/oem-api/vessel-visit-executions/${vveId}`, {
      statusCode: 200,
      body: {
        vveId,
        vvnId: 'VVN-001',
        vesselIMO: '1234567',
        arrivalTime: '2025-12-27T08:00:00Z',
        userId: 'operator-1',
        status: 'InProgress',
        dockId: 'D00001',
        operations: [
          {
            operationType: 'Loading',
            startISO: '2025-12-27T09:00:00Z',
            endISO: '2025-12-27T11:00:00Z',
            dockId: 'D00001',
            status: 'Started'
          }
        ]
      }
    }).as('getVve');

    cy.visit(`${baseUrl}/${vveId}`);
    cy.wait(['@getVve', '@getDocks']);

    // Wait for operations
    cy.get('table.list-table tbody tr', { timeout: 15000 }).should('have.length.at.least', 1);

    // Active incidents section header should be visible
    cy.get('h3').should('exist');
  });

  it('displays incident section when incidents are fetched', () => {
    const vveId = '2025-APRAM-VVE000015';

    // Override incidents to return sample incident
    cy.intercept('GET', '**/oem-api/incidents/status*', {
      statusCode: 200,
      body: sampleIncidents
    }).as('getIncidentsWithData');

    cy.intercept('GET', `/oem-api/vessel-visit-executions/${vveId}`, {
      statusCode: 200,
      body: {
        vveId,
        vvnId: 'VVN-001',
        vesselIMO: '1234567',
        arrivalTime: '2025-12-27T08:00:00Z',
        userId: 'operator-1',
        status: 'InProgress',
        dockId: 'D00001',
        operations: [
          {
            operationType: 'Loading',
            startISO: '2025-12-27T09:00:00Z',
            endISO: '2025-12-27T11:00:00Z',
            dockId: 'D00001',
            status: 'Started'
          }
        ]
      }
    }).as('getVve');

    cy.visit(`${baseUrl}/${vveId}`);
    cy.wait(['@getVve', '@getDocks']);

    // Wait for operations to be displayed
    cy.get('table.list-table tbody tr', { timeout: 15000 }).should('have.length.at.least', 1);

    // Active incidents section (h3 heading) should exist when operations exist
    cy.get('h3').should('have.length.at.least', 2);
  });

  // ============================================
  // Edit/Remove Button Tests
  // ============================================

  it('displays edit and remove buttons for each operation', () => {
    const vveId = '2025-APRAM-VVE000016';

    cy.intercept('GET', `/oem-api/vessel-visit-executions/${vveId}`, {
      statusCode: 200,
      body: {
        vveId,
        vvnId: 'VVN-001',
        vesselIMO: '1234567',
        arrivalTime: '2025-12-27T08:00:00Z',
        userId: 'operator-1',
        status: 'InProgress',
        dockId: 'D00001',
        operations: [
          {
            operationType: 'Loading',
            startISO: '2025-12-27T09:00:00Z',
            endISO: '2025-12-27T11:00:00Z',
            dockId: 'D00001',
            status: 'Started'
          }
        ]
      }
    }).as('getVve');

    cy.visit(`${baseUrl}/${vveId}`);
    cy.wait(['@getVve', '@getDocks']);

    // Wait for operations
    cy.get('table.list-table tbody tr', { timeout: 15000 }).should('have.length.at.least', 1);

    // Each row should have action buttons
    cy.get('table.list-table tbody tr').first().find('button.secondary-btn').should('have.length.at.least', 2);
  });

  // ============================================
  // Conflicts Panel Tests
  // ============================================

  it('displays conflicts section', () => {
    const vveId = '2025-APRAM-VVE000017';

    cy.intercept('GET', `/oem-api/vessel-visit-executions/${vveId}`, {
      statusCode: 200,
      body: {
        vveId,
        vvnId: 'VVN-001',
        vesselIMO: '1234567',
        arrivalTime: '2025-12-27T08:00:00Z',
        userId: 'operator-1',
        status: 'InProgress',
        dockId: 'D00001',
        operations: []
      }
    }).as('getVve');

    cy.visit(`${baseUrl}/${vveId}`);
    cy.wait(['@getVve', '@getDocks']);

    // Persistent log (conflicts) section should exist
    cy.get('.persistent-log').should('exist');
  });

  // ============================================
  // VVE Status Tests
  // ============================================

  it('displays VVE with InProgress status', () => {
    const vveId = '2025-APRAM-VVE000018';

    cy.intercept('GET', `/oem-api/vessel-visit-executions/${vveId}`, {
      statusCode: 200,
      body: {
        vveId,
        vvnId: 'VVN-001',
        vesselIMO: '9876543',
        arrivalTime: '2025-12-27T08:00:00Z',
        userId: 'operator-1',
        status: 'InProgress',
        dockId: 'D00002',
        operations: []
      }
    }).as('getVve');

    cy.visit(`${baseUrl}/${vveId}`);
    cy.wait(['@getVve', '@getDocks']);

    // VVE details should be visible
    cy.contains('9876543').should('be.visible');
    cy.contains(vveId).should('be.visible');
  });

  it('displays VVE assigned to different dock', () => {
    const vveId = '2025-APRAM-VVE000019';

    cy.intercept('GET', `/oem-api/vessel-visit-executions/${vveId}`, {
      statusCode: 200,
      body: {
        vveId,
        vvnId: 'VVN-002',
        vesselIMO: '5555555',
        arrivalTime: '2025-12-28T10:00:00Z',
        userId: 'operator-2',
        status: 'InProgress',
        dockId: 'D00003',
        operations: [
          {
            operationType: 'Maintenance',
            startISO: '2025-12-28T10:00:00Z',
            endISO: '2025-12-28T12:00:00Z',
            dockId: 'D00003',
            status: 'Started'
          }
        ]
      }
    }).as('getVve');

    cy.visit(`${baseUrl}/${vveId}`);
    cy.wait(['@getVve', '@getDocks']);

    // Operation should be displayed
    cy.get('table.list-table tbody tr', { timeout: 15000 }).should('have.length.at.least', 1);
    cy.get('table.list-table tbody').should('contain', 'Maintenance');
  });
});

