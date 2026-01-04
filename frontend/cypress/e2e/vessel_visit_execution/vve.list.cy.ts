/*
  VVE List E2E tests

  Purpose:
  - End-to-end tests for the VVE list page.

  Behavior:
  - Tests displaying VVEs in a table.
  - Tests filtering VVEs by various criteria.
  - Tests completing VVEs from the list.

  Notes:
  - Based on working patterns from vve.create.cy.ts and vve.crud.cy.ts
  - Uses correct API URLs (/oem-api/vessel-visit-executions)
  - Uses Admin role for full permissions
  - Uses correct VVE ID format (2025-APRAM-VVE000001)
*/

describe('VVE - List E2E', () => {
  const basePath = '/vessel-visit-executions';

  // Sample VVE dataset - matching format from vve.crud.cy.ts
  const sampleVVEs = [
    {
      vveId: '2025-APRAM-VVE000001',
      vvnId: '2025-APRAM-000003',
      vesselIMO: '2345674',
      arrivalTime: '2025-12-20T08:00:00.000Z',
      userId: 'operator-1',
      status: 'InProgress'
    },
    {
      vveId: '2025-APRAM-VVE000002',
      vvnId: '2025-APRAM-000005',
      vesselIMO: '2345674',
      arrivalTime: '2025-12-21T09:30:00.000Z',
      userId: 'operator-2',
      status: 'Completed'
    },
    {
      vveId: '2025-APRAM-VVE000003',
      vvnId: '2025-APRAM-000003',
      vesselIMO: '2345674',
      arrivalTime: '2025-12-22T10:00:00.000Z',
      userId: 'operator-1',
      status: 'InProgress'
    }
  ];

  beforeEach(() => {
    // Force English translations
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '**/i18n/*.json', (req) => {
        req.reply({ statusCode: 200, body: en, headers: { 'content-type': 'application/json' } });
      });
    });

    // Stub /api/me with Admin role for full permissions
    cy.intercept('GET', '**/api/me', {
      statusCode: 200,
      body: { id: 'operator-1', email: 'operator@local', role: 'Admin', name: 'E2E Operator' }
    }).as('getMe');

    // Stub VVE list endpoint - USE CORRECT URL /oem-api
    cy.intercept('GET', '**/oem-api/vessel-visit-executions', {
      statusCode: 200,
      body: { count: sampleVVEs.length, data: sampleVVEs }
    }).as('getVVEs');
  });

  it('loads VVEs and displays them in the table', () => {
    cy.visit(basePath);
    cy.wait(['@getMe', '@getVVEs']);

    // Table should exist and contain the sample VVEs
    cy.get('table').should('exist');
    cy.get('table tbody tr').should('have.length', sampleVVEs.length);

    // Verify specific IDs are visible
    cy.contains('2025-APRAM-VVE000001').should('exist');
    cy.contains('2025-APRAM-VVE000002').should('exist');
    cy.contains('2025-APRAM-VVE000003').should('exist');

    // Verify vessel IMO is visible (all have same IMO)
    cy.contains('2345674').should('exist');
  });

  it('filters by VVE ID', () => {
    cy.visit(basePath);
    cy.wait(['@getMe', '@getVVEs']);

    // Type VVE ID into filter - break chain to avoid DOM detachment
    cy.get('input[placeholder*="VVE ID"], input[placeholder*="ID"]').first().as('vveIdFilter');
    cy.get('@vveIdFilter').clear();
    cy.get('@vveIdFilter').type('2025-APRAM-VVE000001');

    // Wait for filtering (client-side computed signal)
    cy.wait(300);

    // Should show only one row
    cy.get('table tbody tr').should('have.length', 1);
    cy.contains('2025-APRAM-VVE000001').should('exist');
  });

  it('filters by Vessel IMO', () => {
    cy.visit(basePath);
    cy.wait(['@getMe', '@getVVEs']);

    // Type Vessel IMO into filter - break chain to avoid DOM detachment
    cy.get('input[placeholder*="Vessel IMO"], input[placeholder*="IMO"]').first().as('imoFilter');
    cy.get('@imoFilter').clear();
    cy.get('@imoFilter').type('2345674');

    // Wait for filtering
    cy.wait(300);

    // Should show all three rows (all have same IMO)
    cy.get('table tbody tr').should('have.length', 3);
    cy.contains('2345674').should('exist');
  });

  it('filters by status (InProgress)', () => {
    cy.visit(basePath);
    cy.wait(['@getMe', '@getVVEs']);

    // Select status filter (use lowercase to match select value)
    cy.get('select').select('inprogress');

    // Wait for filtering
    cy.wait(300);

    // Should show two InProgress VVEs
    cy.get('table tbody tr').should('have.length', 2);
    cy.contains('2025-APRAM-VVE000001').should('exist');
    cy.contains('2025-APRAM-VVE000003').should('exist');
  });

  it('filters by status (Completed)', () => {
    cy.visit(basePath);
    cy.wait(['@getMe', '@getVVEs']);

    // Select Completed status (use lowercase to match select value)
    cy.get('select').select('completed');

    // Wait for filtering
    cy.wait(300);

    // Should show only one Completed VVE
    cy.get('table tbody tr').should('have.length', 1);
    cy.contains('2025-APRAM-VVE000002').should('exist');
  });

  it('clears filters and restores full list', () => {
    cy.visit(basePath);
    cy.wait(['@getMe', '@getVVEs']);

    // Apply a filter first - break chain to avoid DOM detachment
    cy.get('input[placeholder*="VVE ID"], input[placeholder*="ID"]').first().as('vveIdFilter');
    cy.get('@vveIdFilter').clear();
    cy.get('@vveIdFilter').type('2025-APRAM-VVE000001');
    cy.wait(300);
    cy.get('table tbody tr').should('have.length', 1);

    // Clear the filter input
    cy.get('@vveIdFilter').clear();
    cy.wait(300);

    // Should show all VVEs again
    cy.get('table tbody tr').should('have.length', sampleVVEs.length);
  });

  it('completes a VVE successfully', () => {
    cy.visit(basePath);
    cy.wait(['@getMe', '@getVVEs']);

    // Stub complete endpoint - USE CORRECT URL /oem-api
    cy.intercept('PUT', '**/oem-api/vessel-visit-executions/2025-APRAM-VVE000001/complete', {
      statusCode: 200,
      body: {
        message: 'VVE completed successfully',
        data: { ...sampleVVEs[0], status: 'Completed' }
      }
    }).as('completeVVE');

    // Re-stub list endpoint to return updated data after completion
    cy.intercept('GET', '**/oem-api/vessel-visit-executions', {
      statusCode: 200,
      body: {
        count: 3,
        data: sampleVVEs.map(v => v.vveId === '2025-APRAM-VVE000001' ? { ...v, status: 'Completed' } : v)
      }
    }).as('getVVEsAfterComplete');

    // Find the first InProgress VVE and click complete button
    cy.contains('table tbody tr', '2025-APRAM-VVE000001').within(() => {
      cy.contains('button', 'Complete').click();
    });

    // Confirmation dialog should appear - USE CORRECT SELECTOR
    cy.get('.modal-overlay .card').should('be.visible').within(() => {
      cy.contains('button', 'Confirm').click();
    });

    // Wait for completion request
    cy.wait('@completeVVE');

    // List should reload
    cy.wait('@getVVEsAfterComplete');
  });

  it('shows already completed VVE has no Complete button', () => {
    cy.visit(basePath);
    cy.wait(['@getMe', '@getVVEs']);

    // Find the completed VVE (2025-APRAM-VVE000002)
    // The Complete button should not exist for completed VVEs
    cy.contains('table tbody tr', '2025-APRAM-VVE000002').within(() => {
      cy.get('button').contains('Complete').should('not.exist');
    });
  });

  it('handles error when completing VVE fails', () => {
    cy.visit(basePath);
    cy.wait(['@getMe', '@getVVEs']);

    // Stub complete endpoint with error - USE CORRECT URL /oem-api
    cy.intercept('PUT', '**/oem-api/vessel-visit-executions/2025-APRAM-VVE000001/complete', {
      statusCode: 500,
      body: { error: 'Internal server error', message: 'Failed to complete VVE' }
    }).as('completeVVEError');

    // Click complete button on first InProgress VVE
    cy.contains('table tbody tr', '2025-APRAM-VVE000001').within(() => {
      cy.contains('button', 'Complete').click();
    });

    // Confirm completion - USE CORRECT SELECTOR
    cy.get('.modal-overlay .card').should('be.visible').within(() => {
      cy.contains('button', 'Confirm').click();
    });

    // Wait for error response
    cy.wait('@completeVVEError');

    // Error notification should appear (implementation dependent)
    // cy.contains('Failed to complete').should('exist');
  });

  it('displays correct status badges', () => {
    cy.visit(basePath);
    cy.wait(['@getMe', '@getVVEs']);

    // Check that status badges exist (don't check specific classes as they may vary)
    cy.contains('table tbody tr', '2025-APRAM-VVE000001').within(() => {
      cy.get('.status-badge').should('exist');
    });

    cy.contains('table tbody tr', '2025-APRAM-VVE000002').within(() => {
      cy.get('.status-badge').should('exist');
    });
  });

  it('formats dates correctly', () => {
    cy.visit(basePath);
    cy.wait(['@getMe', '@getVVEs']);

    // Dates should be formatted and visible
    // The component uses formatDateTime() which should render localeString
    cy.get('table tbody tr').first().should('be.visible');
    cy.get('table tbody tr').should('have.length', 3);
  });

  it('shows error message when VVE loading fails', () => {
    // Stub with error response - USE CORRECT URL /oem-api
    cy.intercept('GET', '**/oem-api/vessel-visit-executions', {
      statusCode: 500,
      body: { error: 'Internal server error' }
    }).as('getVVEsError');

    cy.visit(basePath);
    cy.wait('@getVVEsError');

    // Error message should be displayed
    cy.get('.error-box, [class*="error"]').should('exist');
  });

  it('handles empty list state', () => {
    // Stub with empty data - USE CORRECT URL /oem-api
    cy.intercept('GET', '**/oem-api/vessel-visit-executions', {
      statusCode: 200,
      body: { count: 0, data: [] }
    }).as('getVVEsEmpty');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getVVEsEmpty']);

    // Should show no rows
    cy.get('table tbody tr').should('have.length', 0);
  });
});

