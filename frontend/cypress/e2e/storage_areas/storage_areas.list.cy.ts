/*
  Storage Areas List E2E tests (uses seeded DB like docks)

  Purpose:
  - End-to-end tests for the storage areas listing page (filters and table content).
  - Assumes frontend+backend are running and DB seeded by Bootstrap.Seeder with SA00001/SA00002.

  Behavior:
  - Force UI language to English to make assertions stable regardless of locale.
*/

describe('Storage Areas List E2E (uses seeded DB)', () => {
  const basePath = '/storage-areas';

  beforeEach(() => {
    // force english translations
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '**/i18n/*.json', (req) => req.reply({ statusCode: 200, body: en }));
    });
    // ensure role with permissions (PortAuthorityOfficer)
    cy.intercept('GET', '/api/me', { statusCode: 200, body: { id: 'E2E-ADMIN', role: 'Admin', name: 'Admin User' } });
  });

  it('loads list and shows seeded storage areas with correct table data', () => {
    const areas = [
      { storageId: 'SA00001', storageType: 'Yard', ocuppancy: 0, capacity: 100, location: 'North Yard', rows:10,bays:5,tiers:2,
        distances: { 'Dock 00001':150, 'Dock 00002':300 } },
      { storageId: 'SA00002', storageType: 'Warehouse', ocuppancy: 0, capacity: 60, location: 'South Yard', rows:5,bays:4,tiers:3,
        distances: { 'Dock 00001':200, 'Dock 00003':400 } }
    ];
    cy.intercept('GET', '**/api/StorageArea', { statusCode: 200, body: areas }).as('getAreas');
    cy.visit(basePath); cy.wait('@getAreas');

    cy.get('table', { timeout: 15000 }).should('exist');
    cy.get('table thead th').should('have.length.greaterThan', 6);

    // Seeded by Bootstrap.Seeder
    const expected = [
      {
        storageId: 'SA00001',
        storageType: 'Yard',
        ocuppancy: '0',
        capacity: '100', // 10*5*2
        location: 'North Yard',
        rbt: '10 / 5 / 2',
        docks: [
          { name: 'Dock 00001', meters: 150 },
          { name: 'Dock 00002', meters: 300 },
        ]
      },
      {
        storageId: 'SA00002',
        storageType: 'Warehouse',
        ocuppancy: '0',
        capacity: '60', // 5*4*3
        location: 'South Yard',
        rbt: '5 / 4 / 3',
        docks: [
          { name: 'Dock 00001', meters: 200 },
          { name: 'Dock 00003', meters: 400 },
        ]
      }
    ];

    // Ensure rows rendered
    cy.get('table tbody tr').should('have.length.greaterThan', 0);

    expected.forEach(s => {
      cy.contains('table tbody tr td', s.storageId).should('exist').closest('tr').within(() => {
        // Column order: storageId, type, occupancy, capacity, location, rows/bays/tiers, docks, edit
        cy.get('td').eq(0).should('contain.text', s.storageId);
        cy.get('td').eq(1).should('contain.text', s.storageType);
        cy.get('td').eq(2).invoke('text').then(t => expect(t.trim()).to.equal(s.ocuppancy));
        cy.get('td').eq(3).invoke('text').then(t => expect(t.trim()).to.equal(s.capacity));
        cy.get('td').eq(4).should('contain.text', s.location);
        cy.get('td').eq(5).invoke('text').then(t => expect(t.trim()).to.equal(s.rbt));
        cy.get('td').eq(6).invoke('text').then(t => {
          const txt = t.replace(/\s+/g, ' ').trim();
          s.docks.forEach(d => {
            expect(txt).to.include(`${d.name} : ${d.meters} m`);
          });
        });
      });
    });
  });

  it('filters by Storage ID and shows single row', () => {
    const all = [
       { storageId: 'SA00001', storageType: 'Yard', ocuppancy: 0, capacity: 100, location: 'North Yard', rows:10,bays:5,tiers:2 },
       { storageId: 'SA00002', storageType: 'Warehouse', ocuppancy: 0, capacity: 60, location: 'South Yard', rows:5,bays:4,tiers:3 }
     ];
    cy.intercept('GET', '**/api/StorageArea', { statusCode: 200, body: all }).as('getAreas');
    // handle per-keystroke fetches: return a single object for full id and null for partials
    cy.intercept('GET', '**/api/StorageArea/*', (req) => {
      const id = decodeURIComponent(req.url.split('/').pop() || '');
      const match = all.find(a => a.storageId === id);
      if (match) return req.reply({ statusCode: 200, body: match });
      return req.reply({ statusCode: 200, body: null });
    }).as('getAreaById');
    cy.visit(basePath); cy.wait('@getAreas');

    cy.get('table', { timeout: 15000 }).should('exist');

    cy.get('input[aria-label="Storage ID filter"]').clear().type('SA00001');
    // wait for the final by-id call to complete and UI to update
    cy.wait('@getAreaById');

    cy.get('table tbody tr', { timeout: 15000 }).should($rows => {
      const matches = $rows.toArray().filter(r => r.innerText.includes('SA00001'));
      expect(matches.length).to.equal(1);
    });
    cy.contains('table tbody tr td', 'SA00001').closest('tr').within(() => {
      cy.get('td').first().should('contain.text', 'SA00001');
    });
  });

  it('filters by type using select and validates rows', () => {
    cy.intercept('GET', '**/api/StorageArea', { statusCode: 200, body: [
      { storageId: 'SA00001', storageType: 'Yard', ocuppancy: 0, capacity: 100, location: 'North Yard', rows:10,bays:5,tiers:2 },
      { storageId: 'SA00002', storageType: 'Warehouse', ocuppancy: 0, capacity: 60, location: 'South Yard', rows:5,bays:4,tiers:3 }
     ] }).as('getAreas');
    cy.visit(basePath); cy.wait('@getAreas');

    cy.get('table', { timeout: 15000 }).should('exist');
    cy.get('select').first().should('exist');

    // derive dynamic counts from full table first
    cy.get('table tbody tr').then($rows => {
      const counts: Record<string, number> = {};
      $rows.toArray().forEach(r => {
        const typeCell = (r.querySelectorAll('td')[1] as HTMLElement)?.innerText || '';
        const tp = typeCell.trim();
        if (tp) counts[tp] = (counts[tp] || 0) + 1;
      });

      const assertType = (type: string, expectedCount: number) => {
        cy.get('select').first().select(type);
        cy.wait(300);
        cy.get('table tbody tr', { timeout: 10000 }).should('have.length', expectedCount);
        if (expectedCount > 0) {
          cy.get('table tbody tr').each($row => {
            cy.wrap($row).find('td').eq(1).invoke('text').then(t => expect(t.trim()).to.equal(type));
          });
        }
      };

      Object.keys(counts).forEach(tp => assertType(tp, counts[tp]));

      // reset to All
      cy.get('select').first().select('');
    });
  });

  it('filters by location and shows proper storage area', () => {
    cy.intercept('GET', '**/api/StorageArea', { statusCode: 200, body: [
      { storageId: 'SA00001', storageType: 'Yard', ocuppancy: 0, capacity: 100, location: 'North Yard', rows:10,bays:5,tiers:2 },
      { storageId: 'SA00002', storageType: 'Warehouse', ocuppancy: 0, capacity: 60, location: 'South Yard', rows:5,bays:4,tiers:3 }
     ] }).as('getAreas');
    cy.visit(basePath); cy.wait('@getAreas');

    cy.get('input[aria-label="Location filter"]').clear().type('North Yard');
    cy.get('table tbody tr').should('have.length', 1);
    cy.get('table tbody tr td').eq(0).should('contain.text', 'SA00001');
  });

  it('clears filters and shows full list', () => {
    const all = [
      { storageId: 'SA00001', storageType: 'Yard', ocuppancy: 0, capacity: 100, location: 'North Yard', rows:10,bays:5,tiers:2 },
      { storageId: 'SA00002', storageType: 'Warehouse', ocuppancy: 0, capacity: 60, location: 'South Yard', rows:5,bays:4,tiers:3 }
    ];
    cy.intercept('GET', '**/api/StorageArea', { statusCode: 200, body: all }).as('getAreas');
    // handle per-keystroke ID fetches to prevent 401 redirects on partials
    cy.intercept('GET', '**/api/StorageArea/*', (req) => {
      const id = decodeURIComponent(req.url.split('/').pop() || '');
      const match = all.find(a => a.storageId === id);
      if (match) return req.reply({ statusCode: 200, body: match });
      return req.reply({ statusCode: 200, body: null });
    }).as('getAreaById');
    cy.visit(basePath); cy.wait('@getAreas');

    cy.get('input[aria-label="Storage ID filter"]').clear().type('SA00002');
    cy.wait('@getAreaById');
    cy.get('table tbody tr').should('have.length', 1);
    cy.contains('button', 'Clear').click();
    cy.get('table tbody tr').should('have.length.greaterThan', 1);
  });

  it('add button navigates to register page', () => {
    cy.intercept('GET', '**/api/StorageArea', { statusCode: 200, body: [] }).as('getAreas');
    cy.visit(basePath); cy.wait('@getAreas');

    cy.get('button.add-btn', { timeout: 10000 }).should('be.visible').click();
    cy.location('pathname', { timeout: 10000 }).should('include', '/storage-areas/register');
  });

  it('edit button navigates to update page', () => {
    const areas = [{ storageId: 'SA00002', storageType: 'Warehouse', ocuppancy: 0, capacity: 60, location: 'South Yard', rows:5,bays:4,tiers:3 }];
    cy.intercept('GET', '**/api/StorageArea', { statusCode: 200, body: areas }).as('getAreas');
    cy.intercept('GET', '**/api/StorageArea/SA00002', { statusCode: 200, body: areas[0] }).as('getArea');
    cy.visit(basePath); cy.wait('@getAreas');

    cy.get('table', { timeout: 15000 }).should('exist');
    cy.contains('table tbody tr td', 'SA00002').should('exist').closest('tr').within(() => {
      cy.get('button.action-btn').should('exist').click();
    });
    cy.location('pathname', { timeout: 10000 }).should('include', '/storage-areas/update/SA00002');
  });
});
