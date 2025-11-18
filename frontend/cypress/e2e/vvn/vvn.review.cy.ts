/*
  VVN Review E2E tests

  Purpose:
  - End-to-end tests for the Vessel Visit Notification (VVN) review page.

  Behavior covered:
  - Loads submitted items and displays table or empty state.
  - Opens the view modal and shows key details.
  - Approves with dock + optional reason (sanitized), removes row. OfficerId is derived from HttpOnly cookie on the server.
  - Validates missing dock on approve (no network call, modal stays open).
  - Rejects with reason, removes row. OfficerId is derived from HttpOnly cookie on the server.

  Notes:
  - Translations and /api/me are stubbed; "/api/me" returns a PortAuthority user.
  - API endpoints follow the service: status/Submitted, Dock, approve(vvnId, dockId, reason?), reject(vvnId, reason).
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
    // force english translations and stub /api/me with a PortAuthority user
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '**/i18n/*.json', (req) => req.reply({ statusCode: 200, body: en }));
    });
    cy.intercept('GET', '/api/me', { statusCode: 200, body: { id: 'PA-1', role: 'PortAuthority', name: 'Officer E2E' } }).as('getMe');

    // submitted list and docks
    cy.intercept('GET', '/api/VesselVisitNotification/status/Submitted', (req) => req.reply({ statusCode: 200, body: sampleSubmitted })).as('getSubmitted');
    cy.intercept('GET', '/api/Dock', (req) => req.reply({ statusCode: 200, body: docks })).as('getDocks');
  });

  it('lists submitted items and opens the view modal showing details', () => {
    cy.visit(basePath);
    cy.wait(['@getMe','@getSubmitted']);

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
    cy.wait(['@getSubmitted','@getDocks']);

    const vvnId = 'VVN-001';
    const dockId = 'D1';
    // Use literal backslashes around the word "back"; avoid \b (backspace) control char
    const reasonRaw = 'Slash / and \\back\\ line\nend';
    const reasonSanitized = 'Slash - and -back- line end';

    // intercept approve and assert url parameters (decoded)
    cy.intercept('PUT', '/api/VesselVisitNotification/approve/**', (req) => {
      const after = req.url.split('/approve/')[1] || '';
      const parts = after.split('/').map(p => decodeURIComponent(p));
      // parts: [vvnId, dockId, reason?]
      expect(parts[0]).to.eq(vvnId);
      expect(parts[1]).to.eq(dockId);
      if (parts[2]) {
        expect(parts[2]).to.eq(reasonSanitized);
      }
      req.reply({ statusCode: 200, body: { vesselVisitNotificationId: vvnId, vvnStatus: 'Approved', assignedDock: dockId } });
    }).as('approve');

    // open approve modal from row
    cy.contains('tr', vvnId).within(() => {
      cy.get('button.action-btn-approve').click({ force: true });
    });

    // fill modal (no officer field anymore)
    cy.get('.popup-dialog', { timeout: 5000 }).should('be.visible').within(() => {
      cy.get('#approveDock').select(dockId);
      cy.get('#approveReasonArea').clear().type(reasonRaw);
      cy.contains('button', 'Confirm').click({ force: true });
    });

    // wait for approve and verify row removed
    cy.wait('@approve');
    cy.contains('tr', vvnId).should('not.exist');
    cy.contains('tr', 'VVN-002').should('exist');
  });

  it('approve validation: requires dock selection - no network call and modal stays open', () => {
    cy.visit(basePath);
    cy.wait(['@getSubmitted','@getDocks']);

    cy.intercept('PUT', '/api/VesselVisitNotification/approve/**', () => {
      throw new Error('Approve should not be called when dock is missing');
    }).as('approve');

    cy.contains('tr', 'VVN-002').within(() => {
      cy.get('button.action-btn-approve').click({ force: true });
    });

    cy.get('.popup-dialog', { timeout: 5000 }).should('be.visible').within(() => {
      // do not select dock
      cy.contains('button', 'Confirm').click({ force: true });
    });

    cy.get('.popup-dialog', { timeout: 2000 }).should('be.visible');
  });

  it('rejects a VVN with reason and removes row', () => {
    // reload page to restore initial data set
    cy.visit(basePath);
    cy.wait('@getSubmitted');

    const vvnId = 'VVN-002';
    const reason = 'Not compliant';

    cy.intercept('PUT', '/api/VesselVisitNotification/reject/**', (req) => {
      const after = req.url.split('/reject/')[1] || '';
      const parts = after.split('/').map(p => decodeURIComponent(p));
      // parts: [vvnId, reason]
      expect(parts[0]).to.eq(vvnId);
      expect(parts[1]).to.eq(reason);
      req.reply({ statusCode: 200, body: { vesselVisitNotificationId: vvnId, vvnStatus: 'Rejected', reason } });
    }).as('reject');

    // open reject modal from row
    cy.contains('tr', vvnId).within(() => {
      cy.get('button.action-btn-reject').click({ force: true });
    });

    cy.get('.popup-dialog', { timeout: 5000 }).should('be.visible').within(() => {
      cy.get('#rejectReasonArea').clear().type(reason);
      cy.contains('button', 'Confirm').click({ force: true });
    });

    cy.wait('@reject');
    cy.contains('tr', vvnId).should('not.exist');
  });

  it('shows empty state when no submitted items', () => {
    cy.intercept('GET', '/api/VesselVisitNotification/status/Submitted', { statusCode: 200, body: [] }).as('getEmpty');
    cy.visit(basePath);
    cy.wait('@getEmpty');
    cy.contains('No submitted notifications pending review.').should('exist');
  });
});
