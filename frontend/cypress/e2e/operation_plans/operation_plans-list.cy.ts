/*
  Operation Plans - List/Search E2E Tests

  Tests the US 4.1.3: Search and list Operation Plans for a given day or period

  Acceptance Criteria:
  - REST API supports querying by date range and/or vessel identifier
  - SPA provides searchable and filterable table
  - Results are sortable (by start time, vessel name, or expected delay)

  Approach:
  - Force English translations via wildcard i18n intercept
  - Stub /api/me with authorized role (LogisticsOperator)
  - Stub operation plans endpoints with deterministic data
  - Test search by date range, vessel IMO, and combined filters
  - Test sorting functionality
  - Test empty states and error handling
*/

describe('Operation Plans - List/Search E2E', () => {
  const basePath = '/operation-plans/list';

  // Stable dataset for tests
  const sampleOperationPlans = [
    {
      id: 'OP-2025-00001',
      imo: '1234567',
      day: { year: 2025, month: 12, day: 17 },
      author: 'Test Author 1',
      algorithm: 'Heuristic',
      docks: [{ dockId: 'D-00001' }],
      resources: [
        { resourceId: 'crane-1', dockId: 'D-00001', assignedStaffId: 'staff-1' }
      ],
      staff: [
        { staffId: 'staff-1', dockId: 'D-00001', assignedResourceId: 'crane-1' }
      ],
      operations: [
        {
          imo: '1234567',
          operationType: 'Loading',
          dockId: 'D-00001',
          timeWindow: { startHour: 8, endHour: 12 },
          assignedResourceId: 'crane-1',
          assignedStaffId: 'staff-1'
        }
      ],
      createdAt: { year: 2025, month: 12, day: 17 }
    },
    {
      id: 'OP-2025-00002',
      imo: '7654321',
      day: { year: 2025, month: 12, day: 18 },
      author: 'Test Author 2',
      algorithm: 'Genetic',
      docks: [{ dockId: 'D-00002' }],
      resources: [
        { resourceId: 'crane-2', dockId: 'D-00002', assignedStaffId: 'staff-2' }
      ],
      staff: [
        { staffId: 'staff-2', dockId: 'D-00002', assignedResourceId: 'crane-2' }
      ],
      operations: [
        {
          imo: '7654321',
          operationType: 'Unloading',
          dockId: 'D-00002',
          timeWindow: { startHour: 14, endHour: 18 },
          assignedResourceId: 'crane-2',
          assignedStaffId: 'staff-2'
        }
      ],
      createdAt: { year: 2025, month: 12, day: 18 }
    },
    {
      id: 'OP-2025-00003',
      imo: '1234567',
      day: { year: 2025, month: 12, day: 19 },
      author: 'Test Author 3',
      algorithm: 'Adaptive',
      docks: [{ dockId: 'D-00001' }],
      resources: [
        { resourceId: 'crane-1', dockId: 'D-00001', assignedStaffId: 'staff-1' }
      ],
      staff: [
        { staffId: 'staff-1', dockId: 'D-00001', assignedResourceId: 'crane-1' }
      ],
      operations: [
        {
          imo: '1234567',
          operationType: 'Loading',
          dockId: 'D-00001',
          timeWindow: { startHour: 6, endHour: 10 },
          assignedResourceId: 'crane-1',
          assignedStaffId: 'staff-1'
        }
      ],
      createdAt: { year: 2025, month: 12, day: 19 }
    }
  ];

  beforeEach(() => {
    // i18n - force English translations
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '**/i18n/*.json', (req) => {
        req.reply({ statusCode: 200, body: en, headers: { 'content-type': 'application/json' } });
      });
    });

    // Auth - stub user with LogisticsOperator role
    cy.intercept('GET', '**/api/me', {
      statusCode: 200,
      body: {
        id: 'E2E-LOGISTICS-OP',
        name: 'Logistics Operator',
        role: 'LogisticsOperator',
        roles: ['LogisticsOperator']
      }
    }).as('getMe');
  });

  describe('Initial State', () => {
    it('shows initial state message before search', () => {
      cy.visit(basePath);
      cy.wait('@getMe');

      // Should show initial state with search prompt
      cy.contains('h3', /search/i).should('exist');
      cy.get('table').should('not.exist');
    });

    it('displays search form with all filters', () => {
      cy.visit(basePath);
      cy.wait('@getMe');

      // Verify search form elements
      cy.get('input[type="date"][id="startDate"]').should('exist');
      cy.get('input[type="date"][id="endDate"]').should('exist');
      cy.get('input[id="vesselImo"]').should('exist');
      cy.get('button[type="submit"]').should('exist').and('contain.text', 'Search Plans');
      cy.get('button[type="button"]').contains(/clear/i).should('exist');
    });
  });

  describe('Search by Date Range', () => {
    it('searches plans for a single date', () => {
      cy.intercept('GET', '**/oem-api/operationplans/date-range?startDate=2025-12-17', {
        statusCode: 200,
        body: [sampleOperationPlans[0]]
      }).as('getByDate');

      cy.visit(basePath);
      cy.wait('@getMe');

      cy.get('input[id="startDate"]').type('2025-12-17');
      cy.get('button[type="submit"]').click();

      cy.wait('@getByDate');
      cy.get('table').should('exist');
      cy.get('table tbody tr').should('have.length', 1);
      cy.contains('td', 'OP-2025-00001').should('exist');
      cy.contains('td', '1234567').should('exist');
    });

    it('searches plans for a date range', () => {
      cy.intercept('GET', '**/oem-api/operationplans/date-range?startDate=2025-12-17&endDate=2025-12-19', {
        statusCode: 200,
        body: sampleOperationPlans
      }).as('getByDateRange');

      cy.visit(basePath);
      cy.wait('@getMe');

      cy.get('input[id="startDate"]').type('2025-12-17');
      cy.get('input[id="endDate"]').type('2025-12-19');
      cy.get('button[type="submit"]').click();

      cy.wait('@getByDateRange');
      cy.get('table tbody tr').should('have.length', 3);
      cy.contains('td', 'OP-2025-00001').should('exist');
      cy.contains('td', 'OP-2025-00002').should('exist');
      cy.contains('td', 'OP-2025-00003').should('exist');
    });
  });

  describe('Search by Vessel IMO', () => {
    it('searches plans by vessel IMO only', () => {
      cy.intercept('GET', '**/oem-api/operationplans/vvn/1234567', {
        statusCode: 200,
        body: [sampleOperationPlans[0], sampleOperationPlans[2]]
      }).as('getByVessel');

      cy.visit(basePath);
      cy.wait('@getMe');

      cy.get('input[id="vesselImo"]').type('1234567');
      cy.get('button[type="submit"]').click();

      cy.wait('@getByVessel');
      cy.get('table tbody tr').should('have.length', 2);
      cy.contains('td', '1234567').should('exist');
      cy.get('table tbody tr').each(($row) => {
        cy.wrap($row).should('contain.text', '1234567');
      });
    });

    it('validates vessel IMO format (7 digits)', () => {
      cy.visit(basePath);
      cy.wait('@getMe');

      cy.get('input[id="vesselImo"]').should('have.attr', 'pattern', '[0-9]{7}');
      cy.get('input[id="vesselImo"]').should('have.attr', 'maxlength', '7');
    });
  });

  describe('Combined Search', () => {
    it('searches by vessel IMO and date range', () => {
      cy.intercept('GET', '**/oem-api/operationplans/vvn/1234567/date-range?startDate=2025-12-17&endDate=2025-12-19', {
        statusCode: 200,
        body: [sampleOperationPlans[0], sampleOperationPlans[2]]
      }).as('getCombined');

      cy.visit(basePath);
      cy.wait('@getMe');

      cy.get('input[id="startDate"]').type('2025-12-17');
      cy.get('input[id="endDate"]').type('2025-12-19');
      cy.get('input[id="vesselImo"]').type('1234567');
      cy.get('button[type="submit"]').click();

      cy.wait('@getCombined');
      cy.get('table tbody tr').should('have.length', 2);
    });
  });

  describe('Sorting Functionality', () => {
    beforeEach(() => {
      cy.intercept('GET', '**/oem-api/operationplans/date-range?startDate=2025-12-17&endDate=2025-12-19', {
        statusCode: 200,
        body: sampleOperationPlans
      }).as('getPlans');

      cy.visit(basePath);
      cy.wait('@getMe');
      cy.get('input[id="startDate"]').type('2025-12-17');
      cy.get('input[id="endDate"]').type('2025-12-19');
      cy.get('button[type="submit"]').click();
      cy.wait('@getPlans');
    });

    it('sorts by vessel IMO ascending', () => {
      cy.get('th').contains(/vessel.*imo/i).click();

      // Check for ascending indicator
      cy.get('th').contains(/vessel.*imo/i).find('.sort-indicator').should('contain.text', '▲');

      // Verify order: 1234567, 1234567, 7654321
      cy.get('table tbody tr').first().should('contain.text', '1234567');
    });

    it('sorts by vessel IMO descending', () => {
      cy.get('th').contains(/vessel.*imo/i).click(); // First click - ascending
      cy.get('th').contains(/vessel.*imo/i).click(); // Second click - descending

      // Check for descending indicator
      cy.get('th').contains(/vessel.*imo/i).find('.sort-indicator').should('contain.text', '▼');

      // Verify order: 7654321 should be first
      cy.get('table tbody tr').first().should('contain.text', '7654321');
    });

    it('sorts by date', () => {
      cy.get('th').contains(/date/i).click();

      // Check ascending order (earliest date first)
      cy.get('table tbody tr').first().should('contain.text', '2025-12-17');

      // Click again for descending
      cy.get('th').contains(/date/i).click();
      cy.get('table tbody tr').first().should('contain.text', '2025-12-19');
    });

    it('sorts by start time', () => {
      cy.get('th').contains(/start.*time/i).click();

      // Check ascending order (earliest hour first: 6, 8, 14)
      cy.get('table tbody tr').first().find('td.start-time').should('contain.text', '6:00');
    });

    it('sorts by algorithm', () => {
      cy.get('th').contains(/algorithm/i).click();

      // Adaptive, Genetic, Heuristic (alphabetical)
      cy.get('table tbody tr').first().should('contain.text', 'Adaptive');
    });

    it('sorts by author', () => {
      cy.get('th').contains(/author/i).click();

      // Test Author 1, 2, 3
      cy.get('table tbody tr').first().should('contain.text', 'Test Author 1');
    });
  });

  describe('Results Display', () => {
    beforeEach(() => {
      cy.intercept('GET', '**/oem-api/operationplans/date-range?startDate=2025-12-17', {
        statusCode: 200,
        body: [sampleOperationPlans[0]]
      }).as('getPlans');

      cy.visit(basePath);
      cy.wait('@getMe');
      cy.get('input[id="startDate"]').type('2025-12-17');
      cy.get('button[type="submit"]').click();
      cy.wait('@getPlans');
    });

    it('displays plan summary with all required fields', () => {
      // Verify all columns are present
      cy.contains('th', /id/i).should('exist');
      cy.contains('th', /vessel.*imo/i).should('exist');
      cy.contains('th', /date/i).should('exist');
      cy.contains('th', /start.*time/i).should('exist');
      cy.contains('th', /end.*time/i).should('exist');
      cy.contains('th', /dock/i).should('exist');
      cy.contains('th', /resource/i).should('exist');
      cy.contains('th', /staff/i).should('exist');
      cy.contains('th', /algorithm/i).should('exist');
      cy.contains('th', /author/i).should('exist');

      // Verify data in row
      cy.get('table tbody tr').first().within(() => {
        cy.contains('OP-2025-00001').should('exist');
        cy.contains('1234567').should('exist');
        cy.contains('2025-12-17').should('exist');
        cy.contains('8:00').should('exist');
        cy.contains('12:00').should('exist');
        cy.contains('D-00001').should('exist');
        cy.contains('crane-1').should('exist');
        cy.contains('staff-1').should('exist');
        cy.contains('Heuristic').should('exist');
        cy.contains('Test Author 1').should('exist');
      });
    });

    it('displays results count badge', () => {
      cy.get('.badge').should('contain.text', '1');
    });
  });

  describe('Clear Functionality', () => {
    it('clears all filters and results', () => {
      cy.intercept('GET', '**/oem-api/operationplans/vvn/1234567/date-range?startDate=2025-12-17&endDate=2025-12-19', {
        statusCode: 200,
        body: [sampleOperationPlans[0], sampleOperationPlans[2]]
      }).as('getPlans');

      cy.visit(basePath);
      cy.wait('@getMe');

      // Fill form and search
      cy.get('input[id="startDate"]').type('2025-12-17');
      cy.get('input[id="endDate"]').type('2025-12-19');
      cy.get('input[id="vesselImo"]').type('1234567');
      cy.get('button[type="submit"]').click();
      cy.wait('@getPlans');

      // Verify table is present
      cy.get('table').should('exist');

      // Clear
      cy.get('button').contains(/clear/i).click();

      // Verify form is cleared
      cy.get('input[id="startDate"]').should('have.value', '');
      cy.get('input[id="endDate"]').should('have.value', '');
      cy.get('input[id="vesselImo"]').should('have.value', '');

      // Should show initial state again
      cy.get('table').should('not.exist');
      cy.contains('h3', /search/i).should('exist');
    });
  });

  describe('Export Functionality', () => {
    it('enables export button when results exist', () => {
      cy.intercept('GET', '**/oem-api/operationplans/date-range?startDate=2025-12-17', {
        statusCode: 200,
        body: [sampleOperationPlans[0]]
      }).as('getPlans');

      cy.visit(basePath);
      cy.wait('@getMe');
      cy.get('input[id="startDate"]').type('2025-12-17');
      cy.get('button[type="submit"]').click();
      cy.wait('@getPlans');

      // Export button should be enabled
      cy.get('button').contains(/export/i).should('not.be.disabled');
    });

    it('disables export button when no results', () => {
      cy.visit(basePath);
      cy.wait('@getMe');

      // Export button should be disabled initially
      cy.get('button').contains(/export/i).should('be.disabled');
    });
  });

  describe('No Results State', () => {
    it('shows no results message when search returns empty', () => {
      cy.intercept('GET', '**/oem-api/operationplans/date-range?startDate=2025-12-20', {
        statusCode: 200,
        body: []
      }).as('getEmpty');

      cy.visit(basePath);
      cy.wait('@getMe');
      cy.get('input[id="startDate"]').type('2025-12-20');
      cy.get('button[type="submit"]').click();
      cy.wait('@getEmpty');

      // Should show no results message
      cy.get('.no-results').should('exist');
      cy.get('table').should('not.exist');
    });
  });

  describe('Error Handling', () => {
    it('displays error message on API failure', () => {
      cy.intercept('GET', '**/oem-api/operationplans/date-range?startDate=2025-12-17', {
        statusCode: 500,
        body: { message: 'Internal server error' }
      }).as('getError');

      cy.visit(basePath);
      cy.wait('@getMe');
      cy.get('input[id="startDate"]').type('2025-12-17');
      cy.get('button[type="submit"]').click();
      cy.wait('@getError');

      // Should show error message - wait a bit for the notification/error to appear
      cy.wait(500);
      // Check if error is visible (either in alert or notification)
      cy.get('body').should('contain.text', 'error');
    });

    it('handles network timeout gracefully', () => {
      cy.intercept('GET', '**/oem-api/operationplans/date-range?startDate=2025-12-17', {
        forceNetworkError: true
      }).as('getTimeout');

      cy.visit(basePath);
      cy.wait('@getMe');
      cy.get('input[id="startDate"]').type('2025-12-17');
      cy.get('button[type="submit"]').click();

      // Should show error state - wait a bit for the notification/error to appear
      cy.wait(500);
      // Check if error is visible (either in alert or notification)
      cy.get('body').should('contain.text', 'error');
    });
  });

  describe('Loading State', () => {
    it('shows loading indicator during search', () => {
      cy.intercept('GET', '**/oem-api/operationplans/date-range?startDate=2025-12-17', (req) => {
        req.reply({
          statusCode: 200,
          body: [sampleOperationPlans[0]],
          delay: 1000
        });
      }).as('getPlansDelayed');

      cy.visit(basePath);
      cy.wait('@getMe');
      cy.get('input[id="startDate"]').type('2025-12-17');
      cy.get('button[type="submit"]').click();

      // Should show loading state
      cy.contains(/loading/i).should('exist');
      cy.get('.spinner').should('exist');

      cy.wait('@getPlansDelayed');
      cy.get('.spinner').should('not.exist');
    });

    it('disables search button during loading', () => {
      cy.intercept('GET', '**/oem-api/operationplans/date-range?startDate=2025-12-17', (req) => {
        req.reply({
          statusCode: 200,
          body: [sampleOperationPlans[0]],
          delay: 1000
        });
      }).as('getPlansDelayed');

      cy.visit(basePath);
      cy.wait('@getMe');
      cy.get('input[id="startDate"]').type('2025-12-17');
      cy.get('button[type="submit"]').click();

      // Button should be disabled during loading
      cy.get('button[type="submit"]').should('be.disabled');

      cy.wait('@getPlansDelayed');
      cy.get('button[type="submit"]').should('not.be.disabled');
    });
  });

  describe('Date Validation', () => {
    it('prevents end date before start date', () => {
      cy.visit(basePath);
      cy.wait('@getMe');

      cy.get('input[id="startDate"]').type('2025-12-20');

      // End date input should have min constraint
      cy.get('input[id="endDate"]').should('have.attr', 'min', '2025-12-20');
    });

    it('prevents start date after end date', () => {
      cy.visit(basePath);
      cy.wait('@getMe');

      cy.get('input[id="endDate"]').type('2025-12-20');

      // Start date input should have max constraint
      cy.get('input[id="startDate"]').should('have.attr', 'max', '2025-12-20');
    });
  });
});

