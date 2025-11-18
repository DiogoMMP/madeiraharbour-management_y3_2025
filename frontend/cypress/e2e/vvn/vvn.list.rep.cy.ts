describe('VVN - List by Representative E2E', () => {
  const repId = 'rep-1';
  // list route no longer takes representative id in the path
  const basePath = `/vessel-visit-notifications/list`;

  // Sample deterministic dataset returned by backend for this representative
  const sampleVVNs = [
    {
      vesselVisitNotificationId: 'VVN-1',
      vesselIMO: 'IMO1111111',
      vvnStatus: 'NEW',
      dateArrival: { date: '2025-11-10' },
      dateDeparture: { date: '2025-11-12' },
      assignedDock: 'D1'
    },
    {
      vesselVisitNotificationId: 'VVN-2',
      vesselIMO: 'IMO2222222',
      vvnStatus: 'IN_PROGRESS',
      dateArrival: { date: '2025-11-15' },
      dateDeparture: { date: '2025-11-16' },
      assignedDock: 'D2'
    },
    {
      vesselVisitNotificationId: 'VVN-3',
      vesselIMO: 'IMO1111111',
      vvnStatus: 'APPROVED',
      dateArrival: { date: '2025-10-30' },
      dateDeparture: { date: '2025-11-01' },
      assignedDock: null
    }
  ];

  beforeEach(() => {
    // Force English translations
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '/i18n/*.json', (req) => {
        req.reply({ statusCode: 200, body: en, headers: { 'content-type': 'application/json' } });
      });
    });

    // stub /api/me so route guards allow access with SAR role and matching id
    cy.intercept('GET', '/api/me', { statusCode: 200, body: { id: repId, email: 'rep@local', role: 'ShippingAgentRepresentative', name: 'E2E Rep' } }).as('getMe');

    // Stub the representative notifications endpoint with our sample data
    cy.intercept('GET', `/api/VesselVisitNotification/representative/${encodeURIComponent(repId)}`, (req) => {
      req.reply({ statusCode: 200, body: sampleVVNs });
    }).as('getByRepresentative');
  });

  it('loads notifications for the representative and shows table rows', () => {
    cy.visit(basePath);
    cy.wait(['@getMe', '@getByRepresentative']);

    // table must be present and contain the sample ids
    cy.get('table').should('exist');
    cy.get('table tbody tr').should('have.length', sampleVVNs.length);
    // verify specific IDs and vessel IMOs are visible
    cy.contains('VVN-1').should('exist');
    cy.contains('IMO1111111').should('exist');
    cy.contains('VVN-2').should('exist');
    cy.contains('IMO2222222').should('exist');
  });

  it('filters by vessel IMO using the vessel select', () => {
    cy.visit(basePath);
    cy.wait('@getByRepresentative');

    // The first select in the filters is vessel select; choose IMO1111111
    cy.get('.filters').within(() => {
      cy.get('select').eq(0).select('IMO1111111');
    });

    // The component filters client-side; result should only contain rows with IMO1111111
    cy.get('table tbody tr').should('have.length', 2);
    cy.get('table tbody tr').each(($row) => {
      cy.wrap($row).find('td').eq(1).should('contain.text', 'IMO1111111');
    });
  });

  it('filters by status using the status select', () => {
    cy.visit(basePath);
    cy.wait('@getByRepresentative');

    // Select the status IN_PROGRESS (second select)
    cy.get('.filters').within(() => {
      cy.get('select').eq(1).select('IN_PROGRESS');
    });

    cy.get('table tbody tr').should('have.length', 1);
    cy.contains('VVN-2').should('exist');
  });

  it('filters by date range (start and end) and shows matching rows', () => {
    cy.visit(basePath);
    cy.wait('@getByRepresentative');

    // Set startDate to 2025-11-01 and endDate to 2025-11-13 which should match VVN-1
    cy.get('input[type="date"]').eq(0).clear().type('2025-11-01'); // start date
    cy.get('input[type="date"]').eq(1).clear().type('2025-11-13'); // end date

    // Debounce is 200ms in component; wait a bit then assert
    cy.wait(300);
    cy.get('table tbody tr').should('have.length', 1);
    cy.contains('VVN-1').should('exist');
  });

  it('clear filters restores the full list', () => {
    cy.visit(basePath);
    cy.wait('@getByRepresentative');

    // Apply a vessel filter first
    cy.get('.filters').within(() => {
      cy.get('select').eq(0).select('IMO1111111');
      // Click Clear after we validate the filtered result outside the filters block
    });

    // Ensure the filtered result is applied (component filters client-side)
    cy.get('table tbody tr').should('have.length', 2);

    // Now click Clear and assert the full list is restored
    cy.get('.filters').within(() => cy.contains('button', 'Clear').click());

    // debounce/filter stream has a small delay; wait and assert the list length restores
    cy.get('table tbody tr').should('have.length', sampleVVNs.length);
  });

  it('opens view modal when clicking View button and shows details', () => {
    cy.visit(basePath);
    cy.wait('@getByRepresentative');

    // Click the first row's View button (action-btn-view)
    cy.get('table tbody tr').first().within(() => {
      cy.get('button.action-btn-view').click();
    });

    // Modal/dialog should appear and show VVN id and vessel IMO
    cy.get('[role="dialog"]').should('be.visible').within(() => {
      cy.contains('VVN-1').should('exist');
      cy.contains('IMO1111111').should('exist');
      // Close button exists (text 'Close' from translations)
      cy.contains('button', 'Close').click();
    });

    // Modal should be closed
    cy.get('[role="dialog"]').should('not.exist');
  });
});
