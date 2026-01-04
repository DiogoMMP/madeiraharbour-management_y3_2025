/// <reference types="cypress" />

describe('Complementary Task Categories — CRUD (US 4.1.14)', () => {
  const basePathList = '/complementary-tasks/categories';
  const basePathCreate = '/complementary-tasks/categories/create';
  const basePathEdit = '/complementary-tasks/categories/edit';

  const mockCategories = [
    {
      id: 'CTC001',
      name: 'Security Check',
      description: 'Onboard security inspection',
      duration: { duration: 60, unit: 'minutes' }
    },
    {
      id: 'CTC002',
      name: 'Hull Maintenance',
      description: 'Regular hull repair and maintenance',
      duration: { duration: 2, unit: 'hours' }
    },
    {
      id: 'CTC003',
      name: 'Deck Cleaning',
      description: 'Regular deck cleaning',
      duration: null
    }
  ];

  beforeEach(() => {
    // Force English translations for stable labels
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

    // List categories endpoint
    cy.intercept('GET', '**/oem-api/complementary_task_categories*', {
      statusCode: 200,
      body: { data: mockCategories }
    }).as('getCategories');
  });

  describe('List Categories', () => {
    it('loads and displays all categories with durations', () => {
      cy.visit(basePathList);
      cy.wait('@getMe');
      cy.wait('@getCategories');

      // Check if all categories are displayed
      cy.contains('CTC001').should('exist');
      cy.contains('Security Check').should('exist');
      cy.contains('CTC002').should('exist');
      cy.contains('Hull Maintenance').should('exist');
      cy.contains('CTC003').should('exist');
      cy.contains('Deck Cleaning').should('exist');

      // Check if durations are displayed
      cy.contains('60 minutes').should('exist');
      cy.contains('2 hours').should('exist');
    });

    it('filters categories by search term', () => {
      cy.visit(basePathList);
      cy.wait('@getMe');
      cy.wait('@getCategories');

      // Search by name
      cy.get('.search-box input[type="text"]').type('Security');
      cy.contains('Security Check').should('exist');
      cy.contains('Hull Maintenance').should('not.exist');

      // Clear search
      cy.get('.search-box button').contains(/clear/i).click();
      cy.contains('Hull Maintenance').should('exist');
    });

    it('navigates to create page from list', () => {
      cy.visit(basePathList);
      cy.wait('@getMe');
      cy.wait('@getCategories');

      // Find and click create button
      cy.get('.actions-bar button').contains(/create/i).click();
      cy.url().should('include', '/categories/create');
    });

    it('deletes a category after confirmation', () => {
      cy.intercept('DELETE', '**/oem-api/complementary_task_categories/CTC003', {
        statusCode: 200,
        body: { success: true, message: 'Category deleted successfully' }
      }).as('deleteCategory');

      cy.visit(basePathList);
      cy.wait('@getMe');
      cy.wait('@getCategories');

      // Find the row containing CTC003 and click delete to open modal
      cy.contains('.code-cell', 'CTC003').parent('tr').within(() => {
        cy.get('button').contains(/delete/i).click();
      });

      // Modal should appear
      cy.get('div[role="dialog"]').should('be.visible');
      cy.contains('Deck Cleaning').should('be.visible');

      // Intercept reload after delete (must be set before clicking delete)
      cy.intercept('GET', '**/oem-api/complementary_task_categories*', {
        statusCode: 200,
        body: { data: mockCategories.filter(c => c.id !== 'CTC003') }
      }).as('getCategoriesAfterDelete');

      // Click confirm delete button in modal
      cy.get('div[role="dialog"]').within(() => {
        cy.get('button').contains(/delete/i).click();
      });

      cy.wait('@deleteCategory');

      // Category should no longer exist
      cy.contains('CTC003').should('not.exist');
    });

    it('handles delete error gracefully', () => {
      cy.intercept('DELETE', '**/oem-api/complementary_task_categories/CTC001', {
        statusCode: 400,
        body: { error: 'Cannot delete category with associated tasks' }
      }).as('deleteError');

      cy.visit(basePathList);
      cy.wait('@getMe');
      cy.wait('@getCategories');

      // Click delete button to open modal
      cy.contains('.code-cell', 'CTC001').parent('tr').within(() => {
        cy.get('button').contains(/delete/i).click();
      });

      // Modal should appear
      cy.get('div[role="dialog"]').should('be.visible');

      // Click delete button in modal
      cy.get('div[role="dialog"]').within(() => {
        cy.get('button').contains(/delete/i).click();
      });

      cy.wait('@deleteError');

      // Error message should be displayed
      cy.get('.alert-danger').should('exist');
      cy.contains(/cannot delete/i).should('exist');
    });
  });

  describe('Create Category', () => {
    it('validates required fields', () => {
      cy.visit(basePathCreate);
      cy.wait('@getMe');

      // Check if form elements exist
      cy.get('#name').should('exist');
      cy.get('#description').should('exist');

      // Submit button should be disabled when form is empty
      cy.get('button[type="submit"]').should('be.disabled');

      // Fill only name
      cy.get('#name').type('Test Category');
      cy.get('button[type="submit"]').should('be.disabled');

      // Fill description
      cy.get('#description').type('Test description');
      cy.get('button[type="submit"]').should('not.be.disabled');
    });

    it('creates a category with duration', () => {
      const newCategory = {
        id: 'CTC004',
        name: 'Customs Inspection',
        description: 'Safety and Security: Customs verification and inspection',
        duration: { duration: 45, unit: 'minutes' }
      };

      cy.intercept('POST', '**/oem-api/complementary_task_categories', {
        statusCode: 201,
        body: newCategory
      }).as('createCategory');

      cy.visit(basePathCreate);
      cy.wait('@getMe');

      // Fill form
      cy.get('#name').type(newCategory.name);
      cy.get('#description').type(newCategory.description);
      cy.get('#hasDuration').check();
      cy.get('#duration').type('45');
      cy.get('#durationUnit').select('minutes');

      // Submit form
      cy.get('button[type="submit"]').click();

      cy.wait('@createCategory').its('request.body').should('deep.include', {
        name: newCategory.name,
        description: newCategory.description,
        duration: { duration: 45, unit: 'minutes' }
      });

      // Should redirect to list page
      cy.url().should('include', '/categories', { timeout: 3000 });
      cy.url().should('not.include', '/create');
    });

    it('creates a category without duration', () => {
      const newCategory = {
        id: 'CTC006',
        name: 'Waste Removal',
        description: 'Cleaning and Housekeeping: Waste collection and disposal',
        duration: null
      };

      cy.intercept('POST', '**/oem-api/complementary_task_categories', {
        statusCode: 201,
        body: newCategory
      }).as('createCategory');

      cy.visit(basePathCreate);
      cy.wait('@getMe');

      cy.get('#name').type(newCategory.name);
      cy.get('#description').type(newCategory.description);
      // Don't check hasDuration checkbox

      cy.get('button[type="submit"]').click();

      cy.wait('@createCategory').its('request.body').should('deep.include', {
        name: newCategory.name,
        description: newCategory.description
      });
    });

    it('handles duplicate name error', () => {
      cy.intercept('POST', '**/oem-api/complementary_task_categories', {
        statusCode: 409,
        body: { error: 'Category already exists with this name' }
      }).as('duplicateError');

      cy.visit(basePathCreate);
      cy.wait('@getMe');

      cy.get('#name').type('Security Check');
      cy.get('#description').type('Duplicate category');
      cy.get('button[type="submit"]').click();

      cy.wait('@duplicateError');
      cy.get('.alert-danger').should('exist');
      cy.contains(/already exists/i).should('exist');
    });
  });

  describe('Edit Category', () => {
    it('loads and updates category data', () => {
      cy.intercept('GET', '**/oem-api/complementary_task_categories/CTC001', {
        statusCode: 200,
        body: mockCategories[0]
      }).as('getCategory');

      const updatedCategory = {
        id: 'CTC001',
        name: 'Enhanced Security Check',
        description: 'Safety and Security: Comprehensive onboard security inspection with new protocols',
        duration: { duration: 75, unit: 'minutes' }
      };

      cy.intercept('PUT', '**/oem-api/complementary_task_categories/CTC001', {
        statusCode: 200,
        body: updatedCategory
      }).as('updateCategory');

      cy.visit(`${basePathEdit}/CTC001`);
      cy.wait('@getMe');
      cy.wait('@getCategory');

      // Check if form is populated with category data
      cy.get('#name').should('have.value', 'Security Check');
      cy.get('#description').should('have.value', 'Onboard security inspection');
      cy.get('#hasDuration').should('be.checked');
      cy.get('#duration').should('have.value', '60');

      // Update fields
      cy.get('#name').clear().type('Enhanced Security Check');
      cy.get('#description').clear().type('Safety and Security: Comprehensive onboard security inspection with new protocols');
      cy.get('#duration').clear().type('75');

      cy.get('button[type="submit"]').click();

      cy.wait('@updateCategory').its('request.body').should('deep.include', {
        name: 'Enhanced Security Check',
        description: 'Safety and Security: Comprehensive onboard security inspection with new protocols',
        duration: { duration: 75, unit: 'minutes' }
      });

      // Should redirect to list page
      cy.url().should('include', '/categories', { timeout: 3000 });
      cy.url().should('not.include', '/edit');
    });

    it('removes duration from category', () => {
      cy.intercept('GET', '**/oem-api/complementary_task_categories/CTC001', {
        statusCode: 200,
        body: mockCategories[0]
      }).as('getCategory');

      cy.intercept('PUT', '**/oem-api/complementary_task_categories/CTC001', {
        statusCode: 200,
        body: {
          id: 'CTC001',
          name: 'Security Check',
          description: 'Onboard security inspection',
          duration: null
        }
      }).as('updateCategory');

      cy.visit(`${basePathEdit}/CTC001`);
      cy.wait('@getMe');
      cy.wait('@getCategory');

      cy.get('#hasDuration').uncheck();

      cy.get('button[type="submit"]').click();

      cy.wait('@updateCategory').its('request.body.duration').should('be.null');
    });

    it('handles duplicate name error on update', () => {
      cy.intercept('GET', '**/oem-api/complementary_task_categories/CTC002', {
        statusCode: 200,
        body: mockCategories[1]
      }).as('getCategory');

      cy.intercept('PUT', '**/oem-api/complementary_task_categories/CTC002', {
        statusCode: 409,
        body: { error: 'Category name already exists' }
      }).as('updateError');

      cy.visit(`${basePathEdit}/CTC002`);
      cy.wait('@getMe');
      cy.wait('@getCategory');

      cy.get('#name').clear().type('Security Check');
      cy.get('button[type="submit"]').click();

      cy.wait('@updateError');
      cy.get('.alert-danger').should('exist');
      cy.contains(/already exists/i).should('exist');
    });
  });
});

