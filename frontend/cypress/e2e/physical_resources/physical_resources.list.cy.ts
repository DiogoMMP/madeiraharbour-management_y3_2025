/*
  Physical Resources List E2E tests (uses seeded DB)

  Purpose:
  - End-to-end tests for the physical resources listing page (filters and table content).
  - These tests assume the frontend and backend are running and the database
    was seeded (Bootstrap.Seeder) with known physical resources.

  Behavior:
  - Force the UI language to English by intercepting translation requests
    and replying with `public/i18n/en.json` so tests are stable regardless of
    the app's default language.

  Pre-requisites for running locally:
  - Start backend API and frontend (npm run dev / npm start) so http://localhost:4200 is serving the app.
  - Ensure the DB is seeded with the expected physical resources.
*/

describe('Physical Resources List E2E (uses seeded DB)', () => {
  const basePath = '/physical-resources';

  // Force the UI language to English for these E2E tests by intercepting
  // translation HTTP requests and returning the English translation file.
  beforeEach(() => {
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '/i18n/*.json', (req) => {
        req.reply({ statusCode: 200, body: en, headers: { 'content-type': 'application/json' } });
      });
    });

    // Alias important backend requests so tests can wait for them.
    cy.intercept('GET', '/api/PhysicalResource').as('listPhysicalResources');
    cy.intercept('GET', '/api/PhysicalResource/types').as('physicalResourceTypes');
    cy.intercept('GET', '/api/PhysicalResource/search*').as('searchPhysicalResources');
  });

  it('loads physical resources list and shows seeded resources with correct table data', () => {
    cy.visit(basePath);
    cy.wait(['@listPhysicalResources', '@physicalResourceTypes']);

    // Ensure the table is loaded
    cy.get('table').should('exist');

    // Assert headers look reasonable
    cy.get('table thead th').should('have.length.greaterThan', 4);

    // Assert there are rows and check specific seeded rows
    cy.get('table tbody tr').should('have.length.greaterThan', 0);

    // Check that seeded physical resources are present
    ['CR-001', 'TR-001', 'GEN-001'].forEach(id => cy.contains(id).should('exist'));
    ['Ship-to-shore crane', 'Yard truck', 'Generic support equipment'].forEach(name => cy.contains(name).should('exist'));
  });

  it('filters by id and shows single physical resource', () => {
    cy.visit(basePath);
    cy.wait(['@listPhysicalResources', '@physicalResourceTypes']);

    // Ensure page and table loaded
    cy.get('table', { timeout: 10000 }).should('exist');

    // Type the id into the ID filter and wait for debounce + backend lookup
    cy.get('input[placeholder="ID"]').as('idInput');
    cy.get('@idInput').clear();
    cy.get('@idInput').type('CR-001');

    // Give the component debounce (250ms) and any network lookup some time
    cy.wait(1200);

    // Click the Search button inside the filters bar
    cy.get('.filters').within(() => {
      cy.contains('button', 'Search').click();
    });

    // Wait for search network call to complete (if triggered)
    cy.wait('@searchPhysicalResources');

    // Assert that exactly one visible row contains the id 'CR-001'
    cy.get('table tbody tr', { timeout: 15000 }).should($rows => {
      const matches = $rows.toArray().filter(r => r.innerText.includes('CR-001'));
      expect(matches.length).to.equal(1);
    });

    // Assert that the matching row's first cell is 'CR-001'
    cy.contains('table tbody tr td', 'CR-001').closest('tr').within(() => {
      cy.get('td').first().should('contain.text', 'CR-001');
    });
  });

  it('filters by description and shows correct physical resource', () => {
    cy.visit(basePath);
    cy.wait(['@listPhysicalResources', '@physicalResourceTypes']);

    // Find the description input, break the chain to avoid DOM re-render race
    cy.get('input[placeholder]').filter('[placeholder*="Description"], [placeholder*="Descrição"]').first().as('descInput');
    cy.get('@descInput').clear();
    cy.get('@descInput').type('Yard truck');

    // Click the Search button after typing in the filter
    cy.get('.filters').within(() => {
      cy.contains('button', 'Search').click();
    });

    // Wait for network and UI update
    cy.wait('@searchPhysicalResources');

    // Allow debounce/lookup and ensure exactly one row with expected description
    cy.get('table tbody tr').should('have.length', 1);
    cy.get('table tbody tr td').eq(1).should('contain.text', 'Yard truck');
  });

  it('filters by id and description and shows correct physical resource', () => {
    cy.visit(basePath);
    cy.wait(['@listPhysicalResources', '@physicalResourceTypes']);

    // Ensure page and table loaded
    cy.get('table', { timeout: 10000 }).should('exist');

    // Type the id into the ID filter and wait for debounce + backend lookup
    cy.get('input[placeholder="ID"]').as('idInput2');
    cy.get('@idInput2').clear();
    cy.get('@idInput2').type('CR-001');
    cy.wait(1200);
    cy.get('.filters').within(() => cy.contains('button', 'Search').click());
    cy.wait('@searchPhysicalResources');
    cy.get('table tbody tr').should('have.length', 1);
    cy.contains('table tbody tr td', 'CR-001').should('exist');

    // Type the description into the Description filter and wait for debounce + backend lookup
    cy.get('input[placeholder]').filter('[placeholder*="Description"], [placeholder*="Descrição"]').first().as('descInput2');
    cy.get('@descInput2').clear();
    cy.get('@descInput2').type('Ship-to-shore crane');
    cy.get('.filters').within(() => cy.contains('button', 'Search').click());
    cy.wait('@searchPhysicalResources');
    cy.get('table tbody tr').should('have.length', 1);
    cy.contains('table tbody tr td', 'Ship-to-shore crane').should('exist');
  });

  it('filters by status and shows correct physical resources', () => {
    cy.visit(basePath);
    cy.wait(['@listPhysicalResources', '@physicalResourceTypes']);

    // Select a status from the dropdown filter (the status select is the 2nd select inside .filters)
    cy.get('.filters').within(() => {
      cy.get('select').eq(1).as('statusSelect');
      cy.get('@statusSelect').select('Active');
      // Click the search button after selecting the status
      cy.contains('button', 'Search').click();
    });

    // Wait for network and UI update
    cy.wait('@searchPhysicalResources');

    // Assert that the table shows only rows with the selected status
    // The UI renders active items as the translated 'Yes' (COMMON.YES), not the literal 'Active'
    cy.get('table tbody tr').each(($row) => {
      cy.wrap($row).find('td').eq(4).should('contain.text', 'Yes');
    });
  });

  it('filters by type and shows correct physical resources', () => {
    cy.visit(basePath);
    cy.wait(['@listPhysicalResources', '@physicalResourceTypes']);

    // Select a type from the dropdown filter (the type select is the 1st select inside .filters)
    cy.get('.filters').within(() => {
      cy.get('select').eq(0).as('typeSelect');
      cy.get('@typeSelect').select('Truck');
      // Click the search button after selecting the type
      cy.contains('button', 'Search').click();
    });

    // Wait for network and UI update
    cy.wait('@searchPhysicalResources');

    // Assert that the table shows only rows with the selected type
    cy.get('table tbody tr').each(($row) => {
      cy.wrap($row).find('td').eq(2).should('contain.text', 'Truck');
    });
  });

  it('clear filters restores full list of physical resources', () => {
    cy.visit(basePath);
    cy.wait(['@listPhysicalResources', '@physicalResourceTypes']);

    // capture the initial full list length
    cy.get('table tbody tr').then(($rows) => {
      const initialCount = $rows.length;

      // Apply a restrictive filter (ID) that should reduce the result set
      cy.get('input[placeholder="ID"]').as('idInput').clear().type('CR-001');
      // allow debounce/processing
      cy.wait(1200);
      cy.get('.filters').within(() => cy.contains('button', 'Search').click());
      cy.wait('@searchPhysicalResources');

      // Ensure the filtered result is smaller than the initial full list
      cy.get('table tbody tr').then(($filtered) => {
        expect($filtered.length).to.be.lessThan(initialCount);
      });

      // Click Clear and wait for the list to reload
      cy.get('.filters').within(() => cy.contains('button', 'Clear').click());
      cy.wait('@listPhysicalResources');

      // Now the table should show the original number of rows again
      cy.get('table tbody tr').should('have.length', initialCount);
    });
  });
});// end describe
