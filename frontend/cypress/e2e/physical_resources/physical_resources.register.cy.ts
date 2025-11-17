describe('Physical Resources Register E2E', () => {
  const basePath = '/physical-resources/register';

  beforeEach(() => {
    // Force English translations for deterministic messages
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '/i18n/*.json', (req) => {
        req.reply({ statusCode: 200, body: en, headers: { 'content-type': 'application/json' } });
      });
    });

    // Provide resource types and qualifications deterministically
    cy.intercept('GET', '/api/PhysicalResource/types', { statusCode: 200, body: ['Truck', 'FixedCrane', 'MobileCrane', 'Other'] }).as('getTypes');
    cy.intercept('GET', '/api/Qualification', { statusCode: 200, body: [{ qualificationName: 'ForkliftCert' }, { qualificationName: 'GenericCert' }] }).as('getQuals');
  });

  it('creates a physical resource (happy path) - Truck type', () => {
    // We'll keep an in-memory created resource so the list endpoint can return it after creation
    let created: any = null;

    // Intercept list calls and return the created resource once available
    cy.intercept('GET', '/api/PhysicalResource', (req) => {
      if (created) {
        req.reply({ statusCode: 200, body: [created] });
      } else {
        req.reply({ statusCode: 200, body: [] });
      }
    }).as('listResources');

    // Intercept create and capture the request body, then set created for subsequent list responses
    cy.intercept('POST', '/api/PhysicalResource', (req) => {
      // Map request body to the client DTO shape the list expects
      created = {
        PhysicalResourceId: req.body.PhysicalResourceId || req.body.PhysicalResourceId,
        Description: req.body.Description || null,
        PhysicalResourceType: req.body.PhysicalResourceType || null,
        PhysicalResourceStatus: 'Active',
        SetupMinutes: req.body.SetupMinutes ?? null,
        AssignedStorageAreaId: req.body.AssignedStorageAreaId ?? null,
        AssignedDockName: req.body.AssignedDockName ?? null,
        OperationalCapacity: req.body.OperationalCapacity ?? null,
        OperationalWindow: req.body.OperationalWindow ?? null,
        Qualifications: req.body.QualificationsNames ?? req.body.Qualifications ?? null
      };

      req.reply({ statusCode: 201, body: created });
    }).as('createResource');

    // Visit register page and wait for form data
    cy.visit(basePath);
    cy.wait(['@getTypes', '@getQuals']);

    // Fill the form fields using formControlName attributes
    cy.get('input[formControlName="PhysicalResourceId"]').as('id').clear().type('PR-NEW');
    cy.get('input[formControlName="Description"]').clear().type('E2E created physical resource');

    // Select type = Truck
    cy.get('select[formControlName="PhysicalResourceType"]').select('Truck');

    // Setup minutes (optional)
    cy.get('input[formControlName="SetupMinutes"]').clear().type('5');

    // Because type is Truck, the form requires OperationalCapacity_ContainersPerTrip and AverageSpeed
    cy.get('input[formControlName="OperationalCapacity_ContainersPerTrip"]').clear().type('2');
    cy.get('input[formControlName="OperationalCapacity_AverageSpeedKmph"]').clear().type('20');

    // Fill an assigned storage area to show it gets sent
    cy.get('input[formControlName="AssignedStorageAreaId"]').clear().type('SA12345');

    // Pick the first qualification checkbox if present
    cy.get('.checkbox-item input[type="checkbox"]').first().check({ force: true });

    // Submit the form by clicking the save button
    cy.get('button.resource-save-btn').as('saveBtn').should('exist').click();

    // Wait for the create request and assert its payload
    cy.wait('@createResource').then((interception) => {
      expect(interception.request.body).to.have.property('PhysicalResourceId', 'PR-NEW');
      expect(interception.request.body).to.have.property('PhysicalResourceType', 'Truck');
      // OperationalCapacity object should include containersPerTrip and averageSpeedKmph
      expect(interception.request.body).to.have.property('OperationalCapacity');
      expect(interception.request.body.OperationalCapacity).to.have.property('containersPerTrip');
      expect(interception.request.body.OperationalCapacity).to.have.property('averageSpeedKmph');
    });

    // After successful creation the page navigates back to list; wait for the list to be fetched
    cy.wait('@listResources');
    cy.url().should('include', '/physical-resources');

    // Verify the created row appears in the table
    cy.get('table tbody tr').should('have.length', 1);
    cy.get('table tbody tr td').first().should('contain.text', 'PR-NEW');
    cy.get('table tbody tr td').eq(1).should('contain.text', 'E2E created physical resource');
  });

  it('shows validation errors when required fields are missing and does not call create API', () => {
    // Intercept POST and fail the test if called
    cy.intercept('POST', '/api/PhysicalResource', (req) => {
      throw new Error('Create API was called despite validation errors');
    }).as('createShouldNotBeCalled');

    cy.visit(basePath);
    cy.wait(['@getTypes', '@getQuals']);

    // Ensure PhysicalResourceId is empty and click Save
    cy.get('input[formControlName="PhysicalResourceId"]').as('id').clear();
    cy.get('button.resource-save-btn').click();

    // The register component sets an error and shows it in an element with class .error
    cy.get('.error').should('exist').and((el) => {
      // The message is translated; just ensure it's a non-empty string so the user sees it
      expect(el.text().trim().length).to.be.greaterThan(0);
    });
  });
});

