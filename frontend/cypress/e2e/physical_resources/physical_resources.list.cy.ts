/*
  Physical Resources List E2E tests (deterministic, backend-stubbed like VVN list)

  We force EN translations, stub /api/me with authorized user, and mock
  PhysicalResource endpoints (list, types, search) with sample data so tests
  don't rely on seeded DB or backend auth.
*/

describe('Physical Resources - List E2E', () => {
  const basePath = '/physical-resources';

  const sampleResources = [
    { physicalResourceId: 'CR-001', description: 'Ship-to-shore crane', physicalResourceType: 'Crane',  assignedStorageAreaId: 'SA00001', physicalResourceStatus: 'Active' },
    { physicalResourceId: 'TR-001', description: 'Yard truck',          physicalResourceType: 'Truck',  assignedStorageAreaId: 'SA00002', physicalResourceStatus: 'Active' },
    { physicalResourceId: 'GEN-001', description: 'Generic support equipment', physicalResourceType: 'Support', assignedStorageAreaId: 'SA00003', physicalResourceStatus: 'Inactive' },
  ];
  const sampleTypes = ['Crane', 'Truck', 'Support'];

  beforeEach(() => {
    // i18n
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '**/i18n/*.json', (req) => {
        req.reply({ statusCode: 200, body: en, headers: { 'content-type': 'application/json' } });
      });
    });

    // Auth (wildcard to catch absolute/relative)
    cy.intercept('GET', '**/api/me', {
      statusCode: 200,
      body: { id: 'test-user', email: 'test@local', role: 'Admin', name: 'E2E Admin' }
    }).as('getMe');

    // List endpoint
    cy.intercept('GET', '**/api/PhysicalResource', (req) => {
      // Avoid matching search route: it will include '/search'
      if (req.url.includes('/search')) return;
      req.reply({ statusCode: 200, body: sampleResources });
    }).as('listPhysicalResources');

    // Types endpoint
    cy.intercept('GET', '**/api/PhysicalResource/types', {
      statusCode: 200,
      body: sampleTypes
    }).as('physicalResourceTypes');

    // Search endpoint with simple filtering
    cy.intercept('GET', '**/api/PhysicalResource/search*', (req) => {
      const url = new URL(req.url);
      const q = url.searchParams;
      let result = [...sampleResources];

      const code = q.get('code') || q.get('Code') || q.get('CODE') || q.get('id') || q.get('Id') || q.get('ID');
      const desc = q.get('description') || q.get('Description');
      const type = q.get('type') || q.get('Type');
      const status = q.get('status') || q.get('Status');

      if (code) {
        result = result.filter(r => (r.physicalResourceId) === code);
      }
      if (desc) {
        const needle = desc.toLowerCase();
        result = result.filter(r => (r.description || '').toLowerCase().includes(needle));
      }
      if (type) {
        result = result.filter(r => String(r.physicalResourceType || '').toLowerCase() === String(type).toLowerCase());
      }
      if (status) {
        const isActive = (s: string | null | undefined) => !s || s.toLowerCase() !== 'inactive';
        const wantActive = String(status).toLowerCase().includes('active');
        result = result.filter(r => isActive(r.physicalResourceStatus) === wantActive);
      }

      req.reply({ statusCode: 200, body: result });
    }).as('searchPhysicalResources');
  });

  it('loads physical resources list and shows seeded resources with correct table data', () => {
    cy.visit(basePath);
    cy.wait(['@getMe', '@listPhysicalResources', '@physicalResourceTypes']);

    // Ensure the table is loaded
    cy.get('table').should('exist');

    // Assert headers look reasonable
    cy.get('table thead th').should('have.length.greaterThan', 4);

    // Assert there are rows and check specific seeded rows
    cy.get('table tbody tr').should('have.length', sampleResources.length);

    // Check that our sample physical resources are present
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
    cy.get('@idInput').clear().type('CR-001');

    // Click the Search button inside the filters bar
    cy.get('.filters').within(() => {
      cy.contains('button', 'Search').click();
    });

    // Wait for search network call to complete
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

    cy.get('input[placeholder]').filter('[placeholder*="Description"], [placeholder*="Descrição"]').first().as('descInput');
    cy.get('@descInput').clear().type('Yard truck');

    cy.get('.filters').within(() => {
      cy.contains('button', 'Search').click();
    });

    cy.wait('@searchPhysicalResources');

    cy.get('table tbody tr').should('have.length', 1);
    cy.get('table tbody tr td').eq(1).should('contain.text', 'Yard truck');
  });

  it('filters by id and description and shows correct physical resource', () => {
    cy.visit(basePath);
    cy.wait(['@listPhysicalResources', '@physicalResourceTypes']);

    cy.get('table', { timeout: 10000 }).should('exist');

    cy.get('input[placeholder="ID"]').as('idInput2');
    cy.get('@idInput2').clear().type('CR-001');
    cy.get('.filters').within(() => cy.contains('button', 'Search').click());
    cy.wait('@searchPhysicalResources');
    cy.get('table tbody tr').should('have.length', 1);
    cy.contains('table tbody tr td', 'CR-001').should('exist');

    cy.get('input[placeholder]').filter('[placeholder*="Description"], [placeholder*="Descrição"]').first().as('descInput2');
    cy.get('@descInput2').clear().type('Ship-to-shore crane');
    cy.get('.filters').within(() => cy.contains('button', 'Search').click());
    cy.wait('@searchPhysicalResources');
    cy.get('table tbody tr').should('have.length', 1);
    cy.contains('table tbody tr td', 'Ship-to-shore crane').should('exist');
  });

  it('filters by status and shows correct physical resources', () => {
    cy.visit(basePath);
    cy.wait(['@listPhysicalResources', '@physicalResourceTypes']);

    cy.get('.filters').within(() => {
      cy.get('select').eq(1).as('statusSelect');
      cy.get('@statusSelect').select('Active');
      cy.contains('button', 'Search').click();
    });

    cy.wait('@searchPhysicalResources');

    cy.get('table tbody tr').each(($row) => {
      cy.wrap($row).find('td').eq(4).should('contain.text', 'Yes');
    });
  });

  it('filters by type and shows correct physical resources', () => {
    cy.visit(basePath);
    cy.wait(['@listPhysicalResources', '@physicalResourceTypes']);

    cy.get('.filters').within(() => {
      cy.get('select').eq(0).as('typeSelect');
      cy.get('@typeSelect').select('Truck');
      cy.contains('button', 'Search').click();
    });

    cy.wait('@searchPhysicalResources');

    cy.get('table tbody tr').each(($row) => {
      cy.wrap($row).find('td').eq(2).should('contain.text', 'Truck');
    });
  });

  it('clear filters restores full list of physical resources', () => {
    cy.visit(basePath);
    cy.wait(['@listPhysicalResources', '@physicalResourceTypes']);

    cy.get('table tbody tr').then(($rows) => {
      const initialCount = $rows.length;

      cy.get('input[placeholder="ID"]').as('idInput').clear().type('CR-001');
      cy.get('.filters').within(() => cy.contains('button', 'Search').click());
      cy.wait('@searchPhysicalResources');

      cy.get('table tbody tr').then(($filtered) => {
        expect($filtered.length).to.be.lessThan(initialCount);
      });

      cy.get('.filters').within(() => cy.contains('button', 'Clear').click());
      cy.wait('@listPhysicalResources');

      cy.get('table tbody tr').should('have.length', initialCount);
    });
  });
}); // end describe
