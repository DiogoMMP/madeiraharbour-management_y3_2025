/*
  Operation Plans - Edit E2E Tests

  Tests the US 4.1.4: Manually edit an Operation Plan

  Acceptance Criteria:
  - Manager can select an existing plan and modify details
  - Changes include assigned resources/staff, schedule times
  - All changes must include a reason (audit trail)
  - REST API endpoint validates and stores the update

  Approach:
  - Force English translations via wildcard i18n intercept
  - Stub /api/me with authorized role (LogisticsOperator)
  - Stub GET /oem-api/operationplans/:id to load plan
  - Stub PUT /oem-api/operationplans/update/:id for updates
  - Test form population, validation, and submission
*/

describe('Operation Plans - Edit E2E', () => {
  const testPlanId = 'OP-2025-00001';

  // Sample operation plan for testing
  const sampleOperationPlan = {
    id: 'OP-2025-00001',
    imo: '1234567',
    day: { year: 2025, month: 12, day: 17 },
    author: 'Test Author',
    algorithm: 'Heuristic',
    docks: [{ dockId: 'D-00001' }],
    resources: [
      { resourceId: 'crane-1', dockId: 'D-00001', assignedStaffId: 'staff-1' }
    ],
    staff: [
      { staffId: 'staff-1', dockId: 'D-00001', assignedResourceId: 'crane-1' }
    ],
    operations: [
      {
        imo: '1234567',
        operationType: 'Loading',
        dockId: 'D-00001',
        timeWindow: { startHour: 8, endHour: 12 },
        assignedResourceId: 'crane-1',
        assignedStaffId: 'staff-1'
      }
    ],
    createdAt: { year: 2025, month: 12, day: 17 }
  };

  // Updated plan after successful update
  const updatedOperationPlan = {
    ...sampleOperationPlan,
    day: { year: 2025, month: 12, day: 18 },
    operations: [
      {
        ...sampleOperationPlan.operations[0],
        timeWindow: { startHour: 10, endHour: 14 }
      }
    ]
  };

  // Helper function to set up all intercepts
  const setupIntercepts = () => {
    // i18n - force English translations
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '**/i18n/*.json', (req) => {
        req.reply({ statusCode: 200, body: en, headers: { 'content-type': 'application/json' } });
      });
    });

    // Auth - stub user with LogisticsOperator role
    cy.intercept('GET', '**/api/me', (req) => {
      req.reply({
        statusCode: 200,
        body: {
          id: 'E2E-LOGISTICS-OP',
          name: 'Logistics Operator',
          role: 'LogisticsOperator',
          roles: ['LogisticsOperator']
        }
      });
    }).as('getMe');

    // Stub the operation plan endpoint
    cy.intercept('GET', '**/oem-api/operationplans/OP-2025-00001', {
      statusCode: 200,
      body: sampleOperationPlan
    }).as('getPlan');

    // Stub update endpoint
    cy.intercept('PUT', '**/oem-api/operationplans/update/**', {
      statusCode: 200,
      body: updatedOperationPlan
    }).as('updatePlan');

    // Stub date-range endpoint for list page
    cy.intercept('GET', '**/oem-api/operationplans/date-range**', {
      statusCode: 200,
      body: [sampleOperationPlan]
    }).as('getByDateRange');

    // Stub get all operation plans for list page
    cy.intercept('GET', '**/oem-api/operationplans', {
      statusCode: 200,
      body: [sampleOperationPlan]
    }).as('getAllPlans');

    // Stub vessel endpoint
    cy.intercept('GET', '**/oem-api/operationplans/vvn/**', {
      statusCode: 200,
      body: [sampleOperationPlan]
    }).as('getByVessel');
  };

  // Helper to visit the edit page via the list page
  const visitEditPage = () => {
    // Go to the list page first
    cy.visit('/operation-plans');
    cy.wait('@getMe');

    // Wait for Angular to fully initialize
    cy.get('input[name="startDate"]', { timeout: 10000 })
      .should('be.visible')
      .and('not.be.disabled')
      .and('be.enabled');

    // Type the date directly (input should be empty by default)
    cy.get('input[name="startDate"]').type('2025-12-17', { delay: 50 });

    // Trigger the change event by clicking elsewhere
    cy.get('h1').click();

    cy.wait('@getByDateRange');

    // Wait for the table to appear with our plan
    cy.get('table tbody tr').should('have.length.at.least', 1);
    cy.contains('td', testPlanId).should('exist');

    // Click the edit button on the row with our plan
    cy.contains('tr', testPlanId).find('button.edit-btn').click();

    // Wait for the edit page to load
    cy.wait('@getPlan');
    cy.url().should('include', '/operation-plans/edit');

    // Ensure the form is visible
    cy.get('.edit-form').should('exist');
  };

  beforeEach(() => {
    setupIntercepts();
  });

  describe('Initial Load', () => {
    it('displays the edit page title and loads plan data', () => {
      visitEditPage();

      // Should show page title
      cy.get('h1').should('exist');

      // Plan info should be displayed
      cy.contains(testPlanId).should('exist');
      cy.contains('1234567').should('exist'); // Vessel IMO
      cy.contains('Heuristic').should('exist'); // Algorithm
    });

    it('displays plan information in read-only section', () => {
      visitEditPage();

      // Info card should display plan details
      cy.get('.info-card').within(() => {
        cy.contains(testPlanId).should('exist');
        cy.contains('1234567').should('exist');
        cy.contains('Heuristic').should('exist');
        cy.contains('Test Author').should('exist');
      });
    });

    it('populates date fields with plan day data', () => {
      visitEditPage();

      // Day fields should be populated
      cy.get('input[formControlName="day"]').should('have.value', '17');
      cy.get('input[formControlName="month"]').should('have.value', '12');
      cy.get('input[formControlName="year"]').should('have.value', '2025');
    });

    it('populates docks from plan data', () => {
      visitEditPage();

      // Docks should be populated
      cy.get('.docks-list input[formControlName="dockId"]').should('have.value', 'D-00001');
    });

    it('populates resources from plan data', () => {
      visitEditPage();

      // Resources should be populated
      cy.get('.resources-list input[formControlName="resourceId"]').first().should('have.value', 'crane-1');
      cy.get('.resources-list input[formControlName="dockId"]').first().should('have.value', 'D-00001');
    });

    it('populates staff from plan data', () => {
      visitEditPage();

      // Staff should be populated
      cy.get('.staff-list input[formControlName="staffId"]').first().should('have.value', 'staff-1');
      cy.get('.staff-list input[formControlName="dockId"]').first().should('have.value', 'D-00001');
    });

    it('populates operations from plan data', () => {
      visitEditPage();

      // Operations should be populated
      cy.get('.operations-list input[formControlName="startHour"]').first().should('have.value', '8');
      cy.get('.operations-list input[formControlName="endHour"]').first().should('have.value', '12');
    });

    it('has a back link to the list page', () => {
      visitEditPage();

      // Breadcrumb should have back link
      cy.get('.breadcrumb a[routerLink="/operation-plans"]').should('exist');
    });
  });

  describe('Form Validation', () => {
    beforeEach(() => {
      visitEditPage();
    });

    it('requires change reason to be filled', () => {
      // Submit button should be disabled when change reason is empty
      cy.get('button[type="submit"]').should('be.disabled');

      // Fill in change reason
      cy.get('textarea[formControlName="changeReason"]').type('Updated schedule for testing purposes');

      // Submit button should be enabled now
      cy.get('button[type="submit"]').should('not.be.disabled');
    });

    it('validates change reason minimum length', () => {
      // Type a short reason (less than 10 chars)
      cy.get('textarea[formControlName="changeReason"]').type('short');
      cy.get('textarea[formControlName="changeReason"]').blur();

      // Submit button should still be disabled
      cy.get('button[type="submit"]').should('be.disabled');

      // Type a longer reason
      cy.get('textarea[formControlName="changeReason"]').clear().type('This is a valid change reason with enough characters');

      // Submit button should be enabled now
      cy.get('button[type="submit"]').should('not.be.disabled');
    });

    it('validates day field range (1-31)', () => {
      cy.get('input[formControlName="day"]').clear().type('0');
      cy.get('input[formControlName="day"]').blur();

      // Should show validation error
      cy.get('input[formControlName="day"]').should('have.class', 'is-invalid');
    });

    it('validates month field range (1-12)', () => {
      cy.get('input[formControlName="month"]').clear().type('13');
      cy.get('input[formControlName="month"]').blur();

      // Should show validation error
      cy.get('input[formControlName="month"]').should('have.class', 'is-invalid');
    });

    it('validates year field range (2024-2030)', () => {
      cy.get('input[formControlName="year"]').clear().type('2023');
      cy.get('input[formControlName="year"]').blur();

      // Should show validation error
      cy.get('input[formControlName="year"]').should('have.class', 'is-invalid');
    });

    it('validates operation start hour range (0-23)', () => {
      cy.get('.operations-list input[formControlName="startHour"]').first().clear().type('25');
      cy.get('.operations-list input[formControlName="startHour"]').first().blur();

      // Should show validation error
      cy.get('.operations-list input[formControlName="startHour"]').first().should('have.class', 'is-invalid');
    });

    it('validates operation end hour range (0-23)', () => {
      cy.get('.operations-list input[formControlName="endHour"]').first().clear().type('-1');
      cy.get('.operations-list input[formControlName="endHour"]').first().blur();

      // Should show validation error
      cy.get('.operations-list input[formControlName="endHour"]').first().should('have.class', 'is-invalid');
    });
  });

  describe('Editing Operations', () => {
    beforeEach(() => {
      visitEditPage();
    });

    it('can modify operation start hour', () => {
      cy.get('.operations-list input[formControlName="startHour"]').first().clear().type('10');
      cy.get('.operations-list input[formControlName="startHour"]').first().should('have.value', '10');
    });

    it('can modify operation end hour', () => {
      cy.get('.operations-list input[formControlName="endHour"]').first().clear().type('14');
      cy.get('.operations-list input[formControlName="endHour"]').first().should('have.value', '14');
    });

    it('can modify assigned resource', () => {
      cy.get('.operations-list input[formControlName="assignedResourceId"]').first().clear().type('crane-2');
      cy.get('.operations-list input[formControlName="assignedResourceId"]').first().should('have.value', 'crane-2');
    });

    it('can modify assigned staff', () => {
      cy.get('.operations-list input[formControlName="assignedStaffId"]').first().clear().type('staff-2');
      cy.get('.operations-list input[formControlName="assignedStaffId"]').first().should('have.value', 'staff-2');
    });
  });

  describe('Adding and Removing Items', () => {
    beforeEach(() => {
      visitEditPage();
    });

    it('can add a new dock', () => {
      const initialCount = 1;
      cy.get('.docks-list input[formControlName="dockId"]').should('have.length', initialCount);

      cy.contains('button', /add dock/i).click();

      cy.get('.docks-list input[formControlName="dockId"]').should('have.length', initialCount + 1);
    });

    it('can add a new resource', () => {
      const initialCount = 1;
      cy.get('.resources-list .resource-item').should('have.length', initialCount);

      cy.contains('button', /add resource/i).click();

      cy.get('.resources-list .resource-item').should('have.length', initialCount + 1);
    });

    it('can remove a resource', () => {
      // First add a resource so we have 2
      cy.contains('button', /add resource/i).click();
      cy.get('.resources-list .resource-item').should('have.length', 2);

      // Remove one
      cy.get('.resources-list .resource-item').last().find('button').contains(/remove/i).click();
      cy.get('.resources-list .resource-item').should('have.length', 1);
    });

    it('can add a new staff member', () => {
      const initialCount = 1;
      cy.get('.staff-list .staff-item').should('have.length', initialCount);

      cy.contains('button', /add staff/i).click();

      cy.get('.staff-list .staff-item').should('have.length', initialCount + 1);
    });

    it('can remove a staff member', () => {
      // First add a staff so we have 2
      cy.contains('button', /add staff/i).click();
      cy.get('.staff-list .staff-item').should('have.length', 2);

      // Remove one
      cy.get('.staff-list .staff-item').last().find('button').contains(/remove/i).click();
      cy.get('.staff-list .staff-item').should('have.length', 1);
    });
  });

  describe('Form Submission', () => {
    beforeEach(() => {
      visitEditPage();
    });

    it('can submit the form with valid changes', () => {
      // Modify some fields
      cy.get('input[formControlName="day"]').clear().type('18');
      cy.get('.operations-list input[formControlName="startHour"]').first().clear().type('10');
      cy.get('.operations-list input[formControlName="endHour"]').first().clear().type('14');

      // Fill change reason
      cy.get('textarea[formControlName="changeReason"]').type('Updated schedule to new time slot for testing');

      // Submit the form
      cy.get('button[type="submit"]').should('not.be.disabled').click();

      // Wait for update request
      cy.wait('@updatePlan').its('request.body').should('include', {
        changeReason: 'Updated schedule to new time slot for testing'
      });
    });

    it('sends correct data structure on submit', () => {
      // Fill change reason
      cy.get('textarea[formControlName="changeReason"]').type('Testing data structure submission');

      // Submit
      cy.get('button[type="submit"]').click();

      // Verify request structure
      cy.wait('@updatePlan').then((interception) => {
        expect(interception.request.body).to.have.property('changeReason');
        expect(interception.request.body).to.have.property('day');
        expect(interception.request.body).to.have.property('docks');
        expect(interception.request.body).to.have.property('resources');
        expect(interception.request.body).to.have.property('staff');
        expect(interception.request.body).to.have.property('operations');
      });
    });

    it('navigates back to list after successful update', () => {
      // Fill change reason
      cy.get('textarea[formControlName="changeReason"]').type('Testing successful update navigation');

      // Submit
      cy.get('button[type="submit"]').click();
      cy.wait('@updatePlan');

      // Should navigate back to list after successful update
      cy.url().should('include', '/operation-plans');
      cy.url().should('not.include', '/edit');
    });
  });

  describe('Cancel Operation', () => {
    it('can cancel and return to list', () => {
      visitEditPage();

      // Click cancel button
      cy.contains('button', /cancel/i).click();

      // Should navigate back to list
      cy.url().should('include', '/operation-plans');
    });
  });

  describe('Error Handling', () => {
    it('displays error when plan fails to load', () => {
      // Override the getPlan intercept to return 404
      cy.intercept('GET', '**/oem-api/operationplans/OP-2025-00001', {
        statusCode: 404,
        body: { error: 'Operation plan not found' }
      }).as('getPlanNotFound');

      // Go to the list page first
      cy.visit('/operation-plans');
      cy.wait('@getMe');

      // Wait for Angular to fully initialize
      cy.get('input[name="startDate"]', { timeout: 10000 })
        .should('be.visible')
        .and('not.be.disabled')
        .and('be.enabled');

      // Type the date directly
      cy.get('input[name="startDate"]').type('2025-12-17', { delay: 50 });
      cy.get('h1').click();
      cy.wait('@getByDateRange');

      // Click the edit button
      cy.contains('tr', testPlanId).find('button.edit-btn').click();

      // Wait for the failed request
      cy.wait('@getPlanNotFound');

      // Should show error message
      cy.get('.alert-danger').should('exist');
    });

    it('handles update failure gracefully', () => {
      cy.intercept('PUT', `**/oem-api/operationplans/update/${testPlanId}`, {
        statusCode: 500,
        body: { error: 'Internal server error' }
      }).as('updatePlanError');

      visitEditPage();

      // Fill change reason and submit
      cy.get('textarea[formControlName="changeReason"]').type('Testing error handling on update failure');
      cy.get('button[type="submit"]').click();

      cy.wait('@updatePlanError');

      // Page should not crash, form should still be usable
      cy.get('button[type="submit"]').should('exist');
    });

    it('handles 401 unauthorized on update', () => {
      cy.intercept('PUT', `**/oem-api/operationplans/update/${testPlanId}`, {
        statusCode: 401,
        body: { error: 'Unauthorized' }
      }).as('updatePlanUnauthorized');

      visitEditPage();

      // Fill change reason and submit
      cy.get('textarea[formControlName="changeReason"]').type('Testing unauthorized handling');
      cy.get('button[type="submit"]').click();

      cy.wait('@updatePlanUnauthorized');

      // Page should handle the error gracefully
      cy.get('button[type="submit"]').should('exist');
    });
  });

  describe('Date Editing', () => {
    beforeEach(() => {
      visitEditPage();
    });

    it('can modify the day', () => {
      cy.get('input[formControlName="day"]').clear().type('25');
      cy.get('input[formControlName="day"]').should('have.value', '25');
    });

    it('can modify the month', () => {
      cy.get('input[formControlName="month"]').clear().type('6');
      cy.get('input[formControlName="month"]').should('have.value', '6');
    });

    it('can modify the year', () => {
      cy.get('input[formControlName="year"]').clear().type('2026');
      cy.get('input[formControlName="year"]').should('have.value', '2026');
    });
  });

  describe('Resources Section', () => {
    beforeEach(() => {
      visitEditPage();
    });

    it('can modify resource ID', () => {
      cy.get('.resources-list input[formControlName="resourceId"]').first().clear().type('crane-updated');
      cy.get('.resources-list input[formControlName="resourceId"]').first().should('have.value', 'crane-updated');
    });

    it('can modify resource dock assignment', () => {
      cy.get('.resources-list input[formControlName="dockId"]').first().clear().type('D-00002');
      cy.get('.resources-list input[formControlName="dockId"]').first().should('have.value', 'D-00002');
    });

    it('can modify resource assigned staff', () => {
      cy.get('.resources-list input[formControlName="assignedStaffId"]').first().clear().type('staff-updated');
      cy.get('.resources-list input[formControlName="assignedStaffId"]').first().should('have.value', 'staff-updated');
    });
  });

  describe('Staff Section', () => {
    beforeEach(() => {
      visitEditPage();
    });

    it('can modify staff ID', () => {
      cy.get('.staff-list input[formControlName="staffId"]').first().clear().type('staff-updated');
      cy.get('.staff-list input[formControlName="staffId"]').first().should('have.value', 'staff-updated');
    });

    it('can modify staff dock assignment', () => {
      cy.get('.staff-list input[formControlName="dockId"]').first().clear().type('D-00002');
      cy.get('.staff-list input[formControlName="dockId"]').first().should('have.value', 'D-00002');
    });

    it('can modify staff assigned resource', () => {
      cy.get('.staff-list input[formControlName="assignedResourceId"]').first().clear().type('crane-updated');
      cy.get('.staff-list input[formControlName="assignedResourceId"]').first().should('have.value', 'crane-updated');
    });
  });
});

