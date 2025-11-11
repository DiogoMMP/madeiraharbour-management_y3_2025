/*
  Docks List E2E tests (uses seeded DB)

  Purpose:
  - End-to-end tests for the docks listing page (filters and table content).
  - These tests assume the frontend and backend are running and the database
    was seeded (Bootstrap.Seeder) with known docks (e.g. D00001..D00003).

  Behavior:
  - Force the UI language to English by intercepting translation requests
    and replying with `public/i18n/en.json` so tests are stable regardless of
    the app's default language.

  Pre-requisites for running locally:
  - Start backend API and frontend (npm run dev / npm start) so http://localhost:4200 is serving the app.
  - Ensure the DB is seeded with the expected docks.
*/

describe('Docks List E2E (uses seeded DB)', () => {
  const basePath = '/docks';

  // Force the UI language to English for these E2E tests by intercepting
  // translation HTTP requests and returning the English translation file.
  beforeEach(() => {
    // read the project's public i18n file and use it for any /i18n/*.json request
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '/i18n/*.json', (req) => {
        req.reply({ statusCode: 200, body: en, headers: { 'content-type': 'application/json' } });
      });
    });
  });

  before(() => {
    // Quick sanity: ensure backend+frontend should be running and seeded.
    // The user requested to use the real db seeded by Bootstrap.Seeder.
  });

  it('loads docks list and shows seeded docks with correct table data', () => {
    cy.visit(basePath);

    // the app should replace loading; give it time
    cy.get('table').should('exist');

    // assert headers look reasonable
    cy.get('table thead th').should('have.length.greaterThan', 6);

    // assert there are rows and check specific seeded rows
    cy.get('table tbody tr').should('have.length.greaterThan', 0);

    // check that seeded docks from Bootstrap.Seeder are present
    ['D00001', 'D00002', 'D00003'].forEach(id => cy.contains(id).should('exist'));
    ['Dock 00001', 'Dock 00002', 'Dock 00003'].forEach(n => cy.contains(n).should('exist'));

    // Verify each seeded dock row has the exact seeded values from Bootstrap.Seeder
    const expectedDocks = [
      {
        id: 'D00001',
        name: 'Dock 00001',
        location: 'Pier 1',
        length: '250 m',
        depth: '9 m',
        maxDraft: '8 m',
        vesselTypes: 'Feeder, Panamax, Post-Panamax'
      },
      {
        id: 'D00002',
        name: 'Dock 00002',
        location: 'Pier 2',
        length: '300 m',
        depth: '10 m',
        maxDraft: '9 m',
        vesselTypes: 'Feeder, Panamax'
      },
      {
        id: 'D00003',
        name: 'Dock 00003',
        location: 'Pier 3',
        length: '350 m',
        depth: '11 m',
        maxDraft: '10 m',
        vesselTypes: 'Feeder, Panamax, Post-Panamax'
      }
    ];

    expectedDocks.forEach(d => {
      cy.contains('table tbody tr td', d.id).should('exist').closest('tr').within(() => {
        cy.get('td').eq(0).should('contain.text', d.id);
        cy.get('td').eq(1).should('contain.text', d.name);
        cy.get('td').eq(2).should('contain.text', d.location);
        cy.get('td').eq(3).invoke('text').then(t => expect(t.trim()).to.equal(d.length));
        cy.get('td').eq(4).invoke('text').then(t => expect(t.trim()).to.equal(d.depth));
        cy.get('td').eq(5).invoke('text').then(t => expect(t.trim()).to.equal(d.maxDraft));
        cy.get('td').eq(6).invoke('text').then(t => {
          const actual = t.split(',').map(s => s.trim()).filter(Boolean).sort();
          const expectedArr = d.vesselTypes.split(',').map(s => s.trim()).filter(Boolean).sort();
          expect(actual).to.deep.equal(expectedArr);
        });
      });
    });
  });

  it('filters by id and shows single dock', () => {
    cy.visit(basePath);
    // ensure page and table loaded
    cy.get('table', { timeout: 10000 }).should('exist');

    // type the id into the ID filter and wait for debounce + backend lookup
    cy.get('input[aria-label="Dock ID filter"]').clear().type('D00001').should('have.value', 'D00001');

    // give the component debounce (250ms) and any network lookup some time
    cy.wait(1200);

    // assert that exactly one visible row contains the id 'D00001'
    cy.get('table tbody tr', { timeout: 15000 }).should($rows => {
      const matches = $rows.toArray().filter(r => r.innerText.includes('D00001'));
      expect(matches.length).to.equal(1);
    });

    // assert that the matching row's first cell is 'D00001'
    cy.contains('table tbody tr td', 'D00001').closest('tr').within(() => {
      cy.get('td').first().should('contain.text', 'D00001');
    });
  });

  it('filters by name and shows correct dock', () => {
    cy.visit(basePath);
    // type a full dock name (seeded value) and expect a single matching row
    cy.get('input[placeholder]')
      .filter('[placeholder*="Search by Name"], [placeholder*="Pesquisar por Nome"]')
      .first()
      .clear()
      .type('Dock 00003');

    // allow debounce/lookup and ensure exactly one row with expected name
    cy.get('table tbody tr').should('have.length', 1);
    cy.get('table tbody tr td').eq(1).should('contain.text', 'Dock 00003');
  });

  it('filters by vessel type using the select and validates rows contain that type', () => {
    cy.visit(basePath);

    // wait until table and select are populated
    cy.get('table', { timeout: 10000 }).should('exist');
    cy.get('select').first().should('exist');

    // expected seeded vessel types from the seeder
    const seededTypes = ['Feeder', 'Panamax', 'Post-Panamax'];

    // verify the select contains the seeded vessel types
    cy.get('select').first().find('option').then($opts => {
      const texts = $opts.toArray().map(o => (o as HTMLOptionElement).text.trim()).filter(Boolean);
      seededTypes.forEach(t => expect(texts.includes(t)).to.be.true);
    });

    // Build a map of vesselType => count from the currently visible FULL table
    cy.get('table tbody tr').then($rows => {
      const counts: Record<string, number> = {};
      $rows.toArray().forEach(r => {
        const txt = (r.querySelectorAll('td')[6] as HTMLElement)?.innerText || '';
        txt.split(',').map(s => s.trim()).filter(Boolean).forEach(vt => {
          counts[vt] = (counts[vt] || 0) + 1;
        });
      });

      // helper to select a type and assert expected row count and content
      const assertType = (type: string, expectedCount: number) => {
        cy.get('select').first().select(type);
        // allow time for pipeline
        cy.wait(600);
        cy.get('table tbody tr', { timeout: 10000 }).should('have.length', expectedCount);
        if (expectedCount > 0) {
          cy.get('table tbody tr').each($row => {
            cy.wrap($row).find('td').eq(6).invoke('text').then(t => {
              const parts = t.split(',').map(s => s.trim());
              expect(parts).to.include(type);
            });
          });
        }
      };

      // iterate seeded types and assert using dynamic counts
      seededTypes.forEach(t => {
        const expected = counts[t] || 0;
        assertType(t, expected);
      });

      // finally reset to All
      cy.get('select').first().select('');
    });
  });

  it('filters by location and shows proper dock', () => {
    cy.visit(basePath);
    // location placeholder exists
    cy.get('input[aria-label="Location filter"]').clear().type('Pier 3');
    cy.get('table tbody tr').should('have.length', 1);
    cy.get('table tbody tr td').eq(1).should('contain.text', 'Dock 00003');
  });

  it('clears filters and shows full list', () => {
    cy.visit(basePath);
    cy.get('input[aria-label="Dock ID filter"]').clear().type('D00003');
    cy.get('table tbody tr').should('have.length', 1);
    cy.contains('Clear').click();
    cy.get('table tbody tr').should('have.length.greaterThan', 1);
  });

  it('add button navigates to register page', () => {
    cy.visit(basePath);
    // wait for page to load
    cy.get('button.add-btn', { timeout: 10000 }).should('be.visible');
    cy.get('button.add-btn').click();
    // verify navigation to register
    cy.location('pathname', { timeout: 10000 }).should('include', '/docks/register');
  });

  it('edit button on a dock row navigates to update page', () => {
    cy.visit(basePath);
    // ensure table exists and contains the target dock
    cy.get('table', { timeout: 10000 }).should('exist');
    cy.contains('table tbody tr td', 'D00002').should('exist').closest('tr').within(() => {
      // find the edit button and click it
      cy.get('button.action-btn').should('exist').click();
    });
    // verify navigation to the update route for D00002
    cy.location('pathname', { timeout: 10000 }).should('include', '/docks/update/D00002');
  });

});
