/*
  Operation Plans - Generate Single-Crane E2E

  Approach:
  - Force English translations via wildcard i18n intercept.
  - Stub /api/me with an authorized role to pass guards.
  - Stub backend endpoints for VVNs, docks, cranes, staff, and single-crane algorithm.
  - Verify UI flow: date selection, dock/crane/staff filters, vessel configuration modal,
    run algorithm, and save plan.
  - Unlike multi-crane, this does NOT include crane utilization summary table.
*/

describe('Operation Plans - Generate Single-Crane E2E', () => {
  const basePath = '/operation-plans/single-crane';

  // Sample data
  const sampleVVNs = [
    {
      vesselVisitNotificationId: 'VVN001',
      vesselIMO: 'IMO1234567',
      vesselName: 'Vessel Alpha',
      submissionDate: '20/12/2025',
      assignedDock: 'DOCK01',
      status: 'Approved',
      cargoManifest: {
        id: 'CM001',
        loading: true,
        unloading: true
      }
    },
    {
      vesselVisitNotificationId: 'VVN002',
      vesselIMO: 'IMO7654321',
      vesselName: 'Vessel Beta',
      submissionDate: '20/12/2025',
      assignedDock: 'DOCK01',
      status: 'Approved',
      cargoManifest: {
        id: 'CM002',
        loading: true,
        unloading: true
      }
    }
  ];

  const sampleDocks = [
    { dockId: 'DOCK01', dockName: 'Dock Alpha', location: 'North Pier' },
    { dockId: 'DOCK02', dockName: 'Dock Beta', location: 'South Pier' }
  ];

  const sampleCranes = [
    { PhysicalResourceId: 'CRANE01', Description: 'Crane 1' },
    { PhysicalResourceId: 'CRANE02', Description: 'Crane 2' }
  ];

  const sampleStaff = [
    { id: 'STAFF01', name: 'John Doe' },
    { id: 'STAFF02', name: 'Jane Smith' }
  ];

  const sampleSingleCraneResult = {
    planDate: '2025-12-20',
    sequenceTriplets: [
      {
        vesselIMO: 'IMO1234567',
        inUnload: 8,
        estimatedDeparture: 15,
        unloadHours: 3,
        loadHours: 4
      },
      {
        vesselIMO: 'IMO7654321',
        inUnload: 15,
        estimatedDeparture: 20,
        unloadHours: 2,
        loadHours: 3
      }
    ],
    schedules: [
      {
        vesselIMO: 'IMO1234567',
        expectedArrivalHour: 8,
        expectedDepartureHour: 20,
        unloadHours: 3,
        loadHours: 4,
        assignedCraneIds: ['CRANE01'],
        assignedDockId: 'DOCK01',
        assignedStaffIds: ['STAFF01', 'STAFF02'],
        delayHours: 0,
        sequenceOrder: 1
      },
      {
        vesselIMO: 'IMO7654321',
        expectedArrivalHour: 10,
        expectedDepartureHour: 22,
        unloadHours: 2,
        loadHours: 3,
        assignedCraneIds: ['CRANE01'],
        assignedDockId: 'DOCK01',
        assignedStaffIds: ['STAFF01'],
        delayHours: 5,
        sequenceOrder: 2
      }
    ],
    totalDelayHours: 5
  };

  beforeEach(() => {
    // i18n
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '**/i18n/*.json', (req) => req.reply({ statusCode: 200, body: en, headers: { 'content-type': 'application/json' } }));
    });

    // Auth - Use robust intercept that handles all /api/me requests
    cy.intercept({ method: 'GET', url: '**/api/me' }, (req) => {
      req.reply({ statusCode: 200, body: { id: 'E2E-ADMIN', name: 'Admin User', role: 'Admin', roles: ['Admin'] } });
    }).as('getMe');

    // Default intercept to prevent 401 errors for cranes endpoint
    cy.intercept('GET', '**/api/PhysicalResource/assigned/dock/*/cranes', { statusCode: 200, body: sampleCranes });

    // Stub initial API calls made by component on load
    cy.intercept('GET', '**/api/Dock', { statusCode: 200, body: sampleDocks }).as('getDocksInit');
    cy.intercept('GET', '**/api/PhysicalResource', { statusCode: 200, body: [] }).as('getPhysicalResources');
  });

  it('should load the single-crane generate page', () => {
    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.contains('h1', /Operation Plan with 1 Crane/i).should('exist');
    cy.get('input[type="date"]').should('exist').should('not.be.disabled');
  });

  it('should fetch VVNs and approved docks when date is selected', () => {
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: sampleVVNs }).as('getVVNs');
    cy.intercept('GET', '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**', { statusCode: 200, body: [{ dockId: 'DOCK01', dockName: 'Dock Alpha', count: 2 }] }).as('getApprovedDocks');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.get('input[type="date"]').as('dateInput');
    cy.get('@dateInput').should('not.be.disabled');
    cy.get('@dateInput').clear();
    cy.get('@dateInput').type('2025-12-20');
    cy.get('@dateInput').blur();
    cy.wait('@getApprovedDocks');

    // Should show dock selector
    cy.get('select').should('exist');
    cy.contains('Dock Alpha').should('exist');
  });

  it('should fetch cranes when dock is selected', () => {
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: sampleVVNs }).as('getVVNs');
    cy.intercept('GET', '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**', { statusCode: 200, body: [{ dockId: 'DOCK01', dockName: 'Dock Alpha', count: 2 }] }).as('getApprovedDocks');
    cy.intercept('GET', '**/api/PhysicalResource/assigned/dock/*/cranes', { statusCode: 200, body: sampleCranes }).as('getCranes');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.get('input[type="date"]').as('dateInput');
    cy.get('@dateInput').should('not.be.disabled');
    cy.get('@dateInput').clear();
    cy.get('@dateInput').type('2025-12-20');
    cy.get('@dateInput').blur();
    cy.wait('@getApprovedDocks');

    // Wait for select to have options before selecting
    cy.get('select option').should('have.length.gt', 1);
    cy.get('select').select('Dock Alpha');
    cy.wait(['@getVVNs', '@getCranes']);

    // Should show crane dropdown selector (single selection)
    cy.get('select').eq(1).should('exist');
    cy.get('select').eq(1).find('option').should('contain', 'Crane 1');
  });

  it('should fetch staff when crane is selected', () => {
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: sampleVVNs }).as('getVVNs');
    cy.intercept('GET', '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**', { statusCode: 200, body: [{ dockId: 'DOCK01', dockName: 'Dock Alpha', count: 2 }] }).as('getApprovedDocks');
    cy.intercept('GET', '**/api/PhysicalResource/assigned/dock/*/cranes', { statusCode: 200, body: sampleCranes }).as('getCranes');
    cy.intercept('GET', '**/api/Staff/assigned/*', { statusCode: 200, body: sampleStaff }).as('getStaff1');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.get('input[type="date"]').as('dateInput');
    cy.get('@dateInput').should('not.be.disabled');
    cy.get('@dateInput').clear();
    cy.get('@dateInput').type('2025-12-20');
    cy.get('@dateInput').blur();
    cy.wait('@getApprovedDocks');

    // Select dock to trigger VVN fetch
    cy.get('select').select('Dock Alpha');
    cy.wait(['@getVVNs', '@getCranes']);

    // Select first crane (dropdown instead of radio button)
    cy.get('select').eq(1).select('Crane 1');
    cy.wait('@getStaff1');

    // Should show staff section
    cy.contains('John Doe').should('exist');
    cy.contains('Jane Smith').should('exist');
  });

  it('should display vessel list with configure buttons', () => {
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: sampleVVNs }).as('getVVNs');
    cy.intercept('GET', '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**', { statusCode: 200, body: [{ dockId: 'DOCK01', dockName: 'Dock Alpha', count: 2 }] }).as('getApprovedDocks');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.get('input[type="date"]').as('dateInput');
    cy.get('@dateInput').should('not.be.disabled');
    cy.get('@dateInput').clear();
    cy.get('@dateInput').type('2025-12-20');
    cy.get('@dateInput').blur();
    cy.wait('@getApprovedDocks');

    // Select dock to trigger VVN fetch
    cy.get('select').select('Dock Alpha');
    cy.wait('@getVVNs');

    // Wait for vessel list to render
    cy.get('.vvn-list ul li').should('have.length', 2);

    // Should show vessel list
    cy.contains('IMO1234567').should('exist');
    cy.contains('IMO7654321').should('exist');
    cy.get('.vvn-list button').filter(':contains("Configure")').should('have.length', 2);
  });

  it('should open configuration modal for a vessel', () => {
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: sampleVVNs }).as('getVVNs');
    cy.intercept('GET', '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**', { statusCode: 200, body: [{ dockId: 'DOCK01', dockName: 'Dock Alpha', count: 2 }] }).as('getApprovedDocks');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.get('input[type="date"]').as('dateInput');
    cy.get('@dateInput').should('not.be.disabled');
    cy.get('@dateInput').clear();
    cy.get('@dateInput').type('2025-12-20');
    cy.get('@dateInput').blur();
    cy.wait('@getApprovedDocks');

    // Select dock to trigger VVN fetch
    cy.get('select').select('Dock Alpha');
    cy.wait('@getVVNs');

    // Wait for vessel list to render
    cy.get('.vvn-list ul li').should('have.length', 2);

    // Click configure on first vessel
    cy.contains('IMO1234567').parent().parent().find('button').contains(/configure/i).click();

    // Modal should be visible
    cy.get('.popup-dialog').should('be.visible');
    cy.contains('h2', 'IMO1234567').should('exist');
    cy.get('input[type="number"]').should('have.length.at.least', 4);
  });

  it('should validate required fields in configuration modal', () => {
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: sampleVVNs }).as('getVVNs');
    cy.intercept('GET', '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**', { statusCode: 200, body: [{ dockId: 'DOCK01', dockName: 'Dock Alpha', count: 2 }] }).as('getApprovedDocks');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.get('input[type="date"]').as('dateInput');
    cy.get('@dateInput').should('not.be.disabled');
    cy.get('@dateInput').clear();
    cy.get('@dateInput').type('2025-12-20');
    cy.get('@dateInput').blur();
    cy.wait('@getApprovedDocks');

    // Select dock to trigger VVN fetch
    cy.get('select').select('Dock Alpha');
    cy.wait('@getVVNs');

    // Wait for vessel list to render
    cy.get('.vvn-list ul li').should('have.length', 2);

    cy.contains('IMO1234567').parent().parent().find('button').contains(/configure/i).click();

    // Try to save without filling fields
    cy.contains('button', /save/i).click();

    // Should show validation errors
    cy.get('.error').should('exist');
    cy.get('.popup-dialog').should('be.visible'); // Modal should stay open
  });

  it('should save vessel configuration and mark as configured', () => {
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: sampleVVNs }).as('getVVNs');
    cy.intercept('GET', '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**', { statusCode: 200, body: [{ dockId: 'DOCK01', dockName: 'Dock Alpha', count: 2 }] }).as('getApprovedDocks');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.get('input[type="date"]').as('dateInput');
    cy.get('@dateInput').should('not.be.disabled');
    cy.get('@dateInput').clear();
    cy.get('@dateInput').type('2025-12-20');
    cy.get('@dateInput').blur();
    cy.wait('@getApprovedDocks');

    // Select dock to trigger VVN fetch
    cy.get('select').select('Dock Alpha');
    cy.wait('@getVVNs');

    // Wait for vessel list to render
    cy.get('.vvn-list ul li').should('have.length', 2);

    cy.contains('IMO1234567').parent().parent().find('button').contains(/configure/i).click();

    // Fill in the configuration
    cy.get('.popup-dialog').within(() => {
      cy.contains('label', /requested arrival/i).parent().find('input[type="number"]').clear().type('8');
      cy.contains('label', /latest departure/i).parent().find('input[type="number"]').clear().type('20');
      cy.get('.popup-field').contains('label', 'Unload hours').parent().find('input[type="number"]').clear().type('3');
      cy.get('.popup-field').contains('label', 'Load hours').parent().find('input[type="number"]').clear().type('4');
    });

    cy.get('.popup-dialog').contains('button', /save/i).click();

    // Wait for modal to close
    cy.get('.popup-dialog').should('not.exist');
    cy.contains('IMO1234567').parent().parent().contains('✓').should('exist');
  });

  it('should run optimal (bruteforce) algorithm and display results', () => {
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: sampleVVNs }).as('getVVNs');
    cy.intercept('GET', '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**', { statusCode: 200, body: [{ dockId: 'DOCK01', dockName: 'Dock Alpha', count: 2 }] }).as('getApprovedDocks');
    cy.intercept('GET', '**/api/PhysicalResource/assigned/dock/*/cranes', { statusCode: 200, body: sampleCranes }).as('getCranes');
    cy.intercept('GET', '**/api/Staff/assigned/*', { statusCode: 200, body: sampleStaff }).as('getStaff1');
    // Single-crane bruteforce endpoint: /run/bruteforce with dockId param
    cy.intercept('POST', '**/api/DockingSchedule/run/bruteforce?**', { statusCode: 200, body: sampleSingleCraneResult }).as('runBruteforce');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.get('input[type="date"]').as('dateInput');
    cy.get('@dateInput').should('not.be.disabled');
    cy.get('@dateInput').clear();
    cy.get('@dateInput').type('2025-12-20');
    cy.get('@dateInput').blur();
    cy.wait('@getApprovedDocks');

    // Select dock to trigger VVN fetch
    cy.get('select').select('Dock Alpha');
    cy.wait(['@getVVNs', '@getCranes']);

    // Wait for vessel list to render
    cy.get('.vvn-list ul li').should('have.length', 2);

    cy.get('select').eq(1).select('Crane 1');
    cy.wait('@getStaff1');

    cy.contains('label', 'John Doe').find('input[type="checkbox"]').check({ force: true });

    // Configure both vessels
    cy.contains('IMO1234567').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.contains('label', /requested arrival/i).parent().find('input[type="number"]').clear().type('8');
      cy.contains('label', /latest departure/i).parent().find('input[type="number"]').clear().type('20');
      cy.get('.popup-field').contains('label', 'Unload hours').parent().find('input[type="number"]').clear().type('3');
      cy.get('.popup-field').contains('label', 'Load hours').parent().find('input[type="number"]').clear().type('4');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    cy.contains('IMO7654321').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.contains('label', /requested arrival/i).parent().find('input[type="number"]').clear().type('10');
      cy.contains('label', /latest departure/i).parent().find('input[type="number"]').clear().type('22');
      cy.get('.popup-field').contains('label', 'Unload hours').parent().find('input[type="number"]').clear().type('2');
      cy.get('.popup-field').contains('label', 'Load hours').parent().find('input[type="number"]').clear().type('3');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    // Wait for run optimal button to be visible
    cy.contains('button', /generate optimal plan/i, { timeout: 10000 }).should('be.visible');

    // Run optimal (bruteforce) algorithm
    cy.contains('button', /generate optimal plan/i).click();
    cy.wait('@runBruteforce');

    // Wait for schedule table div to appear
    cy.get('.schedule-table', { timeout: 10000 }).should('exist');

    // Should display results table
    cy.get('.schedule-table table').should('exist');
    cy.get('.schedule-table table tbody tr').should('have.length.at.least', 2);

    // Check vessel data in table
    cy.contains('td', 'IMO1234567').should('exist');
    cy.contains('td', 'IMO7654321').should('exist');

    // Check total delay
    cy.contains(/total delay/i).parent().parent().contains('5').should('exist');

    // NOTE: Single-crane does NOT show crane utilization summary table
  });

  it('should run greedy algorithm and display results', () => {
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: sampleVVNs }).as('getVVNs');
    cy.intercept('GET', '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**', { statusCode: 200, body: [{ dockId: 'DOCK01', dockName: 'Dock Alpha', count: 2 }] }).as('getApprovedDocks');
    cy.intercept('GET', '**/api/PhysicalResource/assigned/dock/*/cranes', { statusCode: 200, body: sampleCranes }).as('getCranes');
    cy.intercept('GET', '**/api/Staff/assigned/*', { statusCode: 200, body: sampleStaff }).as('getStaff1');
    // Single-crane greedy endpoint: /run/singlecrane/greedy with dockId param
    cy.intercept('POST', '**/api/DockingSchedule/run?**', { statusCode: 200, body: sampleSingleCraneResult }).as('runGreedy');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.get('input[type="date"]').as('dateInput');
    cy.get('@dateInput').should('not.be.disabled');
    cy.get('@dateInput').clear();
    cy.get('@dateInput').type('2025-12-20');
    cy.get('@dateInput').blur();
    cy.wait('@getApprovedDocks');

    // Select dock to trigger VVN fetch
    cy.get('select').select('Dock Alpha');
    cy.wait(['@getVVNs', '@getCranes']);

    // Wait for vessel list to render
    cy.get('.vvn-list ul li').should('have.length', 2);

    cy.get('select').eq(1).select('Crane 1');
    cy.wait('@getStaff1');

    cy.contains('label', 'John Doe').find('input[type="checkbox"]').check({ force: true });

    // Configure both vessels
    cy.contains('IMO1234567').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.contains('label', /requested arrival/i).parent().find('input[type="number"]').clear().type('8');
      cy.contains('label', /latest departure/i).parent().find('input[type="number"]').clear().type('20');
      cy.get('.popup-field').contains('label', 'Unload hours').parent().find('input[type="number"]').clear().type('3');
      cy.get('.popup-field').contains('label', 'Load hours').parent().find('input[type="number"]').clear().type('4');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    cy.contains('IMO7654321').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.contains('label', /requested arrival/i).parent().find('input[type="number"]').clear().type('10');
      cy.contains('label', /latest departure/i).parent().find('input[type="number"]').clear().type('22');
      cy.get('.popup-field').contains('label', 'Unload hours').parent().find('input[type="number"]').clear().type('2');
      cy.get('.popup-field').contains('label', 'Load hours').parent().find('input[type="number"]').clear().type('3');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    // Wait for Generate Fast Plan button to be visible
    cy.contains('button', /Generate Fast Plan/i, { timeout: 10000 }).should('be.visible');

    // Generate Fast Plan algorithm
    cy.contains('button', /Generate Fast Plan/i).click();
    cy.wait('@runGreedy');

    // Wait for schedule table div to appear
    cy.get('.schedule-table', { timeout: 10000 }).should('exist');

    // Should display results table
    cy.get('.schedule-table table').should('exist');
    cy.get('.schedule-table table tbody tr').should('have.length.at.least', 2);

    // Check vessel data in table
    cy.contains('td', 'IMO1234567').should('exist');
    cy.contains('td', 'IMO7654321').should('exist');

    // Check total delay
    cy.contains(/total delay/i).parent().parent().contains('5').should('exist');

    // NOTE: Single-crane does NOT show crane utilization summary table
  });

  it('should enable save button after running optimal (bruteforce) algorithm', () => {
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: sampleVVNs }).as('getVVNs');
    cy.intercept('GET', '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**', { statusCode: 200, body: [{ dockId: 'DOCK01', dockName: 'Dock Alpha', count: 2 }] }).as('getApprovedDocks');
    cy.intercept('GET', '**/api/PhysicalResource/assigned/dock/*/cranes', { statusCode: 200, body: sampleCranes }).as('getCranes');
    cy.intercept('GET', '**/api/Staff/assigned/*', { statusCode: 200, body: sampleStaff }).as('getStaff1');
    cy.intercept('POST', '**/api/DockingSchedule/run/bruteforce?**', { statusCode: 200, body: sampleSingleCraneResult }).as('runBruteforce');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.get('input[type="date"]').as('dateInput');
    cy.get('@dateInput').should('not.be.disabled');
    cy.get('@dateInput').clear();
    cy.get('@dateInput').type('2025-12-20');
    cy.get('@dateInput').blur();
    cy.wait('@getApprovedDocks');

    // Select dock to trigger VVN fetch
    cy.get('select').select('Dock Alpha');
    cy.wait(['@getVVNs', '@getCranes']);

    // Wait for vessel list to render
    cy.get('.vvn-list ul li').should('have.length', 2);

    cy.get('select').eq(1).select('Crane 1');
    cy.wait('@getStaff1');

    cy.contains('label', 'John Doe').find('input[type="checkbox"]').check({ force: true });

    // Configure vessels
    cy.contains('IMO1234567').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.contains('label', /requested arrival/i).parent().find('input[type="number"]').clear().type('8');
      cy.contains('label', /latest departure/i).parent().find('input[type="number"]').clear().type('20');
      cy.get('.popup-field').contains('label', 'Unload hours').parent().find('input[type="number"]').clear().type('3');
      cy.get('.popup-field').contains('label', 'Load hours').parent().find('input[type="number"]').clear().type('4');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    cy.contains('IMO7654321').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.contains('label', /requested arrival/i).parent().find('input[type="number"]').clear().type('10');
      cy.contains('label', /latest departure/i).parent().find('input[type="number"]').clear().type('22');
      cy.get('.popup-field').contains('label', 'Unload hours').parent().find('input[type="number"]').clear().type('2');
      cy.get('.popup-field').contains('label', 'Load hours').parent().find('input[type="number"]').clear().type('3');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    // Wait for run optimal button to be visible
    cy.contains('button', /generate optimal plan/i, { timeout: 10000 }).should('be.visible');

    // Run optimal (bruteforce) algorithm
    cy.contains('button', /generate optimal plan/i).click();
    cy.wait('@runBruteforce');

    // Save button should now be visible and enabled (specific to bruteforce)
    cy.get('.save-actions button').contains(/save plan/i).should('exist').should('not.be.disabled');
  });

  it('should enable save button after running greedy algorithm', () => {
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: sampleVVNs }).as('getVVNs');
    cy.intercept('GET', '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**', { statusCode: 200, body: [{ dockId: 'DOCK01', dockName: 'Dock Alpha', count: 2 }] }).as('getApprovedDocks');
    cy.intercept('GET', '**/api/PhysicalResource/assigned/dock/*/cranes', { statusCode: 200, body: sampleCranes }).as('getCranes');
    cy.intercept('GET', '**/api/Staff/assigned/*', { statusCode: 200, body: sampleStaff }).as('getStaff1');
    cy.intercept('POST', '**/api/DockingSchedule/run?**', { statusCode: 200, body: sampleSingleCraneResult }).as('runGreedy');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.get('input[type="date"]').as('dateInput');
    cy.get('@dateInput').should('not.be.disabled');
    cy.get('@dateInput').clear();
    cy.get('@dateInput').type('2025-12-20');
    cy.get('@dateInput').blur();
    cy.wait('@getApprovedDocks');

    // Select dock to trigger VVN fetch
    cy.get('select').select('Dock Alpha');
    cy.wait(['@getVVNs', '@getCranes']);

    // Wait for vessel list to render
    cy.get('.vvn-list ul li').should('have.length', 2);

    cy.get('select').eq(1).select('Crane 1');
    cy.wait('@getStaff1');

    cy.contains('label', 'John Doe').find('input[type="checkbox"]').check({ force: true });

    // Configure vessels
    cy.contains('IMO1234567').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.contains('label', /requested arrival/i).parent().find('input[type="number"]').clear().type('8');
      cy.contains('label', /latest departure/i).parent().find('input[type="number"]').clear().type('20');
      cy.get('.popup-field').contains('label', 'Unload hours').parent().find('input[type="number"]').clear().type('3');
      cy.get('.popup-field').contains('label', 'Load hours').parent().find('input[type="number"]').clear().type('4');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    cy.contains('IMO7654321').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.contains('label', /requested arrival/i).parent().find('input[type="number"]').clear().type('10');
      cy.contains('label', /latest departure/i).parent().find('input[type="number"]').clear().type('22');
      cy.get('.popup-field').contains('label', 'Unload hours').parent().find('input[type="number"]').clear().type('2');
      cy.get('.popup-field').contains('label', 'Load hours').parent().find('input[type="number"]').clear().type('3');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    // Wait for Generate Fast Plan button to be visible
    cy.contains('button', /Generate Fast Plan/i, { timeout: 10000 }).should('be.visible');

    // Generate Fast Plan algorithm
    cy.contains('button', /Generate Fast Plan/i).click();
    cy.wait('@runGreedy');

    // Save button should now be visible and enabled
    cy.contains('button', /save plan/i).should('exist').should('not.be.disabled');
  });

  it('should save operation plan successfully after running optimal (bruteforce)', () => {
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: sampleVVNs }).as('getVVNs');
    cy.intercept('GET', '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**', { statusCode: 200, body: [{ dockId: 'DOCK01', dockName: 'Dock Alpha', count: 2 }] }).as('getApprovedDocks');
    cy.intercept('GET', '**/api/PhysicalResource/assigned/dock/*/cranes', { statusCode: 200, body: sampleCranes }).as('getCranes');
    cy.intercept('GET', '**/api/Staff/assigned/*', { statusCode: 200, body: sampleStaff }).as('getStaff1');
    cy.intercept('POST', '**/api/DockingSchedule/run/bruteforce?**', { statusCode: 200, body: sampleSingleCraneResult }).as('runBruteforce');
    cy.intercept('POST', '**/oem-api/operationplans/create/group', { statusCode: 200, body: { message: 'Success', count: 2 } }).as('savePlan');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.get('input[type="date"]').as('dateInput');
    cy.get('@dateInput').should('not.be.disabled');
    cy.get('@dateInput').clear();
    cy.get('@dateInput').type('2025-12-20');
    cy.get('@dateInput').blur();
    cy.wait('@getApprovedDocks');

    // Select dock to trigger VVN fetch
    cy.get('select').select('Dock Alpha');
    cy.wait(['@getVVNs', '@getCranes']);

    // Wait for vessel list to render
    cy.get('.vvn-list ul li').should('have.length', 2);

    cy.get('select').eq(1).select('Crane 1');
    cy.wait('@getStaff1');

    cy.contains('label', 'John Doe').find('input[type="checkbox"]').check({ force: true });

    // Configure vessels
    cy.contains('IMO1234567').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.contains('label', /requested arrival/i).parent().find('input[type="number"]').clear().type('8');
      cy.contains('label', /latest departure/i).parent().find('input[type="number"]').clear().type('20');
      cy.get('.popup-field').contains('label', 'Unload hours').parent().find('input[type="number"]').clear().type('3');
      cy.get('.popup-field').contains('label', 'Load hours').parent().find('input[type="number"]').clear().type('4');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    cy.contains('IMO7654321').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.contains('label', /requested arrival/i).parent().find('input[type="number"]').clear().type('10');
      cy.contains('label', /latest departure/i).parent().find('input[type="number"]').clear().type('22');
      cy.get('.popup-field').contains('label', 'Unload hours').parent().find('input[type="number"]').clear().type('2');
      cy.get('.popup-field').contains('label', 'Load hours').parent().find('input[type="number"]').clear().type('3');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    // Wait for run optimal button to be visible
    cy.contains('button', /generate optimal plan/i, { timeout: 10000 }).should('be.visible');

    // Run optimal (bruteforce) algorithm
    cy.contains('button', /generate optimal plan/i).click();
    cy.wait('@runBruteforce');

    // Wait for save button to appear
    cy.contains('button', /save plan/i, { timeout: 10000 }).should('be.visible').should('not.be.disabled');

    // Save plan
    cy.contains('button', /save plan/i).click();
    cy.wait('@savePlan');
  });

  it('should save operation plan successfully', () => {
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: sampleVVNs }).as('getVVNs');
    cy.intercept('GET', '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**', { statusCode: 200, body: [{ dockId: 'DOCK01', dockName: 'Dock Alpha', count: 2 }] }).as('getApprovedDocks');
    cy.intercept('GET', '**/api/PhysicalResource/assigned/dock/*/cranes', { statusCode: 200, body: sampleCranes }).as('getCranes');
    cy.intercept('GET', '**/api/Staff/assigned/*', { statusCode: 200, body: sampleStaff }).as('getStaff1');
    cy.intercept('POST', '**/api/DockingSchedule/run?**', { statusCode: 200, body: sampleSingleCraneResult }).as('runGreedy');
    cy.intercept('POST', '**/oem-api/operationplans/create/group', { statusCode: 200, body: { message: 'Success', count: 2 } }).as('savePlan');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.get('input[type="date"]').as('dateInput');
    cy.get('@dateInput').should('not.be.disabled');
    cy.get('@dateInput').clear();
    cy.get('@dateInput').type('2025-12-20');
    cy.get('@dateInput').blur();
    cy.wait('@getApprovedDocks');

    // Select dock to trigger VVN fetch
    cy.get('select').select('Dock Alpha');
    cy.wait(['@getVVNs', '@getCranes']);

    // Wait for vessel list to render
    cy.get('.vvn-list ul li').should('have.length', 2);

    cy.get('select').eq(1).select('Crane 1');
    cy.wait('@getStaff1');

    cy.contains('label', 'John Doe').find('input[type="checkbox"]').check({ force: true });

    // Configure vessels
    cy.contains('IMO1234567').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.contains('label', /requested arrival/i).parent().find('input[type="number"]').clear().type('8');
      cy.contains('label', /latest departure/i).parent().find('input[type="number"]').clear().type('20');
      cy.get('.popup-field').contains('label', 'Unload hours').parent().find('input[type="number"]').clear().type('3');
      cy.get('.popup-field').contains('label', 'Load hours').parent().find('input[type="number"]').clear().type('4');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    cy.contains('IMO7654321').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.contains('label', /requested arrival/i).parent().find('input[type="number"]').clear().type('10');
      cy.contains('label', /latest departure/i).parent().find('input[type="number"]').clear().type('22');
      cy.get('.popup-field').contains('label', 'Unload hours').parent().find('input[type="number"]').clear().type('2');
      cy.get('.popup-field').contains('label', 'Load hours').parent().find('input[type="number"]').clear().type('3');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    // Wait for Generate Fast Plan button to be visible
    cy.contains('button', /Generate Fast Plan/i, { timeout: 10000 }).should('be.visible');

    // Generate Fast Plan algorithm
    cy.contains('button', /Generate Fast Plan/i).click();
    cy.wait('@runGreedy');

    // Save plan
    cy.contains('button', /save plan/i).click();
    cy.wait('@savePlan');
  });

  it('should clear all data when clear button is clicked', () => {
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: sampleVVNs }).as('getVVNs');
    cy.intercept('GET', '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**', { statusCode: 200, body: [{ dockId: 'DOCK01', dockName: 'Dock Alpha', count: 2 }] }).as('getApprovedDocks');
    cy.intercept('GET', '**/api/PhysicalResource/assigned/dock/*/cranes', { statusCode: 200, body: sampleCranes }).as('getCranes');
    cy.intercept('GET', '**/api/Staff/assigned/*', { statusCode: 200, body: sampleStaff }).as('getStaff1');
    cy.intercept('POST', '**/api/DockingSchedule/run?**', { statusCode: 200, body: sampleSingleCraneResult }).as('runGreedy');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.get('input[type="date"]').as('dateInput');
    cy.get('@dateInput').should('not.be.disabled');
    cy.get('@dateInput').clear();
    cy.get('@dateInput').type('2025-12-20');
    cy.get('@dateInput').blur();
    cy.wait('@getApprovedDocks');

    // Select dock to trigger VVN fetch
    cy.get('select').select('Dock Alpha');
    cy.wait(['@getVVNs', '@getCranes']);

    // Wait for vessel list to render
    cy.get('.vvn-list ul li').should('have.length', 2);

    cy.get('select').eq(1).select('Crane 1');
    cy.wait('@getStaff1');

    cy.contains('label', 'John Doe').find('input[type="checkbox"]').check({ force: true });

    // Configure a vessel
    cy.contains('IMO1234567').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.contains('label', /requested arrival/i).parent().find('input[type="number"]').clear().type('8');
      cy.contains('label', /latest departure/i).parent().find('input[type="number"]').clear().type('20');
      cy.get('.popup-field').contains('label', 'Unload hours').parent().find('input[type="number"]').clear().type('3');
      cy.get('.popup-field').contains('label', 'Load hours').parent().find('input[type="number"]').clear().type('4');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    // Clear all
    cy.contains('button', /clear all/i).click({ force: true });

    // Results table should be empty or hidden
    cy.get('.schedule-table table tbody tr').should('not.exist');
  });

  it('should handle error when generating optimal (bruteforce) plan fails', () => {
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: sampleVVNs }).as('getVVNs');
    cy.intercept('GET', '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**', { statusCode: 200, body: [{ dockId: 'DOCK01', dockName: 'Dock Alpha', count: 2 }] }).as('getApprovedDocks');
    cy.intercept('GET', '**/api/PhysicalResource/assigned/dock/*/cranes', { statusCode: 200, body: sampleCranes }).as('getCranes');
    cy.intercept('GET', '**/api/Staff/assigned/*', { statusCode: 200, body: sampleStaff }).as('getStaff1');
    cy.intercept('POST', '**/api/DockingSchedule/run/bruteforce?**', { statusCode: 500, body: { error: 'Internal server error' } }).as('runBruteforceError');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.get('input[type="date"]').as('dateInput');
    cy.get('@dateInput').should('not.be.disabled');
    cy.get('@dateInput').clear();
    cy.get('@dateInput').type('2025-12-20');
    cy.get('@dateInput').blur();
    cy.wait('@getApprovedDocks');

    // Select dock to trigger VVN fetch
    cy.get('select').select('Dock Alpha');
    cy.wait(['@getVVNs', '@getCranes']);

    // Wait for vessel list to render
    cy.get('.vvn-list ul li').should('have.length', 2);

    cy.get('select').eq(1).select('Crane 1');
    cy.wait('@getStaff1');

    cy.contains('label', 'John Doe').find('input[type="checkbox"]').check({ force: true });

    // Configure vessels
    cy.contains('IMO1234567').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.contains('label', /requested arrival/i).parent().find('input[type="number"]').clear().type('8');
      cy.contains('label', /latest departure/i).parent().find('input[type="number"]').clear().type('20');
      cy.get('.popup-field').contains('label', 'Unload hours').parent().find('input[type="number"]').clear().type('3');
      cy.get('.popup-field').contains('label', 'Load hours').parent().find('input[type="number"]').clear().type('4');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    cy.contains('IMO7654321').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.contains('label', /requested arrival/i).parent().find('input[type="number"]').clear().type('10');
      cy.contains('label', /latest departure/i).parent().find('input[type="number"]').clear().type('22');
      cy.get('.popup-field').contains('label', 'Unload hours').parent().find('input[type="number"]').clear().type('2');
      cy.get('.popup-field').contains('label', 'Load hours').parent().find('input[type="number"]').clear().type('3');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    // Wait for run optimal button to be visible
    cy.contains('button', /generate optimal plan/i, { timeout: 10000 }).should('be.visible');

    // Run optimal (bruteforce) algorithm (will fail)
    cy.contains('button', /generate optimal plan/i).click();
    cy.wait('@runBruteforceError');

    // Should handle the error appropriately
    // The UI might show an error message or notification
  });

  it('should handle error when generating greedy plan fails', () => {
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: sampleVVNs }).as('getVVNs');
    cy.intercept('GET', '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**', { statusCode: 200, body: [{ dockId: 'DOCK01', dockName: 'Dock Alpha', count: 2 }] }).as('getApprovedDocks');
    cy.intercept('GET', '**/api/PhysicalResource/assigned/dock/*/cranes', { statusCode: 200, body: sampleCranes }).as('getCranes');
    cy.intercept('GET', '**/api/Staff/assigned/*', { statusCode: 200, body: sampleStaff }).as('getStaff1');
    cy.intercept('POST', '**/api/DockingSchedule/run?**', { statusCode: 500, body: { error: 'Internal server error' } }).as('runGreedyError');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.get('input[type="date"]').as('dateInput');
    cy.get('@dateInput').should('not.be.disabled');
    cy.get('@dateInput').clear();
    cy.get('@dateInput').type('2025-12-20');
    cy.get('@dateInput').blur();
    cy.wait('@getApprovedDocks');

    // Select dock to trigger VVN fetch
    cy.get('select').select('Dock Alpha');
    cy.wait(['@getVVNs', '@getCranes']);

    // Wait for vessel list to render
    cy.get('.vvn-list ul li').should('have.length', 2);

    cy.get('select').eq(1).select('Crane 1');
    cy.wait('@getStaff1');

    cy.contains('label', 'John Doe').find('input[type="checkbox"]').check({ force: true });

    // Configure vessels
    cy.contains('IMO1234567').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.contains('label', /requested arrival/i).parent().find('input[type="number"]').clear().type('8');
      cy.contains('label', /latest departure/i).parent().find('input[type="number"]').clear().type('20');
      cy.get('.popup-field').contains('label', 'Unload hours').parent().find('input[type="number"]').clear().type('3');
      cy.get('.popup-field').contains('label', 'Load hours').parent().find('input[type="number"]').clear().type('4');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    cy.contains('IMO7654321').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.contains('label', /requested arrival/i).parent().find('input[type="number"]').clear().type('10');
      cy.contains('label', /latest departure/i).parent().find('input[type="number"]').clear().type('22');
      cy.get('.popup-field').contains('label', 'Unload hours').parent().find('input[type="number"]').clear().type('2');
      cy.get('.popup-field').contains('label', 'Load hours').parent().find('input[type="number"]').clear().type('3');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    // Wait for run greedy button to be visible
    cy.contains('button', /generate fast plan/i, { timeout: 10000 }).should('be.visible');

    // Run greedy algorithm (will fail)
    cy.contains('button', /generate fast plan/i).click();
    cy.wait('@runGreedyError');

    // Should handle the error appropriately
    // The UI might show an error message or notification
  });
});

