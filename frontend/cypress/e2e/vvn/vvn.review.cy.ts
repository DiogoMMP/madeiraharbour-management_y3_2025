/*
  VVN Review E2E tests

  Purpose:
  - End-to-end tests for the Vessel Visit Notification (VVN) review page.

  Behavior covered:
  - Loads submitted items and displays table or empty state.
  - Opens the view modal and shows key details.
  - Approves with officerId + dock + optional reason (sanitized), removes row.
  - Validates missing officerId and missing dock on approve (no network call, modal stays open).
  - Rejects with officerId + reason, removes row.
  - Validates missing officerId on reject (no network call).

  Notes:
  - Translations and /api/me are stubbed like the submit spec.
  - API endpoints follow the service: status/Submitted, Dock, approve(...), reject(...).
*/

describe('VVN E2E - Review', () => {
  const basePath = '/vessel-visit-notifications/review';

  const sampleSubmitted = [
    {
      vesselVisitNotificationId: 'VVN-001',
      vesselIMO: 'IMO001',
      vvnStatus: 'Submitted',
      dateArrival: { date: '2025-01-01' },
      dateDeparture: { date: '2025-01-02' },
      decisions: [],
      crewManifest: { crewMembers: [{ name: 'Alice', citizenId: '123', nationalityName: 'PT' }] },
      cargoManifest: {
        loading: true,
        unloading: false,
        containers: [
          { containerId: 'HAZU1', sizeTeu: 1, cargoTeu: 1, cargoType: '2', description: 'Haz', bay: 1, row: 1, tier: 1 }
        ]
      }
    },
    {
      vesselVisitNotificationId: 'VVN-002',
      vesselIMO: 'IMO002',
      vvnStatus: 'submitted',
      dateArrival: { date: '2025-02-10' },
      dateDeparture: { date: '2025-02-12' },
      decisions: [],
      crewManifest: { crewMembers: [] },
      cargoManifest: { loading: false, unloading: true, containers: [] }
    }
  ];

  const docks = [
    { dockId: 'D1', dockName: 'Dock Alpha' },
    { dockId: 'D2', dockName: 'Dock Beta' }
  ];

  beforeEach(() => {
    // force english translations and stub /api/me
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '**/i18n/*.json', (req) => req.reply({ statusCode: 200, body: en }));
    });
    cy.intercept('GET', '/api/me', { statusCode: 200, body: { authenticated: false } });

    // submitted list and docks
    cy.intercept('GET', '/api/VesselVisitNotification/status/Submitted', (req) => req.reply({ statusCode: 200, body: sampleSubmitted })).as('getSubmitted');
    cy.intercept('GET', '/api/Dock', (req) => req.reply({ statusCode: 200, body: docks })).as('getDocks');
  });

  it('lists submitted items and opens the view modal showing details', () => {
    cy.visit(basePath);
    cy.wait('@getSubmitted');

    // table shows two rows
    cy.contains('td', 'VVN-001', { timeout: 10000 }).should('exist');
    cy.contains('td', 'VVN-002').should('exist');

    // open view for first
    cy.contains('tr', 'VVN-001').within(() => {
      cy.get('button.action-btn-view').click({ force: true });
    });

    // modal shows id, IMO and formatted dates; container shows Hazardous mapping
    cy.get('.modal-window', { timeout: 5000 }).should('be.visible').within(() => {
      cy.contains('h2', 'VVN-001').should('exist');
      cy.contains('td', 'IMO001').should('exist');
      cy.contains('td', '01/01/2025').should('exist');
      cy.contains('td', '02/01/2025').should('exist');
      cy.contains('td', 'Hazardous').should('exist');
      cy.contains('button', 'Close').click({ force: true });
    });

    cy.get('.modal-window').should('not.exist');
  });

  it('approves a VVN (with sanitized reason) and removes it from the list', () => {
    cy.visit(basePath);
    cy.wait('@getSubmitted');
    cy.wait('@getDocks');

    const vvnId = 'VVN-001';
    const dockId = 'D1';
    const officer = 'PAO123';
    // Use literal backslashes around the word "back"; avoid \b (backspace) control char
    const reasonRaw = 'Slash / and \\back\\ line\nend';
    const reasonSanitized = 'Slash - and -back- line end'.replace(/\s+/g, ' ').trim();

    // intercept approve and assert url parameters (decoded)
    cy.intercept('PUT', '/api/VesselVisitNotification/approve/**', (req) => {
      const after = req.url.split('/approve/')[1] || '';
      const parts = after.split('/').map(p => decodeURIComponent(p));
      // parts: [vvnId, dockId, officerId, reason?]
      expect(parts[0]).to.eq(vvnId);
      expect(parts[1]).to.eq(dockId);
      expect(parts[2]).to.eq(officer);
      if (parts[3]) {
        expect(parts[3]).to.eq(reasonSanitized);
      }
      req.reply({ statusCode: 200, body: { vesselVisitNotificationId: vvnId, vvnStatus: 'Approved', assignedDock: dockId } });
    }).as('approve');

    // open approve modal from row
    cy.contains('tr', vvnId).within(() => {
      cy.get('button.action-btn-approve').click({ force: true });
    });

    // fill modal
    cy.get('.popup-dialog', { timeout: 5000 }).should('be.visible').within(() => {
      cy.get('#approveDock').select(dockId);
      cy.get('#officerIdApprove').clear().type(officer);
      cy.get('#approveReasonArea').clear().type(reasonRaw);
      cy.contains('button', 'Confirm').click({ force: true });
    });

    // wait for approve and verify row removed
    cy.wait('@approve');
    cy.contains('tr', vvnId).should('not.exist');
    cy.contains('tr', 'VVN-002').should('exist');
  });

  it('approve validation: requires officer id - no network call and modal stays open', () => {
    cy.visit(basePath);
    cy.wait('@getSubmitted');
    cy.wait('@getDocks');

    // any approve call should fail test if happens
    cy.intercept('PUT', '/api/VesselVisitNotification/approve/**', () => {
      throw new Error('Approve should not be called when officer id is missing');
    }).as('approve');

    // open approve
    cy.contains('tr', 'VVN-002').within(() => {
      cy.get('button.action-btn-approve').click({ force: true });
    });

    cy.get('.popup-dialog', { timeout: 5000 }).should('be.visible').within(() => {
      cy.get('#approveDock').select('D2');
      // leave officer empty
      cy.contains('button', 'Confirm').click({ force: true });
    });

    // modal still visible after short delay
    cy.get('.popup-dialog', { timeout: 2000 }).should('be.visible');
  });

  it('approve validation: requires dock selection - no network call and modal stays open', () => {
    cy.visit(basePath);
    cy.wait('@getSubmitted');
    cy.wait('@getDocks');

    cy.intercept('PUT', '/api/VesselVisitNotification/approve/**', () => {
      throw new Error('Approve should not be called when dock is missing');
    }).as('approve');

    cy.contains('tr', 'VVN-002').within(() => {
      cy.get('button.action-btn-approve').click({ force: true });
    });

    cy.get('.popup-dialog', { timeout: 5000 }).should('be.visible').within(() => {
      // do not select dock
      cy.get('#officerIdApprove').clear().type('PAO999');
      cy.contains('button', 'Confirm').click({ force: true });
    });

    cy.get('.popup-dialog', { timeout: 2000 }).should('be.visible');
  });

  it('rejects a VVN with officer id and reason and removes row', () => {
    // reload page to restore initial data set
    cy.visit(basePath);
    cy.wait('@getSubmitted');

    const vvnId = 'VVN-002';
    const officer = 'PAO555';
    const reason = 'Not compliant';

    cy.intercept('PUT', '/api/VesselVisitNotification/reject/**', (req) => {
      const after = req.url.split('/reject/')[1] || '';
      const parts = after.split('/').map(p => decodeURIComponent(p));
      // parts: [vvnId, officerId, reason]
      expect(parts[0]).to.eq(vvnId);
      expect(parts[1]).to.eq(officer);
      expect(parts[2]).to.eq(reason);
      req.reply({ statusCode: 200, body: { vesselVisitNotificationId: vvnId, vvnStatus: 'Rejected', reason } });
    }).as('reject');

    // open reject modal from row
    cy.contains('tr', vvnId).within(() => {
      cy.get('button.action-btn-reject').click({ force: true });
    });

    cy.get('.popup-dialog', { timeout: 5000 }).should('be.visible').within(() => {
      cy.get('#officerIdReject').clear().type(officer);
      cy.get('#rejectReasonArea').clear().type(reason);
      cy.contains('button', 'Confirm').click({ force: true });
    });

    cy.wait('@reject');
    cy.contains('tr', vvnId).should('not.exist');
  });

  it('reject validation: requires officer id - no network call and modal stays open', () => {
    cy.visit(basePath);
    cy.wait('@getSubmitted');

    cy.intercept('PUT', '/api/VesselVisitNotification/reject/**', () => {
      throw new Error('Reject should not be called when officer id is missing');
    }).as('reject');

    cy.contains('tr', 'VVN-001').within(() => {
      cy.get('button.action-btn-reject').click({ force: true });
    });

    cy.get('.popup-dialog', { timeout: 5000 }).should('be.visible').within(() => {
      // leave officer empty
      cy.get('#rejectReasonArea').clear().type('Missing ID case');
      cy.contains('button', 'Confirm').click({ force: true });
    });

    cy.get('.popup-dialog', { timeout: 2000 }).should('be.visible');
  });

  it('shows empty state when no submitted items', () => {
    cy.intercept('GET', '/api/VesselVisitNotification/status/Submitted', { statusCode: 200, body: [] }).as('getEmpty');
    cy.visit(basePath);
    cy.wait('@getEmpty');
    cy.contains('No submitted notifications pending review.').should('exist');
  });
});
