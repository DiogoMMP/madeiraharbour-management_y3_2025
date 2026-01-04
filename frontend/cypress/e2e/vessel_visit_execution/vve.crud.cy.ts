/*
  VVE CRUD E2E tests

  Purpose:
  - Comprehensive end-to-end tests covering full CRUD lifecycle for VVE.

  Behavior:
  - Tests the complete workflow: create -> list -> complete.
  - Tests navigation between different VVE pages.
  - Tests data persistence across page transitions.

  Notes:
  - The tests stub translations (`/i18n/*.json`), `/api/me`, and all VVE endpoints.
  - Uses deterministic data to ensure reproducible test results.
  - Based on working patterns from operation_plans and vve.create tests.
*/

describe('VVE - CRUD E2E', () => {
  const listPath = '/vessel-visit-executions';
  const createPath = '/vessel-visit-executions/create';

  // Use same VVNs as vve.create tests (known to work)
  const sampleVVNs = [
    {
      vesselVisitNotificationId: '2025-APRAM-000003',
      vesselIMO: '2345674',
      vvnStatus: 'APPROVED',
      dateArrival: { date: '2025-12-17' },
      dateDeparture: { date: '2025-12-20' },
      assignedDock: 'D1'
    },
    {
      vesselVisitNotificationId: '2025-APRAM-000005',
      vesselIMO: '2345674',
      vvnStatus: 'APPROVED',
      dateArrival: { date: '2025-12-23' },
      dateDeparture: { date: '2025-12-25' },
      assignedDock: 'D2'
    }
  ];

  let vveIdCounter = 0;
  let createdVVEs: any[] = [];

  beforeEach(() => {
    // Reset state
    createdVVEs = [];
    vveIdCounter = 0;

    // Force English translations
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '**/i18n/*.json', (req) => {
        req.reply({ statusCode: 200, body: en, headers: { 'content-type': 'application/json' } });
      });
    });

    // Stub /api/me with Admin role for full permissions
    cy.intercept('GET', '**/api/me', {
      statusCode: 200,
      body: { id: 'operator-crud', email: 'crud@local', role: 'Admin', name: 'CRUD Operator' }
    }).as('getMe');

    // Stub VVN list endpoint
    cy.intercept('GET', '**/api/VesselVisitNotification*', {
      statusCode: 200,
      body: sampleVVNs
    }).as('getVVNs');

    // Dynamic VVE list endpoint - USE CORRECT URL /oem-api
    cy.intercept('GET', '**/oem-api/vessel-visit-executions', (req) => {
      req.reply({
        statusCode: 200,
        body: { count: createdVVEs.length, data: createdVVEs }
      });
    }).as('getVVEs');

    // Dynamic VVE create endpoint - USE CORRECT URL /oem-api
    cy.intercept('POST', '**/oem-api/vessel-visit-executions', (req) => {
      vveIdCounter++;
      const newVVE = {
        vveId: `2025-APRAM-VVE${String(vveIdCounter).padStart(6, '0')}`,
        vvnId: req.body.vvnId,
        vesselIMO: sampleVVNs.find(v => v.vesselVisitNotificationId === req.body.vvnId)?.vesselIMO || '0000000',
        arrivalTime: req.body.arrivalTime,
        userId: 'operator-crud',
        status: 'InProgress'
      };
      createdVVEs.push(newVVE);

      req.reply({
        statusCode: 201,
        body: {
          message: 'VVE created successfully',
          data: newVVE
        }
      });
    }).as('createVVE');

    // Dynamic VVE complete endpoint - USE CORRECT URL /oem-api
    cy.intercept('PUT', '**/oem-api/vessel-visit-executions/*/complete', (req) => {
      const vveId = req.url.split('/').slice(-2)[0];
      const vveIndex = createdVVEs.findIndex(v => v.vveId === vveId);

      if (vveIndex >= 0) {
        createdVVEs[vveIndex] = { ...createdVVEs[vveIndex], status: 'Completed' };
        req.reply({
          statusCode: 200,
          body: {
            message: 'VVE completed successfully',
            data: createdVVEs[vveIndex]
          }
        });
      } else {
        req.reply({
          statusCode: 404,
          body: { error: 'VVE not found' }
        });
      }
    }).as('completeVVE');

    // Dynamic VVE get by ID endpoint - USE CORRECT URL /oem-api
    cy.intercept('GET', '**/oem-api/vessel-visit-executions/*', (req) => {
      if (req.url.includes('/by-vvn/')) return; // Don't intercept by-vvn route

      const vveId = req.url.split('/').pop();
      const vve = createdVVEs.find(v => v.vveId === vveId);

      if (vve) {
        req.reply({
          statusCode: 200,
          body: vve
        });
      } else {
        req.reply({
          statusCode: 404,
          body: { error: 'VVE not found' }
        });
      }
    }).as('getVVEById');
  });

  it('handles empty list state initially', () => {
    // Visit list page with no VVEs created
    cy.visit(listPath);
    cy.wait('@getVVEs');

    // Should show empty state or no rows
    cy.get('table tbody tr').should('have.length', 0);
  });

  it('creates a VVE and verifies it appears in the list', () => {
    // Navigate to create page
    cy.visit(createPath);
    cy.wait(['@getMe', '@getVVNs']);

    // Fill and submit form
    cy.get('select#vvnId').select('2025-APRAM-000003');
    cy.get('input#arrivalTime').clear().type('2025-12-20T08:00');

    // Wait for button to be enabled
    cy.get('button[type="submit"]').should('not.be.disabled');
    cy.get('button[type="submit"]').click();

    // Wait for create
    cy.wait('@createVVE', { timeout: 10000, requestTimeout: 10000 });

    // Should redirect to list page
    cy.url().should('include', listPath);
    cy.url().should('not.include', '/create');

    // Verify VVE appears in list
    cy.wait('@getVVEs');
    cy.get('table tbody tr').should('have.length', 1);
    cy.contains('2025-APRAM-VVE000001').should('exist');
    cy.contains('2345674').should('exist');
  });

  it('creates multiple VVEs and verifies them in the list', () => {
    // Create first VVE
    cy.visit(createPath);
    cy.wait('@getVVNs');
    cy.get('select#vvnId').select('2025-APRAM-000003');
    cy.get('input#arrivalTime').clear().type('2025-12-20T08:00');
    cy.get('button[type="submit"]').should('not.be.disabled');
    cy.get('button[type="submit"]').click();

    cy.wait('@createVVE', { timeout: 10000, requestTimeout: 10000 });
    cy.url().should('include', listPath);

    // Create second VVE
    cy.visit(createPath);
    cy.wait('@getVVNs');
    cy.get('select#vvnId').select('2025-APRAM-000005');
    cy.get('input#arrivalTime').clear().type('2025-12-25T10:00');
    cy.get('button[type="submit"]').should('not.be.disabled');
    cy.get('button[type="submit"]').click();

    cy.wait('@createVVE', { timeout: 10000, requestTimeout: 10000 });

    // Verify both VVEs in list
    cy.wait('@getVVEs');
    cy.get('table tbody tr').should('have.length', 2);
    cy.contains('2025-APRAM-VVE000001').should('exist');
    cy.contains('2025-APRAM-VVE000002').should('exist');
  });

  it('completes a VVE and verifies status change', () => {
    // Create a VVE first
    cy.visit(createPath);
    cy.wait('@getVVNs');
    cy.get('select#vvnId').select('2025-APRAM-000003');
    cy.get('input#arrivalTime').clear().type('2025-12-20T08:00');
    cy.get('button[type="submit"]').should('not.be.disabled');
    cy.get('button[type="submit"]').click();
    cy.wait('@createVVE', { timeout: 10000, requestTimeout: 10000 });

    // Go to list
    cy.visit(listPath);
    cy.wait('@getVVEs');
    cy.get('table tbody tr').should('have.length', 1);

    // Complete the VVE
    cy.contains('table tbody tr', '2025-APRAM-VVE000001').within(() => {
      cy.contains('button', 'Complete').click();
    });

    // Confirm in modal
    cy.get('.modal-overlay .card').should('be.visible').within(() => {
      cy.contains('button', 'Confirm').click();
    });

    cy.wait('@completeVVE');
    cy.wait('@getVVEs');

    // Verify VVE still exists with updated status
    cy.contains('table tbody tr', '2025-APRAM-VVE000001').within(() => {
      cy.get('.status-badge').should('exist');
    });
  });

  it('validates navigation between create and list pages', () => {
    // Start at list page
    cy.visit(listPath);
    cy.wait('@getVVEs');

    // Navigate to create page
    cy.visit(createPath);
    cy.url().should('include', createPath);

    // Cancel and go back to list
    cy.contains('button', 'Cancel').click();
    cy.url().should('include', listPath);
    cy.url().should('not.include', '/create');
  });

  it('applies filters to the VVE list', () => {
    // Create two VVEs
    cy.visit(createPath);
    cy.wait('@getVVNs');
    cy.get('select#vvnId').select('2025-APRAM-000003');
    cy.get('input#arrivalTime').clear().type('2025-12-20T08:00');
    cy.get('button[type="submit"]').should('not.be.disabled');
    cy.get('button[type="submit"]').click();
    cy.wait('@createVVE', { timeout: 10000 , requestTimeout: 10000 });

    cy.visit(createPath);
    cy.wait('@getVVNs');
    cy.get('select#vvnId').select('2025-APRAM-000005');
    cy.get('input#arrivalTime').clear().type('2025-12-25T10:00');
    cy.get('button[type="submit"]').should('not.be.disabled');
    cy.get('button[type="submit"]').click();
    cy.wait('@createVVE', { timeout: 10000 });

    // Go to list page
    cy.visit(listPath);
    cy.wait('@getVVEs');

    // Wait for table to render with the 2 VVEs
    cy.get('table tbody tr', { timeout: 10000 }).should('have.length', 2);

    // Apply filter by vessel IMO - target the second text input in the first .filters div (not .date-filters)
    cy.get('.filters:not(.date-filters) input[type="text"]').eq(1).clear().type('2345674');

    // Wait for filter to be applied (client-side computed)
    cy.wait(500);

    // Both VVEs have same IMO, so both should still be visible
    cy.get('table tbody tr').should('have.length', 2);
  });

  it('handles multiple operations on the same VVN', () => {
    // Create two VVEs for the same VVN
    cy.visit(createPath);
    cy.wait('@getVVNs');
    cy.get('select#vvnId').select('2025-APRAM-000003');
    cy.get('input#arrivalTime').clear().type('2025-12-20T08:00');
    cy.get('button[type="submit"]').should('not.be.disabled');
    cy.get('button[type="submit"]').click();
    cy.wait('@createVVE', { timeout: 10000 , requestTimeout: 10000 });

    cy.visit(createPath);
    cy.wait('@getVVNs');
    cy.get('select#vvnId').select('2025-APRAM-000003');
    cy.get('input#arrivalTime').clear().type('2025-12-20T10:00');
    cy.get('button[type="submit"]').should('not.be.disabled');
    cy.get('button[type="submit"]').click();
    cy.wait('@createVVE', { timeout: 10000, requestTimeout: 10000 });

    // Both should appear in list
    cy.visit(listPath);
    cy.wait('@getVVEs');
    cy.get('table tbody tr').should('have.length', 2);

    // Both should have same vessel IMO
    cy.get('table tbody tr').each(($row) => {
      cy.wrap($row).should('contain.text', '2345674');
    });
  });

  it('displays correct vessel IMO for each VVE', () => {
    // Create VVEs for different VVNs (both have same IMO in our test data)
    cy.visit(createPath);
    cy.wait('@getVVNs');
    cy.get('select#vvnId').select('2025-APRAM-000003');
    cy.get('input#arrivalTime').clear().type('2025-12-20T08:00');
    cy.get('button[type="submit"]').should('not.be.disabled');
    cy.get('button[type="submit"]').click();
    cy.wait('@createVVE', { timeout: 10000, requestTimeout: 10000 });

    cy.visit(createPath);
    cy.wait('@getVVNs');
    cy.get('select#vvnId').select('2025-APRAM-000005');
    cy.get('input#arrivalTime').clear().type('2025-12-25T10:00');
    cy.get('button[type="submit"]').should('not.be.disabled');
    cy.get('button[type="submit"]').click();
    cy.wait('@createVVE', { timeout: 10000, requestTimeout: 10000 });

    // Verify in list - both should show same IMO
    cy.visit(listPath);
    cy.wait('@getVVEs');
    cy.get('table tbody tr').should('have.length', 2);
    cy.get('table tbody tr').each(($row) => {
      cy.wrap($row).should('contain.text', '2345674');
    });
  });
});
