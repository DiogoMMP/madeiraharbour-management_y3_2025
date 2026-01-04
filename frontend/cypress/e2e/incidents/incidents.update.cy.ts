 /// <reference types="cypress" />

describe('Incidents — Update', () => {
  const mockIncidentTypes = [
    { id: 'TYPE-001', name: 'Equipment Failure' },
    { id: 'TYPE-002', name: 'Weather Issue' }
  ];

  const mockVves = [
    { vveId: '2026-APRAM-VVE000001', vvnId: '2026-APRAM-000001', vesselIMO: '1234567' },
    { vveId: '2026-APRAM-VVE000002', vvnId: '2026-APRAM-000002', vesselIMO: '7654321' }
  ];

  const existingIncident = {
    id: 'INC-2026-00001',
    incidentTypeId: 'TYPE-001',
    startTime: '2026-01-04T10:00:00Z',
    endTime: '2026-01-04T12:00:00Z',
    severity: 'Major',
    description: 'Original description',
    creatorId: 'operator-1',
    affectedVves: ['2026-APRAM-VVE000001'],
    duration: 120,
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
      body: { count: 1, data: [existingIncident] }
    }).as('getIncidents');

    // Stub incident types
    cy.intercept('GET', '**/oem-api/incident_types*', {
      statusCode: 200,
      body: mockIncidentTypes
    }).as('getIncidentTypes');

    // Stub VVEs - Use correct endpoint matching VesselVisitExecutionService
    cy.intercept('GET', '**/oem-api/vessel-visit-executions', {
      statusCode: 200,
      body: { count: 2, data: mockVves }
    }).as('getVves');

    // Stub get incident by ID
    cy.intercept('GET', '**/oem-api/incidents/INC-2026-00001', {
      statusCode: 200,
      body: existingIncident
    }).as('getIncident');
  });

  it('loads existing incident data', () => {
    // Start from incidents list
    cy.visit('/incidents');
    cy.wait(['@getMe', '@getIncidents']);

    // Wait for table to load
    cy.get('table', { timeout: 10000 }).should('exist');

    // Click Edit button for INC-2026-00001
    cy.contains('tr', 'INC-2026-00001').find('button.btn-info').click();

    // Wait for update page to load
    cy.wait(['@getIncidentTypes', '@getVves', '@getIncident']);

    // Wait for form to be visible
    cy.get('form', { timeout: 10000 }).should('exist');

    // Verify fields are populated
    cy.get('select#incidentType', { timeout: 10000 }).should('have.value', 'TYPE-001');
    cy.get('select#severity').should('have.value', 'Major');
    cy.get('select#status').should('have.value', 'Active');
    cy.get('textarea#description').should('have.value', 'Original description');
  });

  it('updates an incident successfully', () => {
    const updatedIncident = {
      ...existingIncident,
      description: 'Updated by Cypress',
      status: 'Resolved'
    };

    // Stub update endpoint
    cy.intercept('PUT', '**/oem-api/incidents/INC-2026-00001', {
      statusCode: 200,
      body: { message: 'Updated', data: updatedIncident }
    }).as('updateIncident');

    // Start from incidents list
    cy.visit('/incidents');
    cy.wait(['@getMe', '@getIncidents']);

    // Wait for table to load
    cy.get('table', { timeout: 10000 }).should('exist');

    // Click Edit button for INC-2026-00001
    cy.contains('tr', 'INC-2026-00001').find('button.btn-info').click();

    // Wait for update page to load
    cy.wait(['@getIncidentTypes', '@getVves', '@getIncident']);

    // Wait for form to be visible
    cy.get('form', { timeout: 10000 }).should('exist');

    // Modify fields
    cy.get('textarea#description', { timeout: 10000 }).should('be.visible').clear().type('Updated by Cypress');
    cy.get('select#status').select('Resolved');

    // Submit
    cy.get('button.btn-primary[type="submit"]').click();

    // Verify API call
    cy.wait('@updateIncident').its('response.statusCode').should('eq', 200);
  });

  it('resolves incident by setting end time', () => {
    const resolvedIncident = {
      ...existingIncident,
      endTime: '2026-01-04T14:00:00Z',
      status: 'Resolved',
      duration: 240
    };

    cy.intercept('PUT', '**/oem-api/incidents/INC-2026-00001', {
      statusCode: 200,
      body: { message: 'Updated', data: resolvedIncident }
    }).as('updateIncident');

    // Start from incidents list
    cy.visit('/incidents');
    cy.wait(['@getMe', '@getIncidents']);

    // Wait for table to load
    cy.get('table', { timeout: 10000 }).should('exist');

    // Click Edit button for INC-2026-00001
    cy.contains('tr', 'INC-2026-00001').find('button.btn-info').click();

    // Wait for update page to load
    cy.wait(['@getIncidentTypes', '@getVves', '@getIncident']);

    // Wait for form to be visible
    cy.get('form', { timeout: 10000 }).should('exist');

    // Set end time and status to resolved
    cy.get('input#endTime', { timeout: 10000 }).should('be.visible').clear().type('2026-01-04T14:00');
    cy.get('select#status').select('Resolved');

    // Submit
    cy.get('button.btn-primary[type="submit"]').click();

    cy.wait('@updateIncident').its('response.statusCode').should('eq', 200);
  });

  it('displays affected VVEs with correct initial state', () => {
    // Start from incidents list
    cy.visit('/incidents');
    cy.wait(['@getMe', '@getIncidents']);

    // Wait for table to load
    cy.get('table', { timeout: 10000 }).should('exist');

    // Click Edit button for INC-2026-00001
    cy.contains('tr', 'INC-2026-00001').find('button.btn-info').click();

    // Wait for update page to load
    cy.wait(['@getIncidentTypes', '@getVves', '@getIncident']);

    // Wait for form to be visible
    cy.get('form', { timeout: 10000 }).should('exist');

    // Wait for VVEs to load
    cy.get('.vve-checkbox', { timeout: 10000 }).should('have.length', 2);

    // The first VVE (2026-APRAM-VVE000001) should be checked since it's in affectedVves
    cy.get('.vve-checkbox').first().find('input[type="checkbox"]').should('be.checked');
  });
});


