/*
  VVE Create E2E tests

  Purpose:
  - End-to-end tests for the Vessel Visit Execution (VVE) create page.

  Behavior:
  - Tests form validation (required fields).
  - Tests successful VVE creation with valid data.
  - Tests error handling when creation fails.
  - Tests VVN selection and details display.

  Notes:
  - The tests stub translations (`/i18n/*.json`), `/api/me`, and VVE endpoints.
  - Uses sample VVN data to test VVN selection.
*/

describe('VVE - Create E2E', () => {
  const basePath = '/vessel-visit-executions/create';

  // Sample approved VVNs based on actual data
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

  beforeEach(() => {
    // Force English translations
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '**/i18n/*.json', (req) => {
        req.reply({ statusCode: 200, body: en, headers: { 'content-type': 'application/json' } });
      });
    });

    // Stub /api/me with LogisticsOperator role
    cy.intercept('GET', '**/api/me', {
      statusCode: 200,
      body: { id: 'operator-1', email: 'operator@local', role: 'LogisticsOperator', name: 'E2E Operator' }
    }).as('getMe');

    // Stub VVN list endpoint to return approved VVNs
    cy.intercept('GET', '**/api/VesselVisitNotification*', {
      statusCode: 200,
      body: sampleVVNs
    }).as('getVVNs');
  });

  it('loads the create form and displays approved VVNs in dropdown', () => {
    cy.visit(basePath);
    cy.wait(['@getMe', '@getVVNs']);

    // Form should exist
    cy.get('form').should('exist');

    // VVN select should exist
    cy.get('select#vvnId').should('exist');

    // Should have options for approved VVNs (at least 3: empty option + 2 VVNs)
    cy.get('select#vvnId option').should('have.length.at.least', 3);

    // Check that the select contains the VVN IDs
    cy.get('select#vvnId').should('contain', '2025-APRAM-000003');
    cy.get('select#vvnId').should('contain', '2025-APRAM-000005');

    // Arrival time input should exist and have a default value matching current date/time
    cy.get('input#arrivalTime').should('exist').invoke('val').then((value) => {
      const valueStr = value as string;

      // Should not be empty
      expect(valueStr).to.not.be.empty;

      // Should match datetime-local format
      expect(valueStr).to.match(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);

      // Parse the input date
      const inputDate = new Date(valueStr);
      const now = new Date();

      // Should be close to current system date/time (within 24 hours to account for timezone)
      const diffHours = Math.abs(now.getTime() - inputDate.getTime()) / (1000 * 60 * 60);
      expect(diffHours).to.be.lessThan(24);

      // Should have the same year, month, and day
      expect(inputDate.getFullYear()).to.equal(now.getFullYear());
      expect(inputDate.getMonth()).to.equal(now.getMonth());
      expect(inputDate.getDate()).to.equal(now.getDate());
    });
  });

  it('shows validation error when submitting without required fields', () => {
    cy.visit(basePath);
    cy.wait('@getVVNs');

    // Clear the arrival time and trigger validation
    cy.get('input#arrivalTime').clear().blur();

    // Button should be disabled when form is invalid
    cy.get('button[type="submit"]').should('be.disabled');

    // Validation error should appear (div.error contains small element)
    cy.get('.error small').should('be.visible');
  });

  it('displays selected VVN details when a VVN is selected', () => {
    cy.visit(basePath);
    cy.wait('@getVVNs');

    // Select VVN 2025-APRAM-000005 (has dock D2)
    cy.get('select#vvnId').select('2025-APRAM-000005');

    // VVN details should be displayed
    cy.get('.vvn-details').should('be.visible');
    cy.contains('2345674').should('exist');
    cy.contains('D2').should('exist');
  });

  it('validates arrival time is required', () => {
    cy.visit(basePath);
    cy.wait('@getVVNs');

    // Select a VVN
    cy.get('select#vvnId').select('2025-APRAM-000005');

    // Clear arrival time and trigger validation
    cy.get('input#arrivalTime').clear().blur();

    // Button should be disabled
    cy.get('button[type="submit"]').should('be.disabled');

    // Validation error should appear (div.error contains small element)
    cy.get('.error small').should('be.visible');
  });

  it('shows loading state while fetching VVNs', () => {
    // Delay the VVN response
    cy.intercept('GET', '**/api/VesselVisitNotification*', (req) => {
      req.reply({
        statusCode: 200,
        body: sampleVVNs,
        delay: 1000
      });
    }).as('getVVNsSlow');

    cy.visit(basePath);

    // Loading indicator should be visible
    cy.get('.loading').should('exist');

    cy.wait('@getVVNsSlow');

    // Loading should disappear and select should be populated
    cy.get('select#vvnId option').should('have.length.at.least', 2);
  });

  it('shows error message when loading VVNs fails', () => {
    // Stub with error response
    cy.intercept('GET', '**/api/VesselVisitNotification*', {
      statusCode: 500,
      body: { error: 'Internal server error' }
    }).as('getVVNsError');

    cy.visit(basePath);
    cy.wait('@getVVNsError');

    // Error message should be displayed (uses .error class)
    cy.get('.error').should('exist');
  });

  it('filters and shows only approved VVNs in the dropdown', () => {
    // Add a non-approved VVN to test filtering
    const mixedVVNs = [
      ...sampleVVNs,
      {
        vesselVisitNotificationId: 'VVN-NOT-APPROVED',
        vesselIMO: 'IMO9999999',
        vvnStatus: 'NEW',
        dateArrival: { date: '2025-12-30' },
        dateDeparture: { date: '2026-01-01' },
        assignedDock: null
      }
    ];

    cy.intercept('GET', '**/api/VesselVisitNotification*', {
      statusCode: 200,
      body: mixedVVNs
    }).as('getVVNsMixed');

    cy.visit(basePath);
    cy.wait('@getVVNsMixed');

    // Only approved VVNs should appear in dropdown
    cy.get('select#vvnId').should('contain', '2025-APRAM-000003');
    cy.get('select#vvnId').should('contain', '2025-APRAM-000005');
    cy.get('select#vvnId').should('not.contain', 'VVN-NOT-APPROVED');
  });

  it('formats VVN dates correctly in the details display', () => {
    cy.visit(basePath);
    cy.wait('@getVVNs');

    // Select VVN 2025-APRAM-000005
    cy.get('select#vvnId').select('2025-APRAM-000005');

    // Check if dates are displayed
    cy.contains('2025-12-23').should('exist');
    cy.contains('2025-12-25').should('exist');
  });

  it('updates selected VVN details when switching between VVNs', () => {
    cy.visit(basePath);
    cy.wait('@getVVNs');

    // Select first VVN (2025-APRAM-000003 has dock D1)
    cy.get('select#vvnId').select('2025-APRAM-000003');
    cy.contains('2345674').should('exist');
    cy.contains('D1').should('exist');
    cy.contains('2025-12-17').should('exist');

    // Select second VVN (2025-APRAM-000005 has dock D2)
    cy.get('select#vvnId').select('2025-APRAM-000005');
    cy.contains('2345674').should('exist');
    cy.contains('D2').should('exist');
    cy.contains('2025-12-23').should('exist');

    // First VVN's date should not be visible anymore
    cy.contains('2025-12-17').should('not.exist');
  });

  it('sets default arrival time to current date and time', () => {
    cy.visit(basePath);
    cy.wait('@getVVNs');

    // Arrival time input should have a default value
    cy.get('input#arrivalTime').invoke('val').then((value) => {
      const valueStr = value as string;

      // Should not be empty
      expect(valueStr).to.not.be.empty;

      // Should match datetime-local format
      expect(valueStr).to.match(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);

      // Parse the input date
      const inputDate = new Date(valueStr);
      const now = new Date();

      // Should be close to current system date/time (within 24 hours to account for timezone)
      const diffHours = Math.abs(now.getTime() - inputDate.getTime()) / (1000 * 60 * 60);
      expect(diffHours).to.be.lessThan(24);

      // Should have the same year, month, and day
      expect(inputDate.getFullYear()).to.equal(now.getFullYear());
      expect(inputDate.getMonth()).to.equal(now.getMonth());
      expect(inputDate.getDate()).to.equal(now.getDate());
    });
  });

  it('handles error when VVE creation fails', () => {
    cy.visit(basePath);
    cy.wait('@getVVNs');

    // Stub the create endpoint with error - USE CORRECT URL
    cy.intercept('POST', '**/oem-api/vessel-visit-executions', {
      statusCode: 400,
      body: {
        error: 'Bad Request',
        message: 'VVE already exists for this VVN'
      }
    }).as('createVVEError');

    // Small wait to ensure intercept is registered
    cy.wait(100);

    // Select a VVN
    cy.get('select#vvnId').select('2025-APRAM-000005');

    // Set arrival time
    cy.get('input#arrivalTime').clear().type('2025-12-23T08:00');

    // Wait for form to be valid
    cy.get('button[type="submit"]').should('not.be.disabled');

    // Submit the form
    cy.get('button[type="submit"]').click();

    // Wait for error response
    cy.wait('@createVVEError');

    // Error message should be displayed (uses .error class)
    cy.get('.error').should('be.visible');
  });

  it('sends ISO formatted date in the POST request and verifies VVE was created', () => {
    cy.visit(basePath);
    cy.wait('@getVVNs');

    const createdVveId = '2025-APRAM-VVE000001';
    const createdVvnId = '2025-APRAM-000005';

    // Setup intercept for POST - USE CORRECT URL
    cy.intercept('POST', '**/oem-api/vessel-visit-executions', (req) => {
      // Verify ISO format with timezone
      expect(req.body.arrivalTime).to.match(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}.\d{3}Z$/);

      req.reply({
        statusCode: 201,
        body: {
          message: 'VVE created successfully',
          data: {
            vveId: createdVveId,
            vvnId: req.body.vvnId,
            vesselIMO: '2345674',
            arrivalTime: req.body.arrivalTime,
            userId: 'operator-1',
            status: 'InProgress'
          }
        }
      });
    }).as('createVVE');

    // Setup intercept for GET list to verify VVE was created
    cy.intercept('GET', '**/oem-api/vessel-visit-executions', {
      statusCode: 200,
      body: {
        count: 1,
        data: [
          {
            vveId: createdVveId,
            vvnId: createdVvnId,
            vesselIMO: '2345674',
            arrivalTime: '2025-12-23T08:00:00.000Z',
            userId: 'operator-1',
            status: 'InProgress'
          }
        ]
      }
    }).as('getVVEList');

    // Small wait to ensure intercepts are registered
    cy.wait(100);

    // Now fill the form
    cy.get('select#vvnId').select(createdVvnId);
    cy.get('input#arrivalTime').clear().type('2025-12-23T08:00');

    // Wait for form to be valid
    cy.get('button[type="submit"]').should('not.be.disabled');

    cy.get('button[type="submit"]').click();

    // Wait for creation
    cy.wait('@createVVE');

    // Should redirect to the list page
    cy.url().should('include', '/vessel-visit-executions');
    cy.url().should('not.include', '/create');

    // Wait for list to load
    cy.wait('@getVVEList');

    // Verify the created VVE appears in the list
    cy.contains(createdVveId).should('exist');
    cy.contains('2345674').should('exist'); // vesselIMO

    // Verify it's in a table row
    cy.get('table tbody tr').should('have.length', 1);
    cy.get('table tbody tr').first().within(() => {
      cy.contains(createdVveId).should('exist');
      cy.contains('2345674').should('exist');
      // Status is translated, so just check a status badge exists
      cy.get('.status-badge').should('exist');
    });
  });
});
