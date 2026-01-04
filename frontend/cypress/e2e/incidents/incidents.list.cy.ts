/// <reference types="cypress" />

describe('Incidents — List & Filter', () => {
  const mockIncident1 = {
    id: 'INC-2026-00001',
    incidentTypeId: 'TYPE-001',
    startTime: '2026-01-04T10:00:00Z',
    endTime: '2026-01-04T12:00:00Z',
    severity: 'Major',
    description: 'Test incident 1',
    creatorId: 'operator-1',
    affectedVves: ['2026-APRAM-VVE000001'],
    duration: 120,
    status: 'Resolved'
  };

  const mockIncident2 = {
    id: 'INC-2026-00002',
    incidentTypeId: 'TYPE-002',
    startTime: '2026-01-05T08:00:00Z',
    severity: 'Critical',
    description: 'Active incident',
    creatorId: 'operator-1',
    affectedVves: ['2026-APRAM-VVE000002', '2026-APRAM-VVE000003'],
    status: 'Active'
  };

  beforeEach(() => {
    // Force English translations
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '**/i18n/*.json', (req) => {
        req.reply({ statusCode: 200, body: en, headers: { 'content-type': 'application/json' } });
      });
    });

    // Stub auth
    cy.intercept('GET', '**/api/me', {
      statusCode: 200,
      body: { id: 'E2E-ADMIN', name: 'Admin User', role: 'Admin', roles: ['Admin'] }
    }).as('getMe');


    // Stub incidents list
    cy.intercept('GET', '**/oem-api/incidents', {
      statusCode: 200,
      body: { count: 2, data: [mockIncident1, mockIncident2] }
    }).as('getIncidents');
  });

  it('displays list of incidents', () => {
    cy.visit('/incidents');
    cy.wait(['@getMe', '@getIncidents']);

    // Should display both incidents
    cy.contains('INC-001', { timeout: 10000 }).should('exist');
    cy.contains('INC-002').should('exist');
  });

  it('filters incidents by severity', () => {
    cy.visit('/incidents');
    cy.wait(['@getMe', '@getIncidents']);

    // Wait for table to load
    cy.get('table', { timeout: 10000 }).should('exist');

    // Find the severity filter select and choose Critical
    cy.get('.filter-item').contains('label', 'Severity').parent().find('select').select('Critical');

    // Wait for client-side filtering
    cy.wait(500);

    // Should show only the critical incident
    cy.get('table tbody tr').filter(':contains("INC-002")').should('exist');
    cy.get('table tbody tr').filter(':contains("INC-001")').should('not.exist');
  });

  it('filters incidents by status', () => {
    cy.visit('/incidents');
    cy.wait(['@getMe', '@getIncidents']);

    // Wait for table to load
    cy.get('table', { timeout: 10000 }).should('exist');

    // Find the status filter select and choose Active
    cy.get('.filter-item').contains('label', 'Status').parent().find('select').select('Active');

    // Wait for client-side filtering
    cy.wait(500);

    // Should show only the active incident
    cy.get('table tbody tr').filter(':contains("INC-002")').should('exist');
    cy.get('table tbody tr').filter(':contains("INC-001")').should('not.exist');
  });

  it('clears filters', () => {
    cy.visit('/incidents');
    cy.wait(['@getMe', '@getIncidents']);

    // Wait for table to load
    cy.get('table', { timeout: 10000 }).should('exist');

    // Apply a filter - select Resolved status
    cy.get('.filter-item').contains('label', 'Status').parent().find('select').select('Resolved');

    // Wait for filtering
    cy.wait(500);

    // Should show only resolved incident
    cy.get('table tbody tr').filter(':contains("INC-001")').should('exist');
    cy.get('table tbody tr').filter(':contains("INC-002")').should('not.exist');

    // Clear filters - find the button in filters-section
    cy.get('.filters-section').find('button.btn-secondary').click();

    // Wait for filter clearing
    cy.wait(500);

    // Both incidents should be visible again
    cy.get('table tbody tr').filter(':contains("INC-001")').should('exist');
    cy.get('table tbody tr').filter(':contains("INC-002")').should('exist');
  });

  it('highlights active incidents', () => {
    cy.visit('/incidents');
    cy.wait(['@getMe', '@getIncidents']);

    // The active incident row should have the active-incident class
    cy.contains('tr', 'INC-002').should('have.class', 'active-incident');
  });

  it('filters incidents by VVE ID', () => {
    cy.visit('/incidents');
    cy.wait(['@getMe', '@getIncidents']);

    // Wait for table to load
    cy.get('table', { timeout: 10000 }).should('exist');

    // Filter by VVE ID - find the input with placeholder or label VVE ID
    cy.get('.filter-item').contains('label', 'VVE ID').parent().find('input').clear().type('2026-APRAM-VVE000001');

    // Wait for filtering
    cy.wait(500);

    // Should show only incident with that VVE
    cy.get('table tbody tr').filter(':contains("INC-001")').should('exist');
    cy.get('table tbody tr').filter(':contains("INC-002")').should('not.exist');
  });

  it('displays table with incident data', () => {
    cy.visit('/incidents');
    cy.wait(['@getMe', '@getIncidents']);

    // Table should exist
    cy.get('table').should('exist');

    // Should have 2 data rows
    cy.get('table tbody tr').filter(':contains("INC-")').should('have.length', 2);

    // Check affected VVEs are displayed
    cy.contains('tr', 'INC-001').should('contain', '1 VVE(s)');
    cy.contains('tr', 'INC-002').should('contain', '2 VVE(s)');
  });
});

