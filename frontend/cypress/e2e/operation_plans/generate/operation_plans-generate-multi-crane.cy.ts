/*
  Operation Plans - Generate Multi-Crane (Greedy Algorithm) E2E

  Approach:
  - Force English translations via wildcard i18n intercept.
  - Stub /api/me with an authorized role to pass guards.
  - Stub backend endpoints for VVNs, docks, cranes, staff, and greedy algorithm.
  - Verify UI flow: date selection, dock/crane/staff filters, vessel configuration modal,
    run greedy algorithm, and save plan.
*/

describe('Operation Plans - Generate Multi-Crane (Greedy) E2E', () => {
  const basePath = '/operation-plans/multi-crane';

  // Sample data
  const sampleVVNs = [
    {
      vesselVisitNotificationId: 'VVN001',
      vesselIMO: 'IMO1234567',
      vesselName: 'Vessel Alpha',
      submissionDate: '20/12/2025',
      dockId: 'DOCK01',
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
      dockId: 'DOCK01',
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

  const sampleGreedyResult = {
    planDate: '2025-12-20',
    orderedSchedule: [
      {
        vesselImo: 'IMO1234567',
        vesselIMO: 'IMO1234567',
        expectedArrivalHour: 8,
        actualArrivalHour: 8,
        expectedDepartureHour: 20,
        actualDepartureHour: 15,
        unloadHours: 3,
        loadHours: 4,
        assignedCraneIds: ['CRANE01'],
        assignedDockId: 'DOCK01',
        assignedStaffIds: ['STAFF01', 'STAFF02'],
        delayHours: 0,
        sequenceOrder: 1
      },
      {
        vesselImo: 'IMO7654321',
        vesselIMO: 'IMO7654321',
        expectedArrivalHour: 10,
        actualArrivalHour: 15,
        expectedDepartureHour: 22,
        actualDepartureHour: 20,
        unloadHours: 2,
        loadHours: 3,
        assignedCraneIds: ['CRANE02'],
        assignedDockId: 'DOCK01',
        assignedStaffIds: ['STAFF01'],
        delayHours: 5,
        sequenceOrder: 2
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
      },
      {
        vesselImo: 'IMO7654321',
        craneId: 'CRANE02',
        assignedStartHour: 15,
        assignedEndHour: 20,
        unloadHours: 2,
        loadHours: 3,
        delayHours: 5
      }
    ],
    totalDelayHours: 5,
    craneUsages: [
      { craneId: 'CRANE01', workedHours: 7, utilizationPercent: 58.33 },
      { craneId: 'CRANE02', workedHours: 5, utilizationPercent: 41.67 }
    ],
    totalCraneHours: 12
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
    // Stub initial API calls made by component on load
    cy.intercept('GET', '**/api/Dock', { statusCode: 200, body: sampleDocks }).as('getDocksInit');
    cy.intercept('GET', '**/api/PhysicalResource', { statusCode: 200, body: [] }).as('getPhysicalResources');
  });

  it('should load the multi-crane generate page', () => {
    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.contains('h1', /multiple cranes/i).should('exist');
    cy.get('input[type="date"]').should('exist').should('not.be.disabled');
  });

  it('should fetch VVNs and approved docks when date is selected', () => {
    const vvnsWithDock = sampleVVNs.map(v => ({ ...v, assignedDock: 'DOCK01' }));
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: vvnsWithDock }).as('getVVNs');
    cy.intercept('GET', '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**', { statusCode: 200, body: [{ dockId: 'DOCK01', dockName: 'Dock Alpha', count: 2 }] }).as('getApprovedDocks');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.get('input[type="date"]').should('not.be.disabled').type('2025-12-20');
    cy.wait('@getApprovedDocks');

    // Should show dock selector with options
    cy.get('select').should('exist');
    cy.get('select option').should('have.length.gt', 1);
    cy.contains('option', 'Dock Alpha').should('exist');
  });

  it('should fetch cranes when dock is selected', () => {
    const vvnsWithDock = sampleVVNs.map(v => ({ ...v, assignedDock: 'DOCK01' }));
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: vvnsWithDock }).as('getVVNs');
    cy.intercept('GET', '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**', { statusCode: 200, body: [{ dockId: 'DOCK01', dockName: 'Dock Alpha', count: 2 }] }).as('getApprovedDocks');
    cy.intercept('GET', '**/api/PhysicalResource/assigned/dock/*/cranes', { statusCode: 200, body: sampleCranes }).as('getCranes');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.get('input[type="date"]').should('not.be.disabled').type('2025-12-20');
    cy.wait('@getApprovedDocks');

    // Wait for select to have options before selecting
    cy.get('select option').should('have.length.gt', 1);
    cy.get('select').select('Dock Alpha');
    cy.wait(['@getCranes', '@getVVNs']);

    // Should show crane checkboxes - they are inside .checkbox-label spans
    cy.get('.checkbox-label').contains('Crane 1').should('exist');
    cy.get('.checkbox-label').contains('Crane 2').should('exist');
  });

  it('should fetch staff when cranes are selected', () => {
    const vvnsWithDock = sampleVVNs.map(v => ({ ...v, assignedDock: 'DOCK01' }));
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: vvnsWithDock }).as('getVVNs');
    cy.intercept('GET', '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**', { statusCode: 200, body: [{ dockId: 'DOCK01', dockName: 'Dock Alpha', count: 2 }] }).as('getApprovedDocks');
    cy.intercept('GET', '**/api/PhysicalResource/assigned/dock/*/cranes', { statusCode: 200, body: sampleCranes }).as('getCranes');
    cy.intercept('GET', '**/api/Staff/assigned/*', { statusCode: 200, body: sampleStaff }).as('getStaff1');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.get('input[type="date"]').should('not.be.disabled').type('2025-12-20');
    cy.wait('@getApprovedDocks');

    cy.get('select').select('Dock Alpha');
    cy.wait(['@getCranes', '@getVVNs']);

    // Select first crane - find checkbox by the label text
    cy.get('.checkbox-item').contains('.checkbox-label', 'Crane 1').parent().find('input[type="checkbox"]').check({ force: true });
    cy.wait('@getStaff1');

    // Should show staff section - names are in .checkbox-label spans
    cy.get('.checkbox-label').contains('John Doe').should('exist');
    cy.get('.checkbox-label').contains('Jane Smith').should('exist');
  });

  it('should display vessel list with configure buttons', () => {
    const vvnsWithDock = sampleVVNs.map(v => ({ ...v, assignedDock: 'DOCK01' }));
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: vvnsWithDock }).as('getVVNs');
    cy.intercept('GET', '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**', { statusCode: 200, body: [{ dockId: 'DOCK01', dockName: 'Dock Alpha', count: 2 }] }).as('getApprovedDocks');
    cy.intercept('GET', '**/api/PhysicalResource/assigned/dock/*/cranes', { statusCode: 200, body: sampleCranes }).as('getCranes');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.get('input[type="date"]').should('not.be.disabled').type('2025-12-20');
    cy.wait('@getApprovedDocks');

    // Select dock to trigger VVN fetch
    cy.get('select').select('Dock Alpha');
    cy.wait(['@getCranes', '@getVVNs']);

    // Wait for vessel list to render
    cy.get('.vvn-list ul li', { timeout: 10000 }).should('have.length', 2);

    // Should show vessel list
    cy.contains('IMO1234567').should('exist');
    cy.contains('IMO7654321').should('exist');
    cy.get('.vvn-list button').filter(':contains("Configure")').should('have.length', 2);
  });

  it('should open configuration modal for a vessel', () => {
    const vvnsWithDock = sampleVVNs.map(v => ({ ...v, assignedDock: 'DOCK01' }));
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: vvnsWithDock }).as('getVVNs');
    cy.intercept('GET', '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**', { statusCode: 200, body: [{ dockId: 'DOCK01', dockName: 'Dock Alpha', count: 2 }] }).as('getApprovedDocks');
    cy.intercept('GET', '**/api/PhysicalResource/assigned/dock/*/cranes', { statusCode: 200, body: sampleCranes }).as('getCranes');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.get('input[type="date"]').should('not.be.disabled').type('2025-12-20');
    cy.wait('@getApprovedDocks');

    // Select dock to trigger VVN fetch
    cy.get('select').select('Dock Alpha');
    cy.wait(['@getCranes', '@getVVNs']);

    // Wait for vessel list to render
    cy.get('.vvn-list ul li', { timeout: 10000 }).should('have.length', 2);

    // Click configure on first vessel
    cy.contains('IMO1234567').parent().parent().find('button').contains(/configure/i).click();

    // Modal should be visible
    cy.get('.popup-dialog').should('be.visible');
    cy.contains('h2', 'IMO1234567').should('exist');
    cy.get('input[type="number"]').should('have.length.at.least', 4);
  });

  it('should validate required fields in configuration modal', () => {
    const vvnsWithDock = sampleVVNs.map(v => ({ ...v, assignedDock: 'DOCK01' }));
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: vvnsWithDock }).as('getVVNs');
    cy.intercept('GET', '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**', { statusCode: 200, body: [{ dockId: 'DOCK01', dockName: 'Dock Alpha', count: 2 }] }).as('getApprovedDocks');
    cy.intercept('GET', '**/api/PhysicalResource/assigned/dock/*/cranes', { statusCode: 200, body: sampleCranes }).as('getCranes');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.get('input[type="date"]').should('not.be.disabled').type('2025-12-20');
    cy.wait('@getApprovedDocks');

    // Select dock to trigger VVN fetch
    cy.get('select').select('Dock Alpha');
    cy.wait(['@getCranes', '@getVVNs']);

    // Wait for vessel list to render
    cy.get('.vvn-list ul li', { timeout: 10000 }).should('have.length', 2);

    cy.contains('IMO1234567').parent().parent().find('button').contains(/configure/i).click();

    // Try to save without filling fields
    cy.contains('button', /save/i).click();

    // Should show validation errors
    cy.get('.error').should('exist');
    cy.get('.popup-dialog').should('be.visible'); // Modal should stay open
  });

  it('should save vessel configuration and mark as configured', () => {
    const vvnsWithDock = sampleVVNs.map(v => ({ ...v, assignedDock: 'DOCK01' }));
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: vvnsWithDock }).as('getVVNs');
    cy.intercept('GET', '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**', { statusCode: 200, body: [{ dockId: 'DOCK01', dockName: 'Dock Alpha', count: 2 }] }).as('getApprovedDocks');
    cy.intercept('GET', '**/api/PhysicalResource/assigned/dock/*/cranes', { statusCode: 200, body: sampleCranes }).as('getCranes');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.get('input[type="date"]').should('not.be.disabled').type('2025-12-20');
    cy.wait('@getApprovedDocks');

    // Select dock to trigger VVN fetch
    cy.get('select').select('Dock Alpha');
    cy.wait(['@getCranes', '@getVVNs']);

    // Wait for vessel list to render
    cy.get('.vvn-list ul li', { timeout: 10000 }).should('have.length', 2);

    cy.contains('IMO1234567').parent().parent().find('button').contains(/configure/i).click();

    // Fill in the configuration using positional index
    cy.get('.popup-dialog').within(() => {
      cy.get('.popup-field').eq(0).find('input[type="number"]').clear().type('8');
      cy.get('.popup-field').eq(1).find('input[type="number"]').clear().type('20');
      cy.get('.popup-field').eq(2).find('input[type="number"]').clear().type('3');
      cy.get('.popup-field').eq(3).find('input[type="number"]').clear().type('4');
    });

    cy.get('.popup-dialog').contains('button', /save/i).click();

    // Wait for modal to close
    cy.get('.popup-dialog').should('not.exist');
    cy.contains('IMO1234567').parent().parent().contains('✓').should('exist');
  });

  it('should run optimal (bruteforce) algorithm and display results', () => {
    const vvnsWithDock = sampleVVNs.map(v => ({ ...v, assignedDock: 'DOCK01' }));
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: vvnsWithDock }).as('getVVNs');
    cy.intercept('GET', '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**', { statusCode: 200, body: [{ dockId: 'DOCK01', dockName: 'Dock Alpha', count: 2 }] }).as('getApprovedDocks');
    cy.intercept('GET', '**/api/PhysicalResource/assigned/dock/*/cranes', { statusCode: 200, body: sampleCranes }).as('getCranes');
    cy.intercept('GET', '**/api/Staff/assigned/*', { statusCode: 200, body: sampleStaff }).as('getStaff1');
    cy.intercept('POST', '**/api/DockingSchedule/run/multicrane/bruteforce?**', { statusCode: 200, body: sampleGreedyResult }).as('runBruteforce');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.get('input[type="date"]').should('not.be.disabled').type('2025-12-20');
    cy.wait('@getApprovedDocks');

    cy.get('select option').should('have.length.gt', 1);
    cy.get('select').select('Dock Alpha');
    cy.wait(['@getCranes', '@getVVNs']);

    cy.get('.vvn-list ul li', { timeout: 10000 }).should('have.length', 2);

    cy.get('.checkbox-item').contains('.checkbox-label', 'Crane 1').parent().find('input[type="checkbox"]').check({ force: true });
    cy.wait('@getStaff1');

    cy.get('.checkbox-item').contains('.checkbox-label', 'John Doe').parent().find('input[type="checkbox"]').check({ force: true });

    // Configure both vessels
    cy.contains('IMO1234567').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.get('.popup-field').eq(0).find('input[type="number"]').clear().type('8');
      cy.get('.popup-field').eq(1).find('input[type="number"]').clear().type('20');
      cy.get('.popup-field').eq(2).find('input[type="number"]').clear().type('3');
      cy.get('.popup-field').eq(3).find('input[type="number"]').clear().type('4');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    cy.contains('IMO7654321').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.get('.popup-field').eq(0).find('input[type="number"]').clear().type('10');
      cy.get('.popup-field').eq(1).find('input[type="number"]').clear().type('22');
      cy.get('.popup-field').eq(2).find('input[type="number"]').clear().type('2');
      cy.get('.popup-field').eq(3).find('input[type="number"]').clear().type('3');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    cy.contains('button', /generate optimal plan/i, { timeout: 10000 }).should('be.visible');
    cy.contains('button', /generate optimal plan/i).click();
    cy.wait('@runBruteforce');

    cy.get('.schedule-table table').should('exist');
    cy.get('.schedule-table table tbody tr').should('have.length.at.least', 2);
    cy.contains('td', 'IMO1234567').should('exist');
    cy.contains('td', 'IMO7654321').should('exist');
    cy.contains(/total delay/i).parent().parent().contains('5').should('exist');
    cy.contains(/crane utilization/i).should('exist');
    cy.contains('td', 'CRANE01').should('exist');
    cy.contains('td', 'CRANE02').should('exist');
  });

  it('should run greedy algorithm and display results', () => {
    const vvnsWithDock = sampleVVNs.map(v => ({ ...v, assignedDock: 'DOCK01' }));
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: vvnsWithDock }).as('getVVNs');
    cy.intercept('GET', '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**', { statusCode: 200, body: [{ dockId: 'DOCK01', dockName: 'Dock Alpha', count: 2 }] }).as('getApprovedDocks');
    cy.intercept('GET', '**/api/PhysicalResource/assigned/dock/*/cranes', { statusCode: 200, body: sampleCranes }).as('getCranes');
    cy.intercept('GET', '**/api/Staff/assigned/*', { statusCode: 200, body: sampleStaff }).as('getStaff1');
    cy.intercept('POST', '**/api/DockingSchedule/run/multicrane/greedy?**', { statusCode: 200, body: sampleGreedyResult }).as('runGreedy');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.get('input[type="date"]').should('not.be.disabled').type('2025-12-20');
    cy.wait('@getApprovedDocks');

    cy.get('select option').should('have.length.gt', 1);
    cy.get('select').select('Dock Alpha');
    cy.wait(['@getCranes', '@getVVNs']);

    cy.get('.vvn-list ul li', { timeout: 10000 }).should('have.length', 2);

    cy.get('.checkbox-item').contains('.checkbox-label', 'Crane 1').parent().find('input[type="checkbox"]').check({ force: true });
    cy.wait('@getStaff1');

    cy.get('.checkbox-item').contains('.checkbox-label', 'John Doe').parent().find('input[type="checkbox"]').check({ force: true });

    // Configure both vessels
    cy.contains('IMO1234567').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.get('.popup-field').eq(0).find('input[type="number"]').clear().type('8');
      cy.get('.popup-field').eq(1).find('input[type="number"]').clear().type('20');
      cy.get('.popup-field').eq(2).find('input[type="number"]').clear().type('3');
      cy.get('.popup-field').eq(3).find('input[type="number"]').clear().type('4');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    cy.contains('IMO7654321').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.get('.popup-field').eq(0).find('input[type="number"]').clear().type('10');
      cy.get('.popup-field').eq(1).find('input[type="number"]').clear().type('22');
      cy.get('.popup-field').eq(2).find('input[type="number"]').clear().type('2');
      cy.get('.popup-field').eq(3).find('input[type="number"]').clear().type('3');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    cy.contains('button', /Generate Fast Plan/i, { timeout: 10000 }).should('be.visible');
    cy.contains('button', /Generate Fast Plan/i).click();
    cy.wait('@runGreedy');

    cy.get('.schedule-table table').should('exist');
    cy.get('.schedule-table table tbody tr').should('have.length.at.least', 2);
    cy.contains('td', 'IMO1234567').should('exist');
    cy.contains('td', 'IMO7654321').should('exist');
    cy.contains(/total delay/i).parent().parent().contains('5').should('exist');
    cy.contains(/crane utilization/i).should('exist');
    cy.contains('td', 'CRANE01').should('exist');
    cy.contains('td', 'CRANE02').should('exist');
  });

  it('should enable save button after running optimal (bruteforce) algorithm', () => {
    const vvnsWithDock = sampleVVNs.map(v => ({ ...v, assignedDock: 'DOCK01' }));
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: vvnsWithDock }).as('getVVNs');
    cy.intercept('GET', '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**', { statusCode: 200, body: [{ dockId: 'DOCK01', dockName: 'Dock Alpha', count: 2 }] }).as('getApprovedDocks');
    cy.intercept('GET', '**/api/PhysicalResource/assigned/dock/*/cranes', { statusCode: 200, body: sampleCranes }).as('getCranes');
    cy.intercept('GET', '**/api/Staff/assigned/*', { statusCode: 200, body: sampleStaff }).as('getStaff1');
    cy.intercept('POST', '**/api/DockingSchedule/run/multicrane/bruteforce?**', { statusCode: 200, body: sampleGreedyResult }).as('runBruteforce');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.get('input[type="date"]').should('not.be.disabled').type('2025-12-20');
    cy.wait('@getApprovedDocks');

    cy.get('select option').should('have.length.gt', 1);
    cy.get('select').select('Dock Alpha');
    cy.wait(['@getCranes', '@getVVNs']);

    cy.get('.vvn-list ul li', { timeout: 10000 }).should('have.length', 2);

    cy.get('.checkbox-item').contains('.checkbox-label', 'Crane 1').parent().find('input[type="checkbox"]').check({ force: true });
    cy.wait('@getStaff1');

    cy.get('.checkbox-item').contains('.checkbox-label', 'John Doe').parent().find('input[type="checkbox"]').check({ force: true });

    // Configure vessels
    cy.contains('IMO1234567').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.get('.popup-field').eq(0).find('input[type="number"]').clear().type('8');
      cy.get('.popup-field').eq(1).find('input[type="number"]').clear().type('20');
      cy.get('.popup-field').eq(2).find('input[type="number"]').clear().type('3');
      cy.get('.popup-field').eq(3).find('input[type="number"]').clear().type('4');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    cy.contains('IMO7654321').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.get('.popup-field').eq(0).find('input[type="number"]').clear().type('10');
      cy.get('.popup-field').eq(1).find('input[type="number"]').clear().type('22');
      cy.get('.popup-field').eq(2).find('input[type="number"]').clear().type('2');
      cy.get('.popup-field').eq(3).find('input[type="number"]').clear().type('3');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    cy.contains('button', /generate optimal plan/i, { timeout: 10000 }).should('be.visible');
    cy.contains('button', /generate optimal plan/i).click();
    cy.wait('@runBruteforce');

    cy.get('.save-actions button').contains(/save plan/i).should('exist').should('not.be.disabled');
  });

  it('should enable save button after running greedy algorithm', () => {
    const vvnsWithDock = sampleVVNs.map(v => ({ ...v, assignedDock: 'DOCK01' }));
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: vvnsWithDock }).as('getVVNs');
    cy.intercept('GET', '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**', { statusCode: 200, body: [{ dockId: 'DOCK01', dockName: 'Dock Alpha', count: 2 }] }).as('getApprovedDocks');
    cy.intercept('GET', '**/api/PhysicalResource/assigned/dock/*/cranes', { statusCode: 200, body: sampleCranes }).as('getCranes');
    cy.intercept('GET', '**/api/Staff/assigned/*', { statusCode: 200, body: sampleStaff }).as('getStaff1');
    cy.intercept('POST', '**/api/DockingSchedule/run/multicrane/greedy?**', { statusCode: 200, body: sampleGreedyResult }).as('runGreedy');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.get('input[type="date"]').should('not.be.disabled').type('2025-12-20');
    cy.wait('@getApprovedDocks');

    cy.get('select option').should('have.length.gt', 1);
    cy.get('select').select('Dock Alpha');
    cy.wait(['@getCranes', '@getVVNs']);

    cy.get('.vvn-list ul li', { timeout: 10000 }).should('have.length', 2);

    cy.get('.checkbox-item').contains('.checkbox-label', 'Crane 1').parent().find('input[type="checkbox"]').check({ force: true });
    cy.wait('@getStaff1');

    cy.get('.checkbox-item').contains('.checkbox-label', 'John Doe').parent().find('input[type="checkbox"]').check({ force: true });

    // Configure vessels
    cy.contains('IMO1234567').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.get('.popup-field').eq(0).find('input[type="number"]').clear().type('8');
      cy.get('.popup-field').eq(1).find('input[type="number"]').clear().type('20');
      cy.get('.popup-field').eq(2).find('input[type="number"]').clear().type('3');
      cy.get('.popup-field').eq(3).find('input[type="number"]').clear().type('4');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    cy.contains('IMO7654321').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.get('.popup-field').eq(0).find('input[type="number"]').clear().type('10');
      cy.get('.popup-field').eq(1).find('input[type="number"]').clear().type('22');
      cy.get('.popup-field').eq(2).find('input[type="number"]').clear().type('2');
      cy.get('.popup-field').eq(3).find('input[type="number"]').clear().type('3');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    cy.contains('button', /Generate Fast Plan/i, { timeout: 10000 }).should('be.visible');
    cy.contains('button', /Generate Fast Plan/i).click();
    cy.wait('@runGreedy');

    cy.contains('button', /save plan/i).should('exist').should('not.be.disabled');
  });

  it('should save operation plan successfully after running optimal (bruteforce)', () => {
    const vvnsWithDock = sampleVVNs.map(v => ({ ...v, assignedDock: 'DOCK01' }));
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: vvnsWithDock }).as('getVVNs');
    cy.intercept('GET', '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**', { statusCode: 200, body: [{ dockId: 'DOCK01', dockName: 'Dock Alpha', count: 2 }] }).as('getApprovedDocks');
    cy.intercept('GET', '**/api/PhysicalResource/assigned/dock/*/cranes', { statusCode: 200, body: sampleCranes }).as('getCranes');
    cy.intercept('GET', '**/api/Staff/assigned/*', { statusCode: 200, body: sampleStaff }).as('getStaff1');
    cy.intercept('POST', '**/api/DockingSchedule/run/multicrane/bruteforce?**', { statusCode: 200, body: sampleGreedyResult }).as('runBruteforce');
    cy.intercept('POST', '**/oem-api/operationplans/create/group', { statusCode: 200, body: { message: 'Success', count: 2 } }).as('savePlan');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.get('input[type="date"]').should('not.be.disabled').type('2025-12-20');
    cy.wait('@getApprovedDocks');

    cy.get('select option').should('have.length.gt', 1);
    cy.get('select').select('Dock Alpha');
    cy.wait(['@getCranes', '@getVVNs']);

    cy.get('.vvn-list ul li', { timeout: 10000 }).should('have.length', 2);

    cy.get('.checkbox-item').contains('.checkbox-label', 'Crane 1').parent().find('input[type="checkbox"]').check({ force: true });
    cy.wait('@getStaff1');

    cy.get('.checkbox-item').contains('.checkbox-label', 'John Doe').parent().find('input[type="checkbox"]').check({ force: true });

    // Configure vessels
    cy.contains('IMO1234567').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.get('.popup-field').eq(0).find('input[type="number"]').clear().type('8');
      cy.get('.popup-field').eq(1).find('input[type="number"]').clear().type('20');
      cy.get('.popup-field').eq(2).find('input[type="number"]').clear().type('3');
      cy.get('.popup-field').eq(3).find('input[type="number"]').clear().type('4');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    cy.contains('IMO7654321').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.get('.popup-field').eq(0).find('input[type="number"]').clear().type('10');
      cy.get('.popup-field').eq(1).find('input[type="number"]').clear().type('22');
      cy.get('.popup-field').eq(2).find('input[type="number"]').clear().type('2');
      cy.get('.popup-field').eq(3).find('input[type="number"]').clear().type('3');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    cy.contains('button', /generate optimal plan/i, { timeout: 10000 }).should('be.visible');
    cy.contains('button', /generate optimal plan/i).click();
    cy.wait('@runBruteforce');

    cy.get('.save-actions button').contains(/save plan/i).click();
    cy.wait('@savePlan');
  });

  it('should save operation plan successfully', () => {
    const vvnsWithDock = sampleVVNs.map(v => ({ ...v, assignedDock: 'DOCK01' }));
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: vvnsWithDock }).as('getVVNs');
    cy.intercept('GET', '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**', { statusCode: 200, body: [{ dockId: 'DOCK01', dockName: 'Dock Alpha', count: 2 }] }).as('getApprovedDocks');
    cy.intercept('GET', '**/api/PhysicalResource/assigned/dock/*/cranes', { statusCode: 200, body: sampleCranes }).as('getCranes');
    cy.intercept('GET', '**/api/Staff/assigned/*', { statusCode: 200, body: sampleStaff }).as('getStaff1');
    cy.intercept('POST', '**/api/DockingSchedule/run/multicrane/greedy?**', { statusCode: 200, body: sampleGreedyResult }).as('runGreedy');
    cy.intercept('POST', '**/oem-api/operationplans/create/group', { statusCode: 200, body: { message: 'Success', count: 2 } }).as('savePlan');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.get('input[type="date"]').should('not.be.disabled').type('2025-12-20');
    cy.wait('@getApprovedDocks');

    cy.get('select option').should('have.length.gt', 1);
    cy.get('select').select('Dock Alpha');
    cy.wait(['@getCranes', '@getVVNs']);

    cy.get('.vvn-list ul li', { timeout: 10000 }).should('have.length', 2);

    cy.get('.checkbox-item').contains('.checkbox-label', 'Crane 1').parent().find('input[type="checkbox"]').check({ force: true });
    cy.wait('@getStaff1');

    cy.get('.checkbox-item').contains('.checkbox-label', 'John Doe').parent().find('input[type="checkbox"]').check({ force: true });

    // Configure vessels
    cy.contains('IMO1234567').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.get('.popup-field').eq(0).find('input[type="number"]').clear().type('8');
      cy.get('.popup-field').eq(1).find('input[type="number"]').clear().type('20');
      cy.get('.popup-field').eq(2).find('input[type="number"]').clear().type('3');
      cy.get('.popup-field').eq(3).find('input[type="number"]').clear().type('4');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    cy.contains('IMO7654321').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.get('.popup-field').eq(0).find('input[type="number"]').clear().type('10');
      cy.get('.popup-field').eq(1).find('input[type="number"]').clear().type('22');
      cy.get('.popup-field').eq(2).find('input[type="number"]').clear().type('2');
      cy.get('.popup-field').eq(3).find('input[type="number"]').clear().type('3');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    cy.contains('button', /Generate Fast Plan/i, { timeout: 10000 }).should('be.visible');
    cy.contains('button', /Generate Fast Plan/i).click();
    cy.wait('@runGreedy');

    cy.contains('button', /save plan/i).click();
    cy.wait('@savePlan');
  });

  it('should clear all data when clear button is clicked', () => {
    const vvnsWithDock = sampleVVNs.map(v => ({ ...v, assignedDock: 'DOCK01' }));
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: vvnsWithDock }).as('getVVNs');
    cy.intercept('GET', '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**', { statusCode: 200, body: [{ dockId: 'DOCK01', dockName: 'Dock Alpha', count: 2 }] }).as('getApprovedDocks');
    cy.intercept('GET', '**/api/PhysicalResource/assigned/dock/*/cranes', { statusCode: 200, body: sampleCranes }).as('getCranes');
    cy.intercept('GET', '**/api/Staff/assigned/*', { statusCode: 200, body: sampleStaff }).as('getStaff1');
    cy.intercept('POST', '**/api/DockingSchedule/run/multicrane/greedy?**', { statusCode: 200, body: sampleGreedyResult }).as('runGreedy');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.get('input[type="date"]').should('not.be.disabled').type('2025-12-20');
    cy.wait('@getApprovedDocks');

    cy.get('select option').should('have.length.gt', 1);
    cy.get('select').select('Dock Alpha');
    cy.wait(['@getCranes', '@getVVNs']);

    cy.get('.vvn-list ul li', { timeout: 10000 }).should('have.length', 2);

    cy.get('.checkbox-item').contains('.checkbox-label', 'Crane 1').parent().find('input[type="checkbox"]').check({ force: true });
    cy.wait('@getStaff1');

    cy.get('.checkbox-item').contains('.checkbox-label', 'John Doe').parent().find('input[type="checkbox"]').check({ force: true });

    // Configure a vessel
    cy.contains('IMO1234567').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.get('.popup-field').eq(0).find('input[type="number"]').clear().type('8');
      cy.get('.popup-field').eq(1).find('input[type="number"]').clear().type('20');
      cy.get('.popup-field').eq(2).find('input[type="number"]').clear().type('3');
      cy.get('.popup-field').eq(3).find('input[type="number"]').clear().type('4');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    // Clear all
    cy.contains('button', /clear all/i).click({ force: true });

    // Results table should be empty or hidden
    cy.get('.schedule-table table tbody tr').should('not.exist');
  });

  it('should handle error when generating optimal (bruteforce) plan fails', () => {
    const vvnsWithDock = sampleVVNs.map(v => ({ ...v, assignedDock: 'DOCK01' }));
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: vvnsWithDock }).as('getVVNs');
    cy.intercept('GET', '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**', { statusCode: 200, body: [{ dockId: 'DOCK01', dockName: 'Dock Alpha', count: 2 }] }).as('getApprovedDocks');
    cy.intercept('GET', '**/api/PhysicalResource/assigned/dock/*/cranes', { statusCode: 200, body: sampleCranes }).as('getCranes');
    cy.intercept('GET', '**/api/Staff/assigned/*', { statusCode: 200, body: sampleStaff }).as('getStaff1');
    cy.intercept('POST', '**/api/DockingSchedule/run/multicrane/bruteforce?**', { statusCode: 500, body: { error: 'Internal server error' } }).as('runBruteforceError');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.get('input[type="date"]').should('not.be.disabled').type('2025-12-20');
    cy.wait('@getApprovedDocks');

    cy.get('select option').should('have.length.gt', 1);
    cy.get('select').select('Dock Alpha');
    cy.wait(['@getCranes', '@getVVNs']);

    cy.get('.vvn-list ul li', { timeout: 10000 }).should('have.length', 2);

    cy.get('.checkbox-item').contains('.checkbox-label', 'Crane 1').parent().find('input[type="checkbox"]').check({ force: true });
    cy.wait('@getStaff1');

    cy.get('.checkbox-item').contains('.checkbox-label', 'John Doe').parent().find('input[type="checkbox"]').check({ force: true });

    // Configure vessels
    cy.contains('IMO1234567').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.get('.popup-field').eq(0).find('input[type="number"]').clear().type('8');
      cy.get('.popup-field').eq(1).find('input[type="number"]').clear().type('20');
      cy.get('.popup-field').eq(2).find('input[type="number"]').clear().type('3');
      cy.get('.popup-field').eq(3).find('input[type="number"]').clear().type('4');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    cy.contains('IMO7654321').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.get('.popup-field').eq(0).find('input[type="number"]').clear().type('10');
      cy.get('.popup-field').eq(1).find('input[type="number"]').clear().type('22');
      cy.get('.popup-field').eq(2).find('input[type="number"]').clear().type('2');
      cy.get('.popup-field').eq(3).find('input[type="number"]').clear().type('3');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    cy.contains('button', /generate optimal plan/i, { timeout: 10000 }).should('be.visible');
    cy.contains('button', /generate optimal plan/i).click();
    cy.wait('@runBruteforceError');
  });

  it('should handle error when generating greedy plan fails', () => {
    const vvnsWithDock = sampleVVNs.map(v => ({ ...v, assignedDock: 'DOCK01' }));
    cy.intercept('GET', '**/api/VesselVisitNotification/submissionDateRange?**', { statusCode: 200, body: vvnsWithDock }).as('getVVNs');
    cy.intercept('GET', '**/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?**', { statusCode: 200, body: [{ dockId: 'DOCK01', dockName: 'Dock Alpha', count: 2 }] }).as('getApprovedDocks');
    cy.intercept('GET', '**/api/PhysicalResource/assigned/dock/*/cranes', { statusCode: 200, body: sampleCranes }).as('getCranes');
    cy.intercept('GET', '**/api/Staff/assigned/*', { statusCode: 200, body: sampleStaff }).as('getStaff1');
    cy.intercept('POST', '**/api/DockingSchedule/run/multicrane/greedy?**', { statusCode: 500, body: { error: 'Internal server error' } }).as('runGreedyError');

    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocksInit', '@getPhysicalResources']);

    cy.get('input[type="date"]').should('not.be.disabled').type('2025-12-20');
    cy.wait('@getApprovedDocks');

    cy.get('select option').should('have.length.gt', 1);
    cy.get('select').select('Dock Alpha');
    cy.wait(['@getCranes', '@getVVNs']);

    cy.get('.vvn-list ul li', { timeout: 10000 }).should('have.length', 2);

    cy.get('.checkbox-item').contains('.checkbox-label', 'Crane 1').parent().find('input[type="checkbox"]').check({ force: true });
    cy.wait('@getStaff1');

    cy.get('.checkbox-item').contains('.checkbox-label', 'John Doe').parent().find('input[type="checkbox"]').check({ force: true });

    // Configure vessels
    cy.contains('IMO1234567').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.get('.popup-field').eq(0).find('input[type="number"]').clear().type('8');
      cy.get('.popup-field').eq(1).find('input[type="number"]').clear().type('20');
      cy.get('.popup-field').eq(2).find('input[type="number"]').clear().type('3');
      cy.get('.popup-field').eq(3).find('input[type="number"]').clear().type('4');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    cy.contains('IMO7654321').parent().parent().find('button').contains(/configure/i).click();
    cy.get('.popup-dialog').within(() => {
      cy.get('.popup-field').eq(0).find('input[type="number"]').clear().type('10');
      cy.get('.popup-field').eq(1).find('input[type="number"]').clear().type('22');
      cy.get('.popup-field').eq(2).find('input[type="number"]').clear().type('2');
      cy.get('.popup-field').eq(3).find('input[type="number"]').clear().type('3');
    });
    cy.get('.popup-dialog').contains('button', /save/i).click();
    cy.get('.popup-dialog').should('not.exist');

    cy.contains('button', /generate fast plan/i, { timeout: 10000 }).should('be.visible');
    cy.contains('button', /generate fast plan/i).click();
    cy.wait('@runGreedyError');
  });
});

