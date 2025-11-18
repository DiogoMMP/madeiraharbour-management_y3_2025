/*
  Docks - List E2E (deterministic, backend-stubbed)

  Approach (same spirit as vvn.list):
  - Force English translations via wildcard i18n intercept.
  - Stub /api/me with an authorized role (PortAuthorityOfficer) to pass guards.
  - For each test, stub the list endpoint and any server-driven filters the UI calls (id/name/location/vesselType),
    returning deterministic arrays so the table renders stable data.
*/

describe('Docks - List E2E', () => {
  const basePath = '/docks';

  // Stable dataset used across tests
  const sampleDocks = [
    { dockId: 'D00001', dockName: 'Dock 00001', location: 'Pier 1', length: 250, depth: 9, maxDraft: 8, vesselTypes: ['Feeder'] },
    { dockId: 'D00002', dockName: 'Dock 00002', location: 'Pier 2', length: 300, depth: 10, maxDraft: 9, vesselTypes: ['Panamax'] },
    { dockId: 'D00003', dockName: 'Dock 00003', location: 'Pier 3', length: 350, depth: 11, maxDraft: 10, vesselTypes: ['Post-Panamax'] },
  ];

  beforeEach(() => {
    // i18n (wildcard catches absolute and relative)
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '**/i18n/*.json', (req) => req.reply({ statusCode: 200, body: en, headers: { 'content-type': 'application/json' } }));
    });
    // Auth
    cy.intercept('GET', '**/api/me', { statusCode: 200, body: { id: 'E2E-OFFICER', name: 'Officer User', role: 'PortAuthority', roles: ['PortAuthority'] } }).as('getMe');
  });

  it('loads list and shows rows', () => {
    cy.intercept('GET', '**/api/Dock', { statusCode: 200, body: sampleDocks }).as('getDocks');
    cy.visit(basePath);
    cy.wait(['@getMe', '@getDocks']);

    cy.get('table').should('exist');
    cy.get('table tbody tr').should('have.length', sampleDocks.length);
    cy.contains('td', 'D00001').should('exist');
    cy.contains('td', 'Dock 00002').should('exist');
    cy.contains('td', 'Pier 3').should('exist');
  });

  it('filters by Dock ID (server-driven)', () => {
    cy.intercept('GET', '**/api/Dock', { statusCode: 200, body: sampleDocks }).as('getDocks');
    cy.intercept('GET', '**/api/Dock/D00001', { statusCode: 200, body: sampleDocks[0] }).as('getById');

    cy.visit(basePath);
    cy.wait('@getDocks');

    cy.get('input[aria-label="Dock ID filter"]').clear().type('D00001').blur();
    cy.wait('@getById');

    cy.get('table tbody tr').should('have.length', 1);
    cy.contains('td', 'D00001').should('exist');
  });

  it('filters by Name (server-driven)', () => {
    cy.intercept('GET', '**/api/Dock', { statusCode: 200, body: sampleDocks }).as('getDocks');
    cy.intercept('GET', '**/api/Dock/name/**', { statusCode: 200, body: [sampleDocks[2]] }).as('getByName');
    // Name filtering is handled client-side in this list, so no server call expected

    cy.visit(basePath);
    cy.wait('@getDocks');

    cy.get('input[placeholder]').filter('[placeholder*="Search by Name"], [placeholder*="Pesquisar por Nome"]').first()
      .clear().type('Dock 00003').blur();
    // allow client-side debounce and also let the optional server route (if called) complete
    cy.wait(200);

    cy.get('table tbody tr').should('have.length', 1);
    cy.get('table tbody tr td').eq(1).should('contain.text', 'Dock 00003');
  });

  it('filters by Vessel Type (server-driven)', () => {
    cy.intercept('GET', '**/api/Dock', { statusCode: 200, body: sampleDocks }).as('getDocks');
    cy.intercept('GET', '**/api/Dock/vesselType/Feeder', { statusCode: 200, body: sampleDocks.filter(d => d.vesselTypes.includes('Feeder')) }).as('byTypeFeeder');
    cy.intercept('GET', '**/api/Dock/vesselType/Panamax', { statusCode: 200, body: sampleDocks.filter(d => d.vesselTypes.includes('Panamax')) }).as('byTypePanamax');
    cy.intercept('GET', '**/api/Dock/vesselType/Post-Panamax', { statusCode: 200, body: sampleDocks.filter(d => d.vesselTypes.includes('Post-Panamax')) }).as('byTypePost');

    cy.visit(basePath);
    cy.wait('@getDocks');

    cy.get('table').should('exist');
    cy.get('select').first().should('exist');

    // Select Feeder
    cy.get('select').first().select('Feeder');
    cy.wait('@byTypeFeeder');
    cy.get('table tbody tr').should('have.length', 1);
    cy.contains('td', 'D00001').should('exist');

    // Select Panamax
    cy.get('select').first().select('Panamax');
    cy.wait('@byTypePanamax');
    cy.get('table tbody tr').should('have.length', 1);
    cy.contains('td', 'D00002').should('exist');

    // Select Post-Panamax
    cy.get('select').first().select('Post-Panamax');
    cy.wait('@byTypePost');
    cy.get('table tbody tr').should('have.length', 1);
    cy.contains('td', 'D00003').should('exist');
  });

  it('filters by Location (server-driven)', () => {
    cy.intercept('GET', '**/api/Dock', { statusCode: 200, body: sampleDocks }).as('getDocks');
    cy.intercept('GET', '**/api/Dock/location/**', { statusCode: 200, body: [sampleDocks[2]] }).as('byLocation');

    cy.visit(basePath);
    cy.wait('@getDocks');

    cy.get('input[aria-label="Location filter"]').clear().type('Pier 3').blur();
    cy.wait('@byLocation');
    cy.get('table tbody tr').should('have.length', 1);
    cy.get('table tbody tr td').eq(1).should('contain.text', 'Dock 00003');
  });

  it('clear filters restores full list', () => {
    cy.intercept('GET', '**/api/Dock', { statusCode: 200, body: sampleDocks }).as('getDocks');
    cy.intercept('GET', '**/api/Dock/D00003', { statusCode: 200, body: sampleDocks[2] }).as('byId');

    cy.visit(basePath);
    cy.wait('@getDocks');

    cy.get('input[aria-label="Dock ID filter"]').clear().type('D00003').blur();
    cy.wait('@byId');
    cy.get('table tbody tr').should('have.length', 1);

    cy.contains('button', /clear/i).click();
    cy.get('table tbody tr').should('have.length', sampleDocks.length);
  });

  it('add button navigates to register page', () => {
    cy.intercept('GET', '**/api/Dock', { statusCode: 200, body: sampleDocks }).as('getDocks');
    cy.visit(basePath);
    cy.wait('@getDocks');

    cy.get('button.add-btn', { timeout: 10000 }).should('be.visible').click();
    cy.location('pathname', { timeout: 10000 }).should('include', '/docks/register');
  });

  it('edit button navigates to update page', () => {
    const list = [sampleDocks[0], sampleDocks[1]];
    cy.intercept('GET', '**/api/Dock', { statusCode: 200, body: list }).as('getDocks');
    cy.visit(basePath);
    cy.wait('@getDocks');

    cy.contains('table tbody tr td', 'D00002').should('exist').closest('tr').within(() => {
      cy.get('button.action-btn').click();
    });
    cy.location('pathname', { timeout: 10000 }).should('include', '/docks/update/D00002');
  });
});
