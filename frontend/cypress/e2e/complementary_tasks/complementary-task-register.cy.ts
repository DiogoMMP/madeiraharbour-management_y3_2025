/// <reference types="cypress" />

describe('Complementary Tasks — Register (Create)', () => {
  const basePath = '/complementary-tasks/records/create';

  const categories = [
    { id: 'CAT-1', name: 'Documentation' },
    { id: 'CAT-2', name: 'Reporting' }
  ];

  const vves = [
    { vveId: 'VVE-1', vesselIMO: 'IMO123', status: 'InProgress' },
    { vveId: 'VVE-2', vesselIMO: 'IMO456', status: 'Completed' }
  ];

  const taskId = `TR-${Date.now()}`;

  beforeEach(() => {
    // Force English translations so labels are stable
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '**/i18n/*.json', (req) => {
        req.reply({ statusCode: 200, body: en, headers: { 'content-type': 'application/json' } });
      });
    });

    // Auth - stub /api/me with Admin role for full permissions
    cy.intercept('GET', '**/api/me', {
      statusCode: 200,
      body: { id: 'E2E-ADMIN', name: 'Admin User', role: 'Admin', roles: ['Admin'] }
    }).as('getMe');

    // Categories dropdown data - use /oem-api/ pattern
    cy.intercept('GET', '**/oem-api/complementary_task_categories*', {
      statusCode: 200,
      body: { data: categories }
    }).as('getCategories');

    // VVE list used by VesselVisitExecutionService - use /oem-api/ pattern
    cy.intercept('GET', '**/oem-api/vessel-visit-executions*', {
      statusCode: 200,
      body: { data: vves }
    }).as('getVVEs');
  });

  it('loads the create form with category + VVE dropdowns', () => {
    cy.visit(basePath);

    // Wait for auth
    cy.wait('@getMe');

    // Wait for the form to appear first (this triggers the data loading)
    cy.get('form.grid-form', { timeout: 10000 }).should('be.visible');

    // The data requests happen during ngOnInit after form renders
    // Use flexible waits since the requests may have already completed
    cy.wait('@getCategories', { timeout: 15000 });
    cy.wait('@getVVEs', { timeout: 15000 });

    // Category select should contain our category names
    cy.get('select[formControlName="taskCategoryId"]', { timeout: 10000 }).should('be.visible');
    cy.get('select[formControlName="taskCategoryId"]').should('contain', 'Documentation');
    cy.get('select[formControlName="taskCategoryId"]').should('contain', 'Reporting');

    // VVE select should contain our VVE IDs
    cy.get('select[formControlName="vveId"]', { timeout: 10000 }).should('be.visible');
    cy.get('select[formControlName="vveId"]').should('contain', 'VVE-1');
  });

  it('validates required fields (submit stays disabled when invalid)', () => {
    cy.visit(basePath);
    cy.wait('@getMe');

    // Wait for form and data to load
    cy.get('form.grid-form', { timeout: 10000 }).should('be.visible');
    cy.wait('@getCategories', { timeout: 15000 });
    cy.wait('@getVVEs', { timeout: 15000 });

    cy.get('button.primary-btn.resource-save-btn').should('be.disabled');

    // select category by visible text
    cy.get('select[formControlName="taskCategoryId"]').select('Documentation');
    cy.get('button.primary-btn.resource-save-btn').should('be.disabled');
  });

  it('creates a task and then updates status to Completed (stubbed)', () => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    const date = `${yyyy}-${mm}-${dd}`;

    cy.intercept('POST', '**/oem-api/complementary-tasks', {
      statusCode: 201,
      body: { data: { taskRecordId: taskId } }
    }).as('createTask');

    cy.intercept('PATCH', `**/oem-api/complementary-tasks/${taskId}/status`, {
      statusCode: 200,
      body: { ok: true }
    }).as('patchStatus');

    // After saving, component navigates to list and list hits GET /complementary-tasks
    cy.intercept('GET', '**/oem-api/complementary-tasks*', {
      statusCode: 200,
      body: {
        data: [
          {
            taskRecordId: taskId,
            taskCategoryId: 'CAT-1',
            vveId: 'VVE-1',
            assignedStaff: ['S1'],
            startTime: `${date}T10:00:00Z`,
            endTime: `${date}T11:00:00Z`,
            executionMode: 'Parallel',
            status: 'Completed',
            notes: ''
          }
        ]
      }
    }).as('getTasks');

    cy.visit(basePath);
    cy.wait('@getMe');

    // Wait for form and data to load
    cy.get('form.grid-form', { timeout: 10000 }).should('be.visible');
    cy.wait('@getCategories', { timeout: 15000 });
    cy.wait('@getVVEs', { timeout: 15000 });

    cy.get('select[formControlName="taskCategoryId"]').select('Documentation');
    cy.get('select[formControlName="vveId"]').select('VVE-1 - IMO123 (InProgress)');

    cy.get('input[formControlName="assignedStaff"]').type('S1');

    cy.get('input[formControlName="startDate"]').clear().type(date);
    cy.get('input[formControlName="startTime"]').clear().type('10:00');
    cy.get('input[formControlName="endDate"]').clear().type(date);
    cy.get('input[formControlName="endTime"]').clear().type('11:00');

    cy.get('select[formControlName="executionMode"]').select('Parallel');

    cy.get('button.primary-btn.resource-save-btn').should('not.be.disabled').click();

    cy.wait('@createTask').its('response.statusCode').should('be.oneOf', [200, 201]);
    cy.wait('@patchStatus').its('response.statusCode').should('eq', 200);

    // Now we should be on list route and see the record id
    cy.wait('@getTasks');
    cy.contains(taskId, { timeout: 10000 }).should('exist');
  });
});
