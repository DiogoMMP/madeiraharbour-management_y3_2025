/// <reference types="cypress" />

describe('Incidents — Create', () => {
  const mockIncidentTypes = [
    { id: 'TYPE-001', name: 'Equipment Failure' },
    { id: 'TYPE-002', name: 'Weather Issue' }
  ];

  const mockVves = [
    { vveId: '2026-APRAM-VVE000001', vvnId: '2026-APRAM-000001', vesselIMO: '1234567' },
    { vveId: '2026-APRAM-VVE000002', vvnId: '2026-APRAM-000002', vesselIMO: '7654321' }
  ];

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
  });

  it('displays create form', () => {
    cy.visit('/incidents/create');
    cy.wait(['@getMe', '@getIncidentTypes', '@getVves']);

    // Form elements should be visible
    cy.get('select#incidentType', { timeout: 10000 }).should('exist');
    cy.get('input#startTime').should('exist');
    cy.get('select#severity').should('exist');
    cy.get('select#status').should('exist');
    cy.get('textarea#description').should('exist');
  });

  it('creates a new incident successfully', () => {
    const newIncident = {
      id: 'INC-NEW',
      incidentTypeId: 'TYPE-001',
      startTime: '2026-01-04T10:00:00Z',
      severity: 'Major',
      description: 'Created by Cypress',
      creatorId: 'E2E-ADMIN',
      affectedVves: [],
      status: 'Active'
    };

    // Stub create endpoint
    cy.intercept('POST', '**/oem-api/incidents', {
      statusCode: 201,
      body: { message: 'Created', data: newIncident }
    }).as('createIncident');

    cy.visit('/incidents/create');
    cy.wait(['@getMe', '@getIncidentTypes', '@getVves']);

    // Fill the form
    cy.get('select#incidentType', { timeout: 10000 }).select('TYPE-001');
    cy.get('input#startTime').type('2026-01-04T10:00');
    cy.get('select#severity').select('Major');
    cy.get('select#status').select('Active');
    cy.get('textarea#description').type('Created by Cypress');

    // Submit
    cy.get('button.btn-primary[type="submit"]').click();

    // Verify API call
    cy.wait('@createIncident').its('response.statusCode').should('eq', 201);
  });

  it('validates required fields', () => {
    cy.visit('/incidents/create');
    cy.wait(['@getMe', '@getIncidentTypes', '@getVves']);

    // Try to submit without filling required fields
    cy.get('button.btn-primary[type="submit"]').click();

    // Required fields should have validation
    cy.get('select#incidentType:invalid').should('exist');
  });

  it('cancels and navigates back to list', () => {
    // Stub incidents list for navigation
    cy.intercept('GET', '**/oem-api/incidents', {
      statusCode: 200,
      body: { count: 0, data: [] }
    }).as('getIncidents');

    cy.visit('/incidents/create');
    cy.wait(['@getMe', '@getIncidentTypes', '@getVves']);

    // Click cancel
    cy.get('button.btn-secondary').contains('Cancel').click();

    // Should navigate to list
    cy.url().should('include', '/incidents');
    cy.url().should('not.include', '/create');
  });

  it('selects affected VVEs', () => {
    cy.visit('/incidents/create');
    cy.wait(['@getMe', '@getIncidentTypes', '@getVves']);

    // Check VVE checkboxes
    cy.get('.vve-checkbox input[type="checkbox"]').first().check();

    // Verify checkbox is checked
    cy.get('.vve-checkbox input[type="checkbox"]').first().should('be.checked');
  });
});

