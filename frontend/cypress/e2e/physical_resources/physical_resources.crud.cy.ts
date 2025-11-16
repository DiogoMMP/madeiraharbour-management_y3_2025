describe('Physical Resources - Update / Deactivate / Activate E2E', () => {
  const baseList = '/physical-resources';
  const updatePath = (id: string) => `/physical-resources/update/${encodeURIComponent(id)}`;

  beforeEach(() => {
    // Force English translations for deterministic messages
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '/i18n/*.json', (req) => {
        req.reply({ statusCode: 200, body: en, headers: { 'content-type': 'application/json' } });
      });
    });

    // Mock current user so route guards allow access
    cy.intercept('GET', '/api/me', { statusCode: 200, body: { id: 'test-user', email: 'test@local', role: 'admin', name: 'E2E Admin' } }).as('getMe');

    // Provide resource types and qualifications deterministically
    cy.intercept('GET', '/api/PhysicalResource/types', { statusCode: 200, body: ['Truck', 'FixedCrane', 'MobileCrane', 'Other'] }).as('getTypes');
    cy.intercept('GET', '/api/Qualification', { statusCode: 200, body: [{ qualificationName: 'ForkliftCert' }] }).as('getQuals');
  });

  it('updates a physical resource and shows updated values in the list', () => {
    const id = 'PR-UPD';
    const original = {
      PhysicalResourceId: id,
      Description: 'Original description',
      PhysicalResourceType: 'Truck',
      PhysicalResourceStatus: 'Active',
      SetupMinutes: 5,
      AssignedStorageAreaId: 'SA1',
      OperationalCapacity: { containersPerTrip: 2, averageSpeedKmph: 20 },
      Qualifications: []
    };

    let updated = null as any;

    // stub GET for the item (when navigating to update) and types/quals
    cy.intercept('GET', `/api/PhysicalResource/${encodeURIComponent(id)}`, (req) => req.reply({ statusCode: 200, body: original })).as('getItem');

    // stub PUT update endpoint and capture payload
    cy.intercept('PUT', `/api/PhysicalResource/update/${encodeURIComponent(id)}`, (req) => {
      updated = Object.assign({}, original, req.body);
      req.reply({ statusCode: 200, body: updated });
    }).as('putUpdate');

    // After update, when list is fetched we want to show the updated resource
    const listResponder = (req) => {
      if (updated) req.reply({ statusCode: 200, body: [updated] });
      else req.reply({ statusCode: 200, body: [original] });
    };
    cy.intercept('GET', '/api/PhysicalResource', listResponder).as('listResources');
    cy.intercept('GET', '/api/PhysicalResource/search*', listResponder).as('searchResources');

    // Visit the update page directly
    cy.visit(updatePath(id));
    // wait for the item to load (types/quals may or may not be requested depending on component lifecycle)
    cy.wait('@getItem');

    // Change description and a numeric field
    cy.get('input[formControlName="Description"]').clear().type('Updated description');
    cy.get('input[formControlName="SetupMinutes"]').clear().type('10');

    // Submit the update form
    cy.get('button.resource-save-btn').click();

    // Validate that PUT was called with changes
    cy.wait('@putUpdate').its('request.body').should((body) => {
      expect(body).to.have.property('Description', 'Updated description');
      expect(body).to.have.property('SetupMinutes', 10);
    });

    // Ensure we navigated back to the list and the updated item is shown
    cy.wait('@listResources').its('response.body').should((body) => {
      expect(body).to.be.an('array');
      expect(body[0]).to.have.property('PhysicalResourceStatus', 'Active');
    });

    cy.url().should('include', '/physical-resources');
    cy.get('table tbody tr').should('have.length.greaterThan', 0);
    cy.contains('table tbody tr td', id).closest('tr').within(() => {
      cy.get('td').eq(1).should('contain.text', 'Updated description');
      cy.get('td').eq(4).should('contain.text', 'Yes'); // active -> Yes
    });
  });

  it('deactivates a physical resource via the deactivate page', () => {
    const id = 'PR-DEL';
    const original = {
      PhysicalResourceId: id,
      Description: 'To be deactivated',
      PhysicalResourceType: 'FixedCrane',
      PhysicalResourceStatus: 'Active'
    };

    // Use a dynamic current state so list GETs always return the current value
    let afterDeact = Object.assign({}, original, { PhysicalResourceStatus: 'Inactive' });
    let current = original;

    // Intercept list and search endpoints and return current state
    const dynamicList = (req) => {
      req.reply({ statusCode: 200, body: [current] });
    };
    cy.intercept('GET', '/api/PhysicalResource', dynamicList).as('listDynamic');
    cy.intercept('GET', '/api/PhysicalResource/search*', dynamicList).as('searchDynamic');

    // GET for single item on deactivate page
    cy.intercept('GET', `/api/PhysicalResource/${encodeURIComponent(id)}`, (req) => req.reply({ statusCode: 200, body: current })).as('getItem');

    // interception for deactivate PUT -- update current when called
    cy.intercept('PUT', `/api/PhysicalResource/deactivate/${encodeURIComponent(id)}`, (req) => {
      current = afterDeact;
      req.reply({ statusCode: 200, body: afterDeact });
    }).as('putDeactivate');

    // Visit list and wait for data
    cy.visit(baseList);
    // Wait for auth (route guard) and for the initial list to be fetched
    cy.wait('@getMe');
    // wait for the initial list and assert it's Active
    cy.wait('@listDynamic').its('response.body').should((body) => {
      expect(body).to.be.an('array');
      expect(body[0]).to.have.property('PhysicalResourceStatus', 'Active');
    });

    // Ensure the row is present and shows Active before trying to deactivate
    cy.get('table tbody tr', { timeout: 10000 }).should('exist');
    cy.contains('table tbody tr td', id).closest('tr').within(() => {
      cy.get('td').eq(4).should('contain.text', 'Yes');

      // click the deactivate button (ensure it's visible then click)
      cy.get('button.action-btn-deactivate').should('be.visible').click({ force: true });
    });

    // Wait for navigation and item fetch
    cy.wait(['@getItem']);

    // Click confirm on deactivate page (button text is translated 'Confirm')
    cy.contains('button', 'Confirm').click();

    // Wait for deactivate PUT and then for the refreshed list that should show Inactive
    cy.wait('@putDeactivate');
    cy.wait('@listDynamic').its('response.body').should((body) => {
      expect(body[0]).to.have.property('PhysicalResourceStatus', 'Inactive');
    });

    // Verify in list the resource is now shown as inactive (COMMON.NO -> 'No')
    cy.url().should('include', '/physical-resources');
    cy.contains('table tbody tr td', id).closest('tr').within(() => {
      cy.get('td').eq(4).should('contain.text', 'No');
    });
  });

  it('activates a previously inactive physical resource from the list', () => {
    const id = 'PR-ACT';
    const active = {
      PhysicalResourceId: id,
      Description: 'Previously inactive',
      PhysicalResourceType: 'Truck',
      PhysicalResourceStatus: 'Active'
    };
    const inactive = Object.assign({}, active, { PhysicalResourceStatus: 'Inactive' });
    const afterAct = Object.assign({}, inactive, { PhysicalResourceStatus: 'Active' });

    // Track current state server-side in this test
    let current = inactive; // ensure the resource starts inactive so the test activates it

    // Intercept list GET and always reply with current state (activate test)
    const dynamicList2 = (req) => {
      req.reply({ statusCode: 200, body: [current] });
    };
    cy.intercept('GET', '/api/PhysicalResource', dynamicList2).as('listDynamic');
    cy.intercept('GET', '/api/PhysicalResource/search*', dynamicList2).as('searchDynamic');

    // Intercept deactivate PUT - when called, update current and reply
    cy.intercept('PUT', `/api/PhysicalResource/deactivate/${encodeURIComponent(id)}`, (req) => {
      current = inactive;
      req.reply({ statusCode: 200, body: inactive });
    }).as('putDeactivate');

    // Intercept activate PUT - when called, update current and reply
    cy.intercept('PUT', `/api/PhysicalResource/activate/${encodeURIComponent(id)}`, (req) => {
      current = afterAct;
      req.reply({ statusCode: 200, body: afterAct });
    }).as('putActivate');

    // Visit list and ensure the initial state is Inactive
    cy.visit(baseList);
    cy.wait('@getMe');
    cy.wait('@listDynamic').its('response.body').should((body) => {
      expect(body).to.be.an('array');
      expect(body[0]).to.have.property('PhysicalResourceStatus', 'Inactive');
    });

    cy.contains('table tbody tr td', id).closest('tr').within(() => {
      cy.get('td').eq(4).should('contain.text', 'No');

      // Attempt to click the activate button in the UI
      cy.get('button.action-btn-activate', { timeout: 5000 }).click({ force: true });
    });

    // Wait for activate PUT and the refreshed list
    cy.wait('@putActivate');
    cy.wait('@listDynamic');

    // Verify the UI shows the resource as active again
    cy.contains('table tbody tr td', id).closest('tr').within(() => {
      cy.get('td').eq(4).should('contain.text', 'Yes');
    });
  });
});
