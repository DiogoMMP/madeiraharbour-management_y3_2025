/*
  Operation Plans - Edit E2E Tests

  Tests the US 4.1.4: Manual editing of Operation Plans

  Acceptance Criteria:
  - User can load an existing operation plan by ID from the list page
  - User can modify editable fields: day, docks, resources, staff, operations
  - User must provide a change reason
  - Read-only fields (ID, author, algorithm, created date) are preserved
  - Changes are saved via PUT /api/operationplans/update/:id

  Approach:
  - Force English translations via wildcard i18n intercept
  - Stub /api/me with authorized role (LogisticsOperator)
  - Use date 2026-01-07 (has operations in DB)
  - Navigate from list page by clicking edit button
  - Test form validation and submission
*/

describe('Operation Plans - Edit E2E', () => {
  const listPath = '/operation-plans';
  const testDate = '2026-01-07';
  const testPlanId = 'OP-2026-00001';

  // Sample operation plan data for testing (using 2026-01-07 date)
  const sampleOperationPlans = [
    {
      id: testPlanId,
      imo: '1234567',
      day: { year: 2026, month: 1, day: 7 },
      author: 'Original Author',
      algorithm: 'Heuristic',
      docks: [
        { dockId: 'D-00001' }
      ],
      resources: [
        { resourceId: 'CR-001', dockId: 'D-00001', assignedStaffId: 'S-001' }
      ],
      staff: [
        { staffId: 'S-001', dockId: 'D-00001', assignedResourceId: 'CR-001' }
      ],
      operations: [
        {
          imo: '1234567',
          operationType: 'Loading',
          dockId: 'D-00001',
          timeWindow: { startHour: 8, endHour: 12 },
          assignedResourceId: 'CR-001',
          assignedStaffId: 'S-001'
        }
      ],
      createdAt: { year: 2026, month: 1, day: 7 }
    }
  ];

  beforeEach(() => {
    // i18n - Force English
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '**/i18n/*.json', (req) =>
        req.reply({ statusCode: 200, body: en, headers: { 'content-type': 'application/json' } })
      );
    });

    // Auth - Stub authorized user
    cy.intercept({ method: 'GET', url: '**/api/me' }, (req) => {
      req.reply({
        statusCode: 200,
        body: { id: 'E2E-OPERATOR', name: 'Test Operator', role: 'LogisticsOperator', roles: ['LogisticsOperator'] }
      });
    }).as('getMe');

    // Stub the list API call for our test date
    cy.intercept('GET', `**/oem-api/operationplans/date-range?startDate=${testDate}`, {
      statusCode: 200,
      body: sampleOperationPlans
    }).as('getOperationPlans');
  });

  it('should load edit page and display operation plan data', () => {
    // Stub GET individual operation plan endpoint
    cy.intercept('GET', `**/api/operationplans/${testPlanId}`, {
      statusCode: 200,
      body: sampleOperationPlans[0]
    }).as('getOperationPlan');

    // Navigate directly to edit page (simulating user clicked edit button)
    cy.visit(`/operation-plans/edit/${testPlanId}`);

    // Verify edit page loads with plan data
    cy.contains('h1', 'Operation Plan', { timeout: 10000 }).should('exist');
    cy.contains(testPlanId).should('exist');
    cy.contains('1234567').should('exist');
    cy.contains('Heuristic').should('exist');

    // Verify form fields are populated with correct date
    cy.get('input[formControlName="day"]').should('have.value', '7');
    cy.get('input[formControlName="month"]').should('have.value', '1');
    cy.get('input[formControlName="year"]').should('have.value', '2026');
  });

  it('should update operation plan date and save changes', () => {
    // Stub GET operation plan endpoint
    cy.intercept('GET', `**/api/operationplans/${testPlanId}`, {
      statusCode: 200,
      body: sampleOperationPlans[0]
    }).as('getOperationPlan');

    // Stub PUT update endpoint
    cy.intercept('PUT', `**/api/operationplans/update/${testPlanId}`, (req) => {
      // Verify the payload contains updated fields
      expect(req.body).to.have.property('day');
      expect(req.body.day.day).to.equal(8);
      expect(req.body).to.have.property('changeReason');

      req.reply({
        statusCode: 200,
        body: { ...sampleOperationPlans[0], day: { year: 2026, month: 1, day: 8 } }
      });
    }).as('updateOperationPlan');

    // Navigate directly to edit page
    cy.visit(`/operation-plans/edit/${testPlanId}`);
    cy.wait('@getOperationPlan');

    // Change the day from 7 to 8
    cy.get('input[formControlName="day"]').clear().type('8');

    // Fill in change reason (required field)
    cy.get('textarea#changeReason').clear().type('Updated date for testing purposes');

    // Submit form
    cy.get('button[type="submit"]').click();

    // Verify update request was made
    cy.wait('@updateOperationPlan');

    // Verify success message appears
    cy.contains(/success/i, { timeout: 3000 }).should('exist');
  });

  it('should update operation time window and save changes', () => {
    // Stub GET operation plan endpoint
    cy.intercept('GET', `**/api/operationplans/${testPlanId}`, {
      statusCode: 200,
      body: sampleOperationPlans[0]
    }).as('getOperationPlan');

    // Stub PUT update endpoint
    cy.intercept('PUT', `**/api/operationplans/update/${testPlanId}`, (req) => {
      // Verify the payload contains updated operations
      expect(req.body).to.have.property('operations');
      expect(req.body.operations[0].timeWindow.startHour).to.equal(10);
      expect(req.body.operations[0].timeWindow.endHour).to.equal(14);

      req.reply({
        statusCode: 200,
        body: {
          ...sampleOperationPlans[0],
          operations: [{
            ...sampleOperationPlans[0].operations[0],
            timeWindow: { startHour: 10, endHour: 14 }
          }]
        }
      });
    }).as('updateOperationPlan');

    // Navigate directly to edit page
    cy.visit(`/operation-plans/edit/${testPlanId}`);
    cy.wait('@getOperationPlan');

    // Change operation time window
    cy.get('input[formControlName="startHour"]').clear().type('10');
    cy.get('input[formControlName="endHour"]').clear().type('14');

    // Fill in change reason
    cy.get('textarea#changeReason').clear().type('Adjusted operation time window for better efficiency');

    // Submit form
    cy.get('button[type="submit"]').click();

    // Verify update request was made
    cy.wait('@updateOperationPlan');
  });

  it('should require change reason before saving', () => {
    // Stub GET operation plan endpoint
    cy.intercept('GET', `**/api/operationplans/${testPlanId}`, {
      statusCode: 200,
      body: sampleOperationPlans[0]
    }).as('getOperationPlan');

    // Navigate directly to edit page
    cy.visit(`/operation-plans/edit/${testPlanId}`);
    cy.wait('@getOperationPlan');

    // Make a change without providing reason
    cy.get('input[formControlName="day"]').clear().type('9');

    // Try to submit without change reason
    cy.get('button[type="submit"]').should('be.disabled');

    // Fill change reason with insufficient length
    cy.get('textarea#changeReason').type('Short');
    cy.get('button[type="submit"]').should('be.disabled');

    // Fill proper change reason
    cy.get('textarea#changeReason').clear().type('Valid change reason with sufficient length');
    cy.get('button[type="submit"]').should('not.be.disabled');
  });
});

