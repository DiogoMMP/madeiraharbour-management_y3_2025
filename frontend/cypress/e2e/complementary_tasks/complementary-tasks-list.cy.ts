/// <reference types="cypress" />

describe('Complementary Tasks — List', () => {
  const basePath = '/complementary-tasks/records';

  const categories = [
    { id: 'CAT-1', name: 'Documentation' },
    { id: 'CAT-2', name: 'Reporting' }
  ];

  const tasks = [
    {
      taskRecordId: 'TR-1',
      taskCategoryId: 'CAT-1',
      vveId: 'VVE-1',
      assignedStaff: ['S1'],
      startTime: '2026-01-03T10:00:00Z',
      endTime: '2026-01-03T11:00:00Z',
      executionMode: 'Blocking',
      status: 'InProgress',
      blocksCargoOperations: true,
      notes: ''
    },
    {
      taskRecordId: 'TR-2',
      taskCategoryId: 'CAT-2',
      vveId: 'VVE-2',
      assignedStaff: ['S2'],
      startTime: '2026-01-03T12:00:00Z',
      endTime: '2026-01-03T13:00:00Z',
      executionMode: 'Parallel',
      status: 'Cancelled',
      blocksCargoOperations: false,
      notes: ''
    }
  ];

  beforeEach(() => {
    cy.intercept('GET', '**/api/me', {
      statusCode: 200,
      body: { id: 'E2E-ADMIN', name: 'Admin User', role: 'Admin', roles: ['Admin'] }
    }).as('getMe');

    cy.intercept('GET', '**/i18n/**', { statusCode: 200, body: {} }).as('i18n');

    cy.intercept('GET', '**/oem-api/complementary-tasks*', {
      statusCode: 200,
      body: { data: tasks }
    }).as('getTasks');

    cy.intercept('GET', '**/oem-api/complementary_task_categories*', {
      statusCode: 200,
      body: { data: categories }
    }).as('getCategories');

    // Cancel endpoint
    cy.intercept('POST', '**/oem-api/complementary-tasks/TR-1/cancel', {
      statusCode: 200,
      body: { ok: true }
    }).as('cancelTask');

    // Delete endpoint
    cy.intercept('DELETE', '**/oem-api/complementary-tasks/TR-2', {
      statusCode: 204,
      body: {}
    }).as('deleteTask');
  });

  it('loads tasks and shows blocking warning', () => {
    cy.visit(basePath);
    cy.wait(['@getMe', '@i18n', '@getTasks', '@getCategories']);

    cy.contains('TR-1').should('exist');
    cy.contains('TR-2').should('exist');

    // warning for blocking tasks
    cy.get('.alert.alert-warning').should('exist');
  });

  it('filters by status InProgress', () => {
    cy.visit(basePath);
    cy.wait(['@getMe', '@i18n', '@getTasks', '@getCategories']);

    cy.get('select').first().select('InProgress');
    cy.contains('TR-1').should('exist');
    cy.contains('TR-2').should('not.exist');
  });

  it('cancels a task after confirm (stubbed)', () => {
    cy.visit(basePath);
    cy.wait(['@getMe', '@i18n', '@getTasks', '@getCategories']);

    // after cancel VM reloads list
    cy.intercept('GET', '**/oem-api/complementary-tasks*', {
      statusCode: 200,
      body: { data: tasks.map(t => t.taskRecordId === 'TR-1' ? { ...t, status: 'Cancelled', blocksCargoOperations: false } : t) }
    }).as('getTasksAfterCancel');

    // Click cancel button on TR-1 row to open modal
    cy.contains('tr', 'TR-1').within(() => {
      cy.contains('button', /cancel/i).click({ force: true });
    });

    // Confirm cancel in popup modal - find and click the confirm button
    cy.get('.popup-dialog', { timeout: 10000 }).should('be.visible').within(() => {
      // The confirm button has the "danger" class and specific translation key text
      cy.get('button.danger').click({ force: true });
    });

    cy.wait('@cancelTask').its('response.statusCode').should('eq', 200);
    cy.wait('@getTasksAfterCancel');
  });

  it('deletes a cancelled task via modal (stubbed)', () => {
    cy.visit(basePath);
    cy.wait(['@getMe', '@i18n', '@getTasks', '@getCategories']);

    // list reload after delete (register before triggering delete)
    cy.intercept('GET', '**/oem-api/complementary-tasks*', {
      statusCode: 200,
      body: { data: [tasks[0]] }
    }).as('getTasksAfterDelete');

    // Open delete modal for TR-2 (cancelled)
    cy.contains('tr', 'TR-2').within(() => {
      cy.contains('button', /delete/i).click({ force: true });
    });

    // Confirm delete in popup
    cy.get('.popup-dialog', { timeout: 10000 }).should('be.visible').within(() => {
      cy.contains('button', /delete/i).click();
    });

    cy.wait('@deleteTask').its('response.statusCode').should('be.oneOf', [200, 204]);

    // The VM triggers loadTasks() after success; wait for it
    cy.wait('@getTasksAfterDelete');
    cy.contains('TR-2').should('not.exist');
  });
});
