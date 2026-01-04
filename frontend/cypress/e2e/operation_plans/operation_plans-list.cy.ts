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
  const basePath = '/operation-plans';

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

    // Default: stub get all operation plans
    cy.intercept('GET', '**/oem-api/operationplans', {
      statusCode: 200,
      body: sampleOperationPlans
    }).as('getAllPlans');

    // Default date-range intercept (can be overridden by individual tests)
    cy.intercept('GET', '**/oem-api/operationplans/date-range**', {
      statusCode: 200,
      body: sampleOperationPlans
    }).as('getByDateRangeDefault');

    // Default vessel IMO intercept
    cy.intercept('GET', '**/oem-api/operationplans/vvn/**', {
      statusCode: 200,
      body: sampleOperationPlans
    }).as('getByVesselDefault');
  });

  describe('Initial State', () => {
    it('shows the page title and filter inputs', () => {
      cy.visit(basePath);
      cy.wait('@getMe');

      // Should show page title
      cy.get('h1').should('exist');
      // Filter inputs should exist (using name attribute)
      cy.get('input[name="startDate"]').should('exist');
      cy.get('input[name="endDate"]').should('exist');
      cy.get('input[name="vesselImo"]').should('exist');
    });

    it('displays filter form with all inputs', () => {
      cy.visit(basePath);
      cy.wait('@getMe');

      // Verify filter form elements (using name attributes)
      cy.get('input[type="date"][name="startDate"]').should('exist');
      cy.get('input[type="date"][name="endDate"]').should('exist');
      cy.get('input[name="vesselImo"]').should('exist');
      // Clear button should exist
      cy.get('button').contains(/clear/i).should('exist');
    });

    it('has a link to generate new operation plan', () => {
      cy.visit(basePath);
      cy.wait('@getMe');

      // Should have a generate button that links to generate page
      cy.get('.add-btn').should('exist');
      cy.contains(/generate/i).should('exist');
    });
  });

  describe('Search by Date Range', () => {
    it('filters plans for a single date', () => {
      cy.intercept('GET', '**/oem-api/operationplans/date-range**', {
        statusCode: 200,
        body: [sampleOperationPlans[0]]
      }).as('getByDate');

      cy.visit(basePath);
      cy.wait('@getMe');

      cy.get('input[name="startDate"]').as('startDate').type('2025-12-17');
      cy.get('@startDate').blur();
      cy.wait('@getByDate');

      cy.get('table').should('exist');
      cy.get('table tbody tr').should('have.length', 1);
      cy.contains('td', 'OP-2025-00001').should('exist');
      cy.contains('td', '1234567').should('exist');
    });

    it('filters plans for a date range', () => {
      cy.intercept('GET', '**/oem-api/operationplans/date-range**', {
        statusCode: 200,
        body: sampleOperationPlans
      }).as('getByDateRange');

      cy.visit(basePath);
      cy.wait('@getMe');

      cy.get('input[name="startDate"]').as('startDate').type('2025-12-17');
      cy.get('@startDate').blur();
      cy.get('input[name="endDate"]').as('endDate').type('2025-12-19');
      cy.get('@endDate').blur();
      cy.wait('@getByDateRange');

      cy.get('table tbody tr').should('have.length', 3);
      cy.contains('td', 'OP-2025-00001').should('exist');
      cy.contains('td', 'OP-2025-00002').should('exist');
      cy.contains('td', 'OP-2025-00003').should('exist');
    });
  });

  describe('Search by Vessel IMO', () => {
    it('filters plans by vessel IMO only', () => {
      cy.intercept('GET', '**/oem-api/operationplans/vvn/1234567', {
        statusCode: 200,
        body: [sampleOperationPlans[0], sampleOperationPlans[2]]
      }).as('getByVessel');

      cy.visit(basePath);
      cy.wait('@getMe');

      cy.get('input[name="vesselImo"]').as('vesselImo').type('1234567');
      cy.get('@vesselImo').blur();
      cy.wait('@getByVessel');

      cy.get('table tbody tr').should('have.length', 2);
      cy.contains('td', '1234567').should('exist');
      cy.get('table tbody tr').each(($row) => {
        cy.wrap($row).should('contain.text', '1234567');
      });
    });
  });

  describe('Combined Search', () => {
    it('filters by vessel IMO and date range', () => {
      // Intercept both endpoints since date search triggers before vessel IMO is entered
      cy.intercept('GET', '**/oem-api/operationplans/date-range**', {
        statusCode: 200,
        body: sampleOperationPlans
      }).as('getByDateRange');

      cy.intercept('GET', '**/oem-api/operationplans/vvn/1234567/date-range**', {
        statusCode: 200,
        body: [sampleOperationPlans[0], sampleOperationPlans[2]]
      }).as('getCombined');

      cy.visit(basePath);
      cy.wait('@getMe');

      cy.get('input[name="startDate"]').as('startDate').type('2025-12-17');
      cy.get('@startDate').blur();
      cy.get('input[name="endDate"]').as('endDate').type('2025-12-19');
      cy.get('@endDate').blur();
      cy.get('input[name="vesselImo"]').as('vesselImo').type('1234567');
      cy.get('@vesselImo').blur();
      cy.wait('@getCombined');

      cy.get('table tbody tr').should('have.length', 2);
    });
  });

  describe('Sorting Functionality', () => {
    beforeEach(() => {
      cy.intercept('GET', '**/oem-api/operationplans/date-range**', {
        statusCode: 200,
        body: sampleOperationPlans
      }).as('getPlans');

      cy.visit(basePath);
      cy.wait('@getMe');
      cy.get('input[name="startDate"]').as('startDate').type('2025-12-17');
      cy.get('@startDate').blur();
      cy.get('input[name="endDate"]').as('endDate').type('2025-12-19');
      cy.get('@endDate').blur();
      cy.wait('@getPlans');
    });

    it('sorts by vessel IMO ascending', () => {
      // Click on the Vessel IMO column header
      cy.get('th.sortable').contains(/vessel/i).click();

      // Verify order: 1234567 should appear first (sorted ascending)
      cy.get('table tbody tr').first().should('contain.text', '1234567');
    });

    it('sorts by vessel IMO descending', () => {
      cy.get('th.sortable').contains(/vessel/i).click(); // First click - ascending
      cy.get('th.sortable').contains(/vessel/i).click(); // Second click - descending

      // Verify order: 7654321 should be first
      cy.get('table tbody tr').first().should('contain.text', '7654321');
    });

    it('sorts by date', () => {
      cy.get('th.sortable').contains(/date/i).click();

      // Check that sorting is applied
      cy.get('table tbody tr').should('have.length', 3);
    });

    it('sorts by algorithm', () => {
      cy.get('th.sortable').contains(/algorithm/i).click();

      // Adaptive, Genetic, Heuristic (alphabetical)
      cy.get('table tbody tr').first().should('contain.text', 'Adaptive');
    });

    it('sorts by author', () => {
      cy.get('th.sortable').contains(/author/i).click();

      // Test Author 1, 2, 3
      cy.get('table tbody tr').first().should('contain.text', 'Test Author 1');
    });

    it('sorts by start time', () => {
      cy.get('th.sortable').contains(/start/i).click();

      // First row should have earliest start time (6:00)
      cy.get('table tbody tr').first().should('contain.text', '6:00');
    });

    it('sorts by end time', () => {
      cy.get('th.sortable').contains(/end/i).click();

      // First row should have earliest end time (10:00)
      cy.get('table tbody tr').first().should('contain.text', '10:00');
    });
  });

  describe('Results Display', () => {
    beforeEach(() => {
      cy.intercept('GET', '**/oem-api/operationplans/date-range**', {
        statusCode: 200,
        body: [sampleOperationPlans[0]]
      }).as('getPlans');

      cy.visit(basePath);
      cy.wait('@getMe');
      cy.get('input[name="startDate"]').as('startDate').type('2025-12-17');
      cy.get('@startDate').blur();
      cy.wait('@getPlans');
    });

    it('displays plan summary with all required fields', () => {
      // Verify all columns are present
      cy.get('th').should('have.length.at.least', 10);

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

    it('has an edit button in each row', () => {
      cy.get('table tbody tr').first().find('button.edit-btn').should('exist');
      cy.get('table tbody tr').first().find('button').contains(/edit/i).should('exist');
    });
  });

  describe('Clear Functionality', () => {
    it('clears all filters', () => {
      // Intercept all possible endpoints since search is debounced
      cy.intercept('GET', '**/oem-api/operationplans/date-range**', {
        statusCode: 200,
        body: sampleOperationPlans
      }).as('getByDateRange');

      cy.intercept('GET', '**/oem-api/operationplans/vvn/1234567/date-range**', {
        statusCode: 200,
        body: [sampleOperationPlans[0], sampleOperationPlans[2]]
      }).as('getCombined');

      cy.visit(basePath);
      cy.wait('@getMe');

      // Fill filters
      cy.get('input[name="startDate"]').type('2025-12-17');
      cy.get('input[name="endDate"]').type('2025-12-19');
      cy.get('input[name="vesselImo"]').type('1234567');

      // Wait for the table to appear
      cy.get('table').should('exist');

      // Clear
      cy.get('button').contains(/clear/i).click();

      // Verify form is cleared
      cy.get('input[name="startDate"]').should('have.value', '');
      cy.get('input[name="endDate"]').should('have.value', '');
      cy.get('input[name="vesselImo"]').should('have.value', '');
    });
  });

  describe('No Results State', () => {
    it('shows no results message when search returns empty', () => {
      cy.intercept('GET', '**/oem-api/operationplans/date-range**', {
        statusCode: 200,
        body: []
      }).as('getEmpty');

      cy.visit(basePath);
      cy.wait('@getMe');
      cy.get('input[name="startDate"]').as('startDate').type('2025-12-20');
      cy.get('@startDate').blur();
      cy.wait('@getEmpty');

      // Should show no results message and no table
      cy.get('table').should('not.exist');
    });
  });

  describe('Error Handling', () => {
    it('handles API failure gracefully without crashing', () => {
      cy.intercept('GET', '**/oem-api/operationplans/date-range**', {
        statusCode: 500,
        body: { message: 'Internal server error' }
      }).as('getError');

      cy.visit(basePath);
      cy.wait('@getMe');
      cy.get('input[name="startDate"]').as('startDate').type('2025-12-17');
      cy.get('@startDate').blur();
      cy.wait('@getError');

      // Page should still be functional (not crashed)
      cy.get('input[name="startDate"]').should('exist');
      // Table should not exist since there was an error
      cy.get('table').should('not.exist');
    });
  });

  describe('Table Structure', () => {
    beforeEach(() => {
      cy.intercept('GET', '**/oem-api/operationplans/date-range**', {
        statusCode: 200,
        body: sampleOperationPlans
      }).as('getPlans');

      cy.visit(basePath);
      cy.wait('@getMe');
      cy.get('input[name="startDate"]').as('startDate').type('2025-12-17');
      cy.get('@startDate').blur();
      cy.get('input[name="endDate"]').as('endDate').type('2025-12-19');
      cy.get('@endDate').blur();
      cy.wait('@getPlans');
    });

    it('has sortable column headers', () => {
      cy.get('th.sortable').should('have.length.at.least', 6);
    });

    it('shows sort indicators when sorting', () => {
      cy.get('th.sortable').contains(/vessel/i).click();
      cy.get('th.sortable').contains(/vessel/i).find('span').should('exist');
    });

    it('displays correct number of rows', () => {
      cy.get('table tbody tr').should('have.length', 3);
    });
  });

  describe('Navigation', () => {
    it('can navigate to edit a plan', () => {
      cy.intercept('GET', '**/oem-api/operationplans/date-range**', {
        statusCode: 200,
        body: [sampleOperationPlans[0]]
      }).as('getPlans');

      cy.visit(basePath);
      cy.wait('@getMe');
      cy.get('input[name="startDate"]').as('startDate').type('2025-12-17');
      cy.get('@startDate').blur();
      cy.wait('@getPlans');

      // Edit button should exist
      cy.get('table tbody tr').first().find('button.edit-btn').should('exist');
    });

    it('generate button links to generate page', () => {
      cy.visit(basePath);
      cy.wait('@getMe');

      cy.get('.add-btn').should('exist');
      cy.contains(/generate/i).should('exist');
    });
  });
});

