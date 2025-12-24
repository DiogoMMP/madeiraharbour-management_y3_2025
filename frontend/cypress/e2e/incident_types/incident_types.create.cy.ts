describe('Incident Types — Create', () => {
  const uniqueName = `E2E Create ${Date.now()}`;

  it('creates an incident type (stubbed API)', () => {
    // Inline minimal fixture used by the tests to avoid relying on missing fixture files
    const fixture = {
      description: 'Fixture description',
      severityLevel: 'Minor',
      level: 2,
      parentIncidentType: null,
    };

    const created = { ...fixture, id: `id-${Date.now()}`, name: uniqueName };

    // stub current user so route guards allow access — include roles array to match app expectations
    cy.intercept('GET', '**/api/me', { statusCode: 200, body: { id: 'E2E-ADMIN', name: 'Admin User', role: 'Admin', roles: ['Admin'] } }).as('getMe');

    // stub translations to avoid load delays
    cy.intercept('GET', '**/i18n/**', { statusCode: 200, body: {} }).as('i18n');

    // stub initial list load used by loadInitialData
    cy.intercept('GET', '**/oem-api/incident_types*', { statusCode: 200, body: [] }).as('getListInit');

    // Use the OEM API path used by the service implementation for create
    cy.intercept('POST', '**/oem-api/incident_types', {
      statusCode: 201,
      body: created,
    }).as('createIncidentType');

    // use the actual route used in the app
    cy.visit('/incident-types/create');

    // wait for auth, translations and initial list load so the form has been initialized
    cy.wait(['@getMe', '@i18n', '@getListInit']);

    // wait for the form element to be visible before interacting
    cy.get('form.grid-form', { timeout: 10000 }).should('be.visible');

    // use real selectors from the template, wait longer for visibility
    cy.get('input[formControlName="name"]', { timeout: 10000 }).should('be.visible').type(uniqueName);
    cy.get('textarea[formControlName="description"]', { timeout: 10000 }).should('be.visible').type('Created by Cypress stub');
    cy.get('select[formControlName="severityLevel"]', { timeout: 10000 }).select(created.severityLevel || 'Minor');

    cy.get('button.primary-btn.resource-save-btn').click();

    cy.wait('@createIncidentType').its('response.statusCode').should('eq', 201);

    // verify list shows the created name by stubbing list response on the OEM API path
    cy.intercept('GET', '**/oem-api/incident_types*', { statusCode: 200, body: [created] }).as('getList');
    cy.visit('/incident-types');
    cy.wait('@getList');

    // Switch to flat view so table selectors work reliably
    cy.get('.filters-bar').within(() => {
      cy.get('select').last().select('flat');
    });

    cy.get('table.data-table').should('be.visible');
    cy.contains('table.data-table tbody tr', uniqueName).should('exist');
  });

  it('shows validation errors on missing name', () => {
    // stub current user and translations
    cy.intercept('GET', '**/api/me', { statusCode: 200, body: { id: 'E2E-ADMIN', name: 'Admin User', role: 'Admin', roles: ['Admin'] } }).as('getMe');
    cy.intercept('GET', '**/i18n/**', { statusCode: 200, body: {} }).as('i18n');
    cy.intercept('GET', '**/oem-api/incident_types*', { statusCode: 200, body: [] }).as('getListInit');

    cy.visit('/incident-types/create');
    cy.wait(['@getMe', '@i18n', '@getListInit']);

    cy.get('form.grid-form', { timeout: 10000 }).should('be.visible');
    cy.get('textarea[formControlName="description"]', { timeout: 10000 }).should('be.visible').type('No name provided');
    // Force click the disabled submit to trigger Angular validation UI
    cy.get('button.primary-btn.resource-save-btn').click({ force: true });
    // the app shows invalid controls; check that the name control has ng-invalid class on the form control
    cy.get('input[formControlName="name"]').should('have.class', 'ng-invalid');
  });

  it('creates a child incident type when a parent exists', () => {
    const parent = { id: 'parent-1', name: 'Parent Type', description: 'Parent', severityLevel: 'Minor', parentIncidentType: null };
    const child = { id: `child-${Date.now()}`, name: `Child E2E ${Date.now()}`, description: 'Child created', severityLevel: 'Minor', parentIncidentType: { parentIncidentTypeId: parent.id } };

    // stub current user and translations
    cy.intercept('GET', '**/api/me', { statusCode: 200, body: { id: 'E2E-ADMIN', name: 'Admin User', role: 'Admin', roles: ['Admin'] } }).as('getMe');
    cy.intercept('GET', '**/i18n/**', { statusCode: 200, body: {} }).as('i18n');

    // initial list returns the parent so the parent select is populated
    cy.intercept('GET', '**/oem-api/incident_types*', { statusCode: 200, body: [parent] }).as('getList');
    cy.intercept('POST', '**/oem-api/incident_types', { statusCode: 201, body: child }).as('createChild');

    cy.visit('/incident-types/create');
    cy.wait(['@getMe', '@i18n', '@getList']);
    cy.get('form.grid-form', { timeout: 10000 }).should('be.visible');

    cy.get('input[formControlName="name"]').type(child.name);
    cy.get('textarea[formControlName="description"]').type(child.description);
    cy.get('select[formControlName="severityLevel"]').select(child.severityLevel);

    // mark as child, set target level and choose parent
    cy.get('input[formControlName="isChild"]').check({ force: true });
    cy.get('input[formControlName="targetLevel"]').clear().type('2');
    cy.get('select[formControlName="parentIncidentTypeId"]').select(parent.id);

    cy.get('button.primary-btn.resource-save-btn').click();
    cy.wait('@createChild').its('response.statusCode').should('eq', 201);

    // verify created child appears in list
    cy.intercept('GET', '**/oem-api/incident_types*', { statusCode: 200, body: [child] }).as('getListAfter');
    cy.visit('/incident-types');
    cy.wait(['@getMe', '@i18n', '@getListAfter']);
    cy.get('.filters-bar').within(() => cy.get('select').last().select('flat'));
    cy.get('table.data-table').should('be.visible');
    cy.contains('table.data-table tbody tr', child.name).should('exist').within(() => {
      cy.contains(parent.id).should('exist');
    });
  });
});
