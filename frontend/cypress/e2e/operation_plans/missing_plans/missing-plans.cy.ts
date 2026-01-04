/*
  Operation Plans - Missing Plans E2E

  Mirrors the patterns used in cypress/e2e/operation_plans/generate/*

  What this spec covers (simple + robust):
  - Page loads and shows date picker.
  - Loading VVNs without plans + all VVNs from OEM backend to populate table.
  - Selecting date triggers dock aggregation fetch; selecting dock fetches cranes and staff.
  - Opening config modal from the table.
  - Running automatic scheduling after configuring a vessel.

  Notes:
  - This screen calls the OEM backend through /oem-api/* (see VvnsService).
  - It also calls the same planning endpoints as the multi-crane generate screen.
*/

describe('Operation Plans - Missing Plans E2E', () => {
  const basePath = '/operation-plans/missing-plans';

  const oemVvnIdsWithoutPlan = { vvnIds: ['VVN001'] };

  const oemAllVvns = [
    {
      vesselVisitNotificationId: 'VVN001',
      vvnId: 'VVN001',
      vesselIMO: 'IMO1234567',
      vesselName: 'Vessel Alpha',
      expectedArrivalDate: { day: 20, month: 12, year: 2025 },
      expectedDepartureDate: { day: 20, month: 12, year: 2025 },
      status: 'Approved',
      assignedDock: 'DOCK01',
      cargoManifest: { id: 'CM001', loading: true, unloading: true }
    },
    {
      vesselVisitNotificationId: 'VVN002',
      vvnId: 'VVN002',
      vesselIMO: 'IMO7654321',
      vesselName: 'Vessel Beta',
      expectedArrivalDate: { day: 21, month: 12, year: 2025 },  // Different date so it won't show
      expectedDepartureDate: { day: 21, month: 12, year: 2025 },
      status: 'Approved',
      assignedDock: 'DOCK02',  // Different dock
      cargoManifest: { id: 'CM002', loading: true, unloading: true }
    }
  ];

  // MissingPlans VM stores approvedDocksOptions$ as { id, name }
  // Note: backend returns dockId/dockName, which view model maps to id/name
  const sampleApprovedDocks = [
    { dockId: 'DOCK01', dockName: 'Dock Alpha', count: 2 }
  ];

  const sampleCranes = [
    { PhysicalResourceId: 'CRANE01', Description: 'Crane 1' },
    { PhysicalResourceId: 'CRANE02', Description: 'Crane 2' }
  ];

  const sampleStaff = [
    { id: 'STAFF01', name: 'John Doe', staffMemberId: 'STAFF01', staffMemberName: 'John Doe' },
    { id: 'STAFF02', name: 'Jane Smith', staffMemberId: 'STAFF02', staffMemberName: 'Jane Smith' }
  ];

  const sampleRunResult = {
    planDate: '2025-12-20',
    selectedAlgorithm: 'HEURISTICA',
    message: 'Schedule generated successfully. Algorithm: HEURISTICA (Algoritmo Greedy).',
    orderedSchedule: [
      {
        vesselImo: 'IMO1234567',
        vesselIMO: 'IMO1234567',
        requestedArrivalHour: 8,
        actualArrivalHour: 8,
        latestDepartureHour: 20,
        estimatedDepartureHour: 15,
        unloadHours: 3,
        loadHours: 4,
        assignedCraneIds: ['CRANE01'],
        assignedDockId: 'DOCK01',
        assignedStaffIds: ['STAFF01', 'STAFF02'],
        delayHours: 0,
        sequenceOrder: 1,
        crane: 'CRANE01',
        dock: 'DOCK01',
        staffIds: ['STAFF01', 'STAFF02']
      }
    ],
    assignments: [
      {
        vesselImo: 'IMO1234567',
        craneId: 'CRANE01',
        assignedStartHour: 8,
        assignedEndHour: 15,
        unloadHours: 3,
        loadHours: 4,
        delayHours: 0
      }
    ],
    totalDelayHours: 0,
    craneUsages: [
      { craneId: 'CRANE01', workedHours: 7, utilizationPercent: 58.33 }
    ],
    totalCraneHours: 7
  };

  beforeEach(() => {
    // i18n
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '**/i18n/*.json', (req) =>
        req.reply({ statusCode: 200, body: en, headers: { 'content-type': 'application/json' } })
      );
    });

    // Auth
    cy.intercept({ method: 'GET', url: '**/api/me' }, { statusCode: 200, body: { id: 'E2E-ADMIN', name: 'Admin User', role: 'Admin', roles: ['Admin'] } }).as('getMe');

    // Generic app calls used across operation plan screens
    cy.intercept('GET', '**/api/Dock', { statusCode: 200, body: [{ dockId: 'DOCK01', dockName: 'Dock Alpha', location: 'North Pier' }] }).as('getDocksInit');
    cy.intercept('GET', '**/api/PhysicalResource', { statusCode: 200, body: [] }).as('getPhysicalResources');

    // OEM backend calls for Missing Plans
    cy.intercept('GET', '**/oem-api/vvns/without-plan', { statusCode: 200, body: oemVvnIdsWithoutPlan }).as('oemWithoutPlan');
    cy.intercept('GET', '**/oem-api/vvns', { statusCode: 200, body: oemAllVvns }).as('oemAllVvns');
  });

  it('loads the Missing Plans page', () => {
    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    // Title text can vary by translation; assert header exists and contains something sensible.
    cy.get('h1.title').should('exist').and('not.be.empty');
    cy.get('input[type="date"]').should('exist');

    // List should be loaded on init
    cy.wait(['@oemWithoutPlan', '@oemAllVvns']);
  });

  it('shows VVNs without plans in the table after selecting a date', () => {
    cy.intercept(
      'GET',
      '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**',
      { statusCode: 200, body: sampleApprovedDocks }
    ).as('getApprovedDocks');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources', '@oemWithoutPlan', '@oemAllVvns']);

    cy.get('input[type="date"]').type('2025-12-20');
    cy.wait('@getApprovedDocks');

    // The VVNs table should contain our row
    cy.get('table tbody tr').should('have.length.at.least', 1);
    cy.contains('td', 'VVN001').should('exist');
    cy.contains('td', 'IMO1234567').should('exist');
  });

  it('selecting a dock loads cranes and selecting a crane loads staff', () => {
    cy.intercept(
      'GET',
      '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**',
      { statusCode: 200, body: sampleApprovedDocks }
    ).as('getApprovedDocks');

    // Stub the submissionDateRange endpoint to prevent 401 redirect
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: oemAllVvns }).as('getVVNs');

    cy.intercept('GET', '**/api/PhysicalResource/assigned/dock/*/cranes', { statusCode: 200, body: sampleCranes }).as('getCranes');
    cy.intercept('GET', '**/api/Staff/assigned/*', { statusCode: 200, body: sampleStaff }).as('getStaff1');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources', '@oemWithoutPlan', '@oemAllVvns']);

    cy.get('input[type="date"]').type('2025-12-20');
    cy.wait('@getApprovedDocks');

    // Select dock (after date selection). This enables the cranes section.
    cy.get('select').first().find('option').should('have.length.gt', 1);
    // Select the first real option (skip the placeholder "Select")
    cy.get('select').first().select(1);
    cy.wait('@getCranes');

    // Crane checkboxes should render
    cy.get('.checkbox-list').should('exist');
    cy.contains('.checkbox-label', /Crane 1/i).should('exist');

    // Select a crane
    cy.contains('label', /Crane 1/i).find('input[type="checkbox"]').check({ force: true });
    cy.wait('@getStaff1');

    // Staff checkboxes should render
    cy.contains('.checkbox-label', /John Doe/i).should('exist');
  });

  it('can open configuration modal from the VVN table', () => {
    cy.intercept(
      'GET',
      '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**',
      { statusCode: 200, body: sampleApprovedDocks }
    ).as('getApprovedDocks');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources', '@oemWithoutPlan', '@oemAllVvns']);

    cy.get('input[type="date"]').type('2025-12-20');
    cy.wait('@getApprovedDocks');

    // Click config button in the row
    cy.contains('tr', 'VVN001').within(() => {
      cy.contains('button', /config/i).click();
    });

    cy.get('.popup-dialog').should('be.visible');
    cy.get('.popup-dialog').contains(/IMO1234567|VVN001/i).should('exist');
  });

  it('can configure a vessel and run automatic scheduling', () => {
    cy.intercept(
      'GET',
      '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**',
      { statusCode: 200, body: sampleApprovedDocks }
    ).as('getApprovedDocks');

    // Stub the submissionDateRange endpoint to prevent 401 redirect
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: oemAllVvns }).as('getVVNs');

    cy.intercept('GET', '**/api/PhysicalResource/assigned/dock/*/cranes', { statusCode: 200, body: sampleCranes }).as('getCranes');
    cy.intercept('GET', '**/api/Staff/assigned/*', { statusCode: 200, body: sampleStaff }).as('getStaff1');

    // Scheduling endpoint is called by dockingService.runMultiCraneAuto
    cy.intercept('POST', '**/api/DockingSchedule/run/multicrane/auto**', { statusCode: 200, body: sampleRunResult }).as('runAuto');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources', '@oemWithoutPlan', '@oemAllVvns']);

    cy.get('input[type="date"]').type('2025-12-20');
    cy.wait('@getApprovedDocks');

    // Select dock + crane + staff
    cy.get('select').first().find('option').should('have.length.gt', 1);
    cy.get('select').first().select(1);
    cy.wait('@getCranes');
    // Wait for the VVNs to be reloaded after dock selection
    cy.wait(['@oemWithoutPlan', '@oemAllVvns']);

    // Select first crane
    cy.contains('label', /Crane 1/i).find('input[type="checkbox"]').check({ force: true });
    cy.wait('@getStaff1');
    cy.contains('label', /John Doe/i).find('input[type="checkbox"]').check({ force: true });

    // Open config modal - use IMO to find the row since that's what's displayed
    cy.contains('tr', 'IMO1234567').within(() => {
      cy.get('button').contains(/config/i).click();
    });

    // Fill required numeric fields in modal
    cy.get('.popup-dialog').within(() => {
      cy.get('input[type="number"]').eq(0).clear().type('8');
      cy.get('input[type="number"]').eq(1).clear().type('20');
      cy.get('input[type="number"]').eq(2).clear().type('3');
      cy.get('input[type="number"]').eq(3).clear().type('4');
      cy.contains('button', /save/i).click();
    });

    // Wait for the modal to close and the configured indicator to appear
    cy.get('.popup-dialog').should('not.exist');
    cy.contains('.configured-indicator', '✓').should('exist');

    // Run automatic should now be visible and enabled
    cy.contains('button', /run/i).should('exist').and('not.be.disabled').click();
    cy.wait('@runAuto');

    // Results table should appear
    cy.contains('h3', /schedule results/i).should('exist');
    cy.contains('td', 'IMO1234567').should('exist');
  });
});
