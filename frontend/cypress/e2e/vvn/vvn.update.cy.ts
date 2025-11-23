describe('VVN E2E - Update', () => {
  const basePath = '/vessel-visit-notifications/update';

  const ensureVesselsLoaded = (retries = 4) => {
    const attempt = (remaining: number): Cypress.Chainable<number> => {
      return cy.get('.checkbox-list .checkbox-item', { timeout: 10000 }).its('length').then(len => {
        if (len > 0) return cy.wrap(len);
        if (remaining <= 0) return cy.wrap(0);
        cy.log(`VVN Update E2E: vessels empty, refreshing (remaining=${remaining})`);
        cy.get('.vessels-controls').within(() => cy.get('button.secondary-btn').click({ force: true }));
        cy.wait('@getVessels', { timeout: 20000 });
        return attempt(remaining - 1);
      });
    };
    return attempt(retries);
  };

  const clickVesselLabel = (imo: string): Cypress.Chainable<JQuery<HTMLElement>> => {
    cy.log(`Selecting vessel: ${imo}`);
    return ensureVesselsLoaded(3).then(() => {
      return cy.contains('.checkbox-list .checkbox-item', imo, { timeout: 20000 })
        .should('exist')
        .scrollIntoView()
        .then($el => {
          cy.wrap($el).click({ force: true });
          cy.wrap($el).find('input[type="checkbox"]').then($chk => {
            if ($chk.length && !$chk.is(':checked')) {
              cy.wrap($chk).check({ force: true }).should('be.checked');
            } else {
              cy.wrap($chk).should('be.checked');
            }
          });
        });
    });
  };

  // Helpers for opening the add-container / add-crew popups and adding multiple entries
  const addContainer = (id: string, type: 'Regular' | 'Hazardous' = 'Regular') => {
    // use the visible label translated in template (Add Container)
    cy.contains('[formgroupname="cargoManifest"] button', 'Add Container', { timeout: 15000 }).click({ force: true });
    cy.get('.popup-dialog', { timeout: 10000 }).should('be.visible').within(() => {
      cy.get('input[formcontrolname="containerId"]').clear().type(id);
      cy.get('input[formcontrolname="cargoTeu"]').clear().type('1');
      cy.get('select[formcontrolname="cargoType"]').select(type);
      cy.get('input[formcontrolname="description"]').clear().type(type === 'Hazardous' ? 'Hazardous cargo' : 'Normal cargo');
      cy.get('input[formcontrolname="row"]').clear().type('1');
      cy.get('input[formcontrolname="bay"]').clear().type('1');
      cy.get('input[formcontrolname="tier"]').clear().type('1');
      cy.get('input[formcontrolname="sizeTeu"]').clear().type('1');
      cy.contains('button', 'Add', { timeout: 5000 }).click({ force: true });
    });
    cy.get('.popup-dialog', { timeout: 10000 }).should('not.exist');
  };

  const addContainers = (containers: Array<{ id: string; type?: 'Regular' | 'Hazardous' }>) => {
    containers.forEach(c => addContainer(c.id, c.type || 'Regular'));
  };

  const addCrewMember = (citizenId: string, name = 'John Doe') => {
    // The template label reads 'Add Crew Member'
    cy.contains('[formarrayname="crewMembers"] button', 'Add Crew Member', { timeout: 15000 }).click({ force: true });
    cy.get('.popup-dialog', { timeout: 10000 }).should('be.visible').within(() => {
      cy.get('input[formcontrolname="citizenId"]').clear().type(citizenId);
      cy.get('input[formcontrolname="nationalityCode"]').clear().type('PT');
      cy.get('input[formcontrolname="nationalityName"]').clear().type('Portugal');
      cy.get('input[formcontrolname="name"]').clear().type(name);
      cy.contains('button', 'Add', { timeout: 5000 }).click({ force: true });
    });
    cy.get('.popup-dialog', { timeout: 10000 }).should('not.exist');
  };

  const addCrewM = (members: Array<{ citizenId: string; name?: string }>) => {
    members.forEach(m => addCrewMember(m.citizenId, m.name || 'John Doe'));
  };

  beforeEach(() => {
    // stub translations and /api/me
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '**/i18n/*.json', (req) => req.reply({ statusCode: 200, body: en }));
    });
    // Force Admin login to bypass guards across all absolute/relative URLs
    // Use a ShippingAgentRepresentative identity so navigation to the representatives list is allowed by route guards
    cy.intercept('GET', '**/api/me', { statusCode: 200, body: { id: 'rep-e2e', role: 'ShippingAgentRepresentative', roles: ['ShippingAgentRepresentative'], name: 'Rep E2E' } }).as('getMe');

    // Stub any call to fetch VVN list for a representative (prevent real backend calls that may 401->/login)
    cy.intercept('GET', '**/api/VesselVisitNotification/list', { statusCode: 200, body: [] }).as('getByRepresentative');
    // Some app flows fetch representative-specific notifications; stub that too to avoid 401 causing login modal
    cy.intercept('GET', '**/api/VesselVisitNotification/representative/**', { statusCode: 200, body: [] }).as('getByRepresentativeRep');

    // capture vessels request
    cy.intercept('GET', '**/api/Vessel', {
      statusCode: 200,
      body: [
        { imo: '1234567', vesselName: 'Alpha', vesselTypeName: 'TypeA', size: 55, dockId: null, shippingAgentId: 'OP1' },
        { imo: '7654321', vesselName: 'Beta', vesselTypeName: 'TypeB', size: 65, dockId: 'D1', shippingAgentId: 'OP2' }
      ]
    }).as('getVessels');
  });

  it('loads existing VVN and shows readonly IMO', () => {
    const vvnId = 'VVN-TEST-1';

    // stub GET for the specific VVN to return a known object
    const sample = {
      vesselVisitNotificationId: vvnId,
      vesselIMO: '1234567',
      shippingAgentRepresentativeId: 'REP123',
      cargoManifest: { loading: true, unloading: false, containers: [] },
      crewManifest: { crewMembers: [] },
      dateArrival: { day: 1, month: 1, year: 2026 },
      dateDeparture: { day: 2, month: 1, year: 2026 },
      vvnStatus: 'InProgress'
    };

    // return the sample VVN so the form is populated correctly
    cy.intercept('GET', `/api/VesselVisitNotification/${vvnId}`, { statusCode: 200, body: sample }).as('getVvn');

    // visit update route for the id
    cy.visit(`${basePath}/${vvnId}`);
    cy.wait(['@getMe','@getVessels']);
    cy.wait('@getVvn');

    cy.get('input[formcontrolname="vesselIMO"]').should('have.value', '1234567').and('have.attr', 'readonly');
  });

  it('shows validation error when departure before arrival', () => {
    const vvnId = 'VVN-TEST-2';
    const sample = {
      vesselVisitNotificationId: vvnId,
      vesselIMO: '7654321',
      shippingAgentRepresentativeId: 'REP999',
      // include one crew member so we don't need to open the modal in tests
      cargoManifest: { loading: false, unloading: false, containers: [] },
      crewManifest: { crewMembers: [{ citizenId: '00000001', name: 'Date Tester', nationalityCode: 'PT', nationalityName: 'Portugal' }] },
      dateArrival: { day: 10, month: 12, year: 2025 },
      dateDeparture: { day: 11, month: 12, year: 2025 },
      vvnStatus: 'InProgress'
    };
    cy.intercept('GET', `/api/VesselVisitNotification/${vvnId}`, { statusCode: 200, body: sample }).as('getVvn');
    // Note: client-side validation will prevent the request from being made, so no need to stub PUT

    cy.visit(`${basePath}/${vvnId}`);
    cy.wait(['@getMe','@getVessels']);
    cy.wait('@getVvn');

    // set invalid dates (departure before arrival)
    const now = new Date();
    const arrival = now.toISOString().slice(0,10);
    const yesterday = new Date(now.getTime() - 24*60*60*1000).toISOString().slice(0,10);
    cy.get('input[formcontrolname="dateArrival"]').clear().type(arrival).blur();
    cy.get('input[formcontrolname="dateDeparture"]').clear().type(yesterday).blur();

    cy.get('.resource-save-btn').click();

    // Client-side validation should prevent submit and show error immediately
    // wait and assert error appears (increase timeout)
    cy.get('input[formcontrolname="dateDeparture"]').parents('.row', { timeout: 15000 }).within(() => {
      cy.get('.error', { timeout: 15000 }).should('exist').and('be.visible');
    });
  });

  it('maps server validation errors to controls and shows global message', () => {
    const vvnId = 'VVN-TEST-3';
    const sample = {
      vesselVisitNotificationId: vvnId,
      vesselIMO: '9999999',
      shippingAgentRepresentativeId: 'REP007',
      cargoManifest: { loading: false, unloading: false, containers: [] },
      crewManifest: { crewMembers: [{ citizenId: '55555555', name: 'Error Tester', nationalityCode: 'PT', nationalityName: 'Portugal' }] },
      dateArrival: { day: 1, month: 1, year: 2026 },
      dateDeparture: { day: 2, month: 1, year: 2026 },
      vvnStatus: 'InProgress'
    };
    cy.intercept('GET', `/api/VesselVisitNotification/${vvnId}`, { statusCode: 200, body: sample }).as('getVvn');

    // intercept PUT and return 400 with field errors
    const serverErrors = { errors: { vessel: ['Invalid vessel data'], arrival: ['Invalid arrival date'] } };
      cy.intercept('PUT', `**/api/VesselVisitNotification/update/${vvnId}`, (req) => {
        req.reply({ statusCode: 400, body: serverErrors });
      }).as('updateVvnFail');

      cy.visit(`${basePath}/${vvnId}`);
      cy.wait(['@getMe','@getVessels']);
      cy.wait('@getVvn');

      // make form dirty to ensure submit triggers the PUT (set both dates)
      const today = new Date();
      const d1 = new Date(today.getTime() + 24*60*60*1000).toISOString().slice(0,10);
      const d2 = new Date(today.getTime() + 48*60*60*1000).toISOString().slice(0,10);
      cy.get('input[formcontrolname="dateArrival"]').clear().type(d1).blur();
      cy.get('input[formcontrolname="dateDeparture"]').clear().type(d2).blur();

      // trigger submit
      cy.get('.resource-save-btn').click({ force: true });

      cy.wait('@updateVvnFail');

      // global error should be present (error() in template)
      cy.get('.error', { timeout: 15000 }).should('contain.text', 'Invalid');

      // the arrival field should display server error
      cy.get('input[formcontrolname="dateArrival"]').parents('.row').within(() => {
        cy.get('.error', { timeout: 15000 }).should('exist').and('contain.text', 'Invalid arrival date');
      });
    });

    it('submits update preserving original IMO and representative id, then navigates back', () => {
      const vvnId = 'VVN-TEST-4';
      const sample = {
        vesselVisitNotificationId: vvnId,
        vesselIMO: '1234567',
        shippingAgentRepresentativeId: 'REP123',
        cargoManifest: { loading: false, unloading: false, containers: [] },
        crewManifest: { crewMembers: [{ citizenId: '11111111', name: 'Updater', nationalityCode: 'PT', nationalityName: 'Portugal' }] },
        dateArrival: { day: 1, month: 6, year: 2026 },
        dateDeparture: { day: 2, month: 6, year: 2026 },
        vvnStatus: 'InProgress'
      };
      cy.intercept('GET', `/api/VesselVisitNotification/${vvnId}`, { statusCode: 200, body: sample }).as('getVvn');

      // spy on PUT to assert payload
        cy.intercept('PUT', `**/api/VesselVisitNotification/update/${vvnId}`, (req) => {
          // ensure payload preserved original
          expect(req.body.vesselIMO).to.equal('1234567');
          expect(req.body.shippingAgentRepresentativeId).to.equal('REP123');

          // should contain dates and possibly crew/containers
          expect(req.body.dateArrival).to.be.ok;
          expect(req.body.dateDeparture).to.be.ok;

          req.reply({ statusCode: 200, body: req.body });
        }).as('updateVvn');

        cy.visit(`${basePath}/${vvnId}`);
        cy.wait(['@getMe','@getVessels']);
        cy.wait('@getVvn');

        // attempt to change readonly fields in DOM (they are readonly but tests emulate user JS change) - the component should ignore them
        cy.get('input[formcontrolname="vesselIMO"]').should('have.value', '1234567').and('have.attr', 'readonly');
        cy.get('input[formcontrolname="vesselIMO"]').invoke('val', '0000000');
        // representative input removed; do not access non-existing control

        // set valid dates
        const now = new Date();
        const arrival = now.toISOString().slice(0,10);
        const tomorrow = new Date(now.getTime() + 24*60*60*1000).toISOString().slice(0,10);
        cy.get('input[formcontrolname="dateArrival"]').clear().type(arrival).blur();
        cy.get('input[formcontrolname="dateDeparture"]').clear().type(tomorrow).blur();

        cy.get('.resource-save-btn').click();

        cy.wait('@updateVvn');

        // navigation should go back to representatives list (component uses router.navigate)
        cy.location('pathname', { timeout: 15000 }).should('include', '/vessel-visit-notifications/list');
      });

      // Simplified update scenarios: only loading-only, unloading-only and both are relevant for UPDATE.
      const simplifiedScenarios = [
        { name: 'loading-only', loading: true, unloading: false },
        { name: 'unloading-only', loading: false, unloading: true },
        { name: 'both', loading: true, unloading: true }
      ];

      simplifiedScenarios.forEach(s => {
        it(`${s.name} - rejects departure before arrival on update (shows date error)`, () => {
          const vvnId = `VVN-UPD-SIMPLE-${s.name}-1`;
          // prepopulate sample with containers and crew when manifest selected to avoid modals
          const sample = {
            vesselVisitNotificationId: vvnId,
            vesselIMO: '2000000',
            shippingAgentRepresentativeId: 'REP-SIMP',
            cargoManifest: {
              loading: s.loading,
              unloading: s.unloading,
              containers: s.loading || s.unloading ? [
                { containerId: `C-${s.name}-1`, cargoTeu: 1, cargoType: '1', description: 'C1', row: 1, bay: 1, tier: 1, sizeTeu: 1 },
                { containerId: `C-${s.name}-2`, cargoTeu: 1, cargoType: s.unloading ? '2' : '1', description: 'C2', row: 1, bay: 1, tier: 1, sizeTeu: 1 }
              ] : []
            },
            crewManifest: { crewMembers: s.loading || s.unloading ? [
                { citizenId: '70000001', name: 'Crew A', nationalityCode: 'PT', nationalityName: 'Portugal' },
                { citizenId: '70000002', name: 'Crew B', nationalityCode: 'PT', nationalityName: 'Portugal' }
              ] : [ { citizenId: '70000003', name: 'Crew Solo', nationalityCode: 'PT', nationalityName: 'Portugal' } ] },
            dateArrival: { day: 1, month: 1, year: 2026 },
            dateDeparture: { day: 2, month: 1, year: 2026 },
            vvnStatus: 'InProgress'
          };

          cy.intercept('GET', `/api/VesselVisitNotification/${vvnId}`, { statusCode: 200, body: sample }).as('getVvn');
          // Note: client-side validation will prevent the request from being made

          cy.visit(`${basePath}/${vvnId}`);
          cy.wait(['@getMe','@getVessels']);
          cy.wait('@getVvn');

          // invalid dates
          const now = new Date();
          const arrival = now.toISOString().slice(0,10);
          const yesterday = new Date(now.getTime() - 24*60*60*1000).toISOString().slice(0,10);
          cy.get('input[formcontrolname="dateArrival"]').clear().type(arrival).blur();
          cy.get('input[formcontrolname="dateDeparture"]').clear().type(yesterday).blur();

          cy.get('.resource-save-btn').click();

          // Client-side validation should prevent submit and show error immediately
          cy.get('input[formcontrolname="dateDeparture"]').parents('.row', { timeout: 15000 }).within(() => {
            cy.get('.error', { timeout: 15000 }).should('exist').and('be.visible');
          });
        });

        it(`${s.name} - submits valid update and server receives correct DTO`, () => {
          const vvnId = `VVN-UPD-SIMPLE-${s.name}-2`;
          const sample = {
            vesselVisitNotificationId: vvnId,
            vesselIMO: '2000001',
            shippingAgentRepresentativeId: 'REP-SIMP2',
            cargoManifest: { loading: s.loading, unloading: s.unloading, containers: s.loading || s.unloading ? [
                { containerId: `C-${s.name}-1`, cargoTeu: 1, cargoType: '1', description: 'C1', row: 1, bay: 1, tier: 1, sizeTeu: 1 },
                { containerId: `C-${s.name}-2`, cargoTeu: 1, cargoType: '2', description: 'C2', row: 1, bay: 1, tier: 1, sizeTeu: 1 }
              ] : [] },
            crewManifest: { crewMembers: s.loading || s.unloading ? [
                { citizenId: '71000001', name: 'Crew A', nationalityCode: 'PT', nationalityName: 'Portugal' },
                { citizenId: '71000002', name: 'Crew B', nationalityCode: 'PT', nationalityName: 'Portugal' }
              ] : [ { citizenId: '71000003', name: 'Crew Solo', nationalityCode: 'PT', nationalityName: 'Portugal' } ] },
            dateArrival: { day: 1, month: 1, year: 2026 },
            dateDeparture: { day: 2, month: 1, year: 2026 },
            vvnStatus: 'InProgress'
          };

          cy.intercept('GET', `/api/VesselVisitNotification/${vvnId}`, { statusCode: 200, body: sample }).as('getVvn');

            cy.intercept('PUT', `**/api/VesselVisitNotification/update/${vvnId}`, (req) => {
              expect(req.body).to.have.property('vesselIMO', sample.vesselIMO);
              expect(req.body).to.have.property('shippingAgentRepresentativeId', sample.shippingAgentRepresentativeId);
              const containers = req.body.cargoManifest?.containers || [];
              if (s.loading || s.unloading) {
                expect(containers.length).to.equal(2);
              } else {
                expect(containers.length).to.equal(0);
              }
              const crew = req.body.crewManifest?.crewMembers || [];
              if (s.loading || s.unloading) expect(crew.length).to.be.gte(2);
              else expect(crew.length).to.be.gte(1);
              expect(req.body.dateArrival).to.be.ok;
              expect(req.body.dateDeparture).to.be.ok;
              req.reply({ statusCode: 200, body: req.body });
            }).as('updateVvnSimple');

            cy.visit(`${basePath}/${vvnId}`);
            cy.wait(['@getMe','@getVessels']);
            cy.wait('@getVvn');

            // set valid dates
            const now = new Date();
            const arrival = now.toISOString().slice(0,10);
            const tomorrow = new Date(now.getTime() + 24*60*60*1000).toISOString().slice(0,10);
            cy.get('input[formcontrolname="dateArrival"]').clear().type(arrival).blur();
            cy.get('input[formcontrolname="dateDeparture"]').clear().type(tomorrow).blur();

            cy.get('.resource-save-btn').click();

            cy.wait('@updateVvnSimple');

            cy.location('pathname', { timeout: 15000 }).should('include', '/vessel-visit-notifications/list');
          });

          it(`${s.name} - saves draft on update and sends InProgress status`, () => {
            const vvnId = `VVN-UPD-SIMPLE-${s.name}-3`;
            const sample = {
              vesselVisitNotificationId: vvnId,
              vesselIMO: '2000002',
              shippingAgentRepresentativeId: 'REP-SIMP3',
              cargoManifest: { loading: s.loading, unloading: s.unloading, containers: s.loading || s.unloading ? [
                  { containerId: `C-${s.name}-1`, cargoTeu: 1, cargoType: '1', description: 'C1', row: 1, bay: 1, tier: 1, sizeTeu: 1 },
                  { containerId: `C-${s.name}-2`, cargoTeu: 1, cargoType: '2', description: 'C2', row: 1, bay: 1, tier: 1, sizeTeu: 1 }
                ] : [] },
              crewManifest: { crewMembers: s.loading || s.unloading ? [
                  { citizenId: '72000001', name: 'Crew A', nationalityCode: 'PT', nationalityName: 'Portugal' },
                  { citizenId: '72000002', name: 'Crew B', nationalityCode: 'PT', nationalityName: 'Portugal' }
                ] : [ { citizenId: '72000003', name: 'Crew Solo', nationalityCode: 'PT', nationalityName: 'Portugal' } ] },
              dateArrival: { day: 1, month: 1, year: 2026 },
              dateDeparture: { day: 2, month: 1, year: 2026 },
              vvnStatus: 'Draft'
            };

            cy.intercept('GET', `/api/VesselVisitNotification/${vvnId}`, { statusCode: 200, body: sample }).as('getVvn');

              cy.intercept('PUT', `**/api/VesselVisitNotification/update/${vvnId}`, (req) => {
                expect(req.body).to.have.property('vesselIMO', sample.vesselIMO);
                expect(req.body).to.have.property('shippingAgentRepresentativeId', sample.shippingAgentRepresentativeId);
                expect(req.body).to.have.property('vvnStatus', 'InProgress');
                req.reply({ statusCode: 200, body: req.body });
              }).as('saveDraftVvnSimple');

              cy.visit(`${basePath}/${vvnId}`);
              cy.wait(['@getMe','@getVessels']);
              cy.wait('@getVvn');

              // set valid dates
              const now = new Date();
              const arrival = now.toISOString().slice(0,10);
              const tomorrow = new Date(now.getTime() + 24*60*60*1000).toISOString().slice(0,10);
              cy.get('input[formcontrolname="dateArrival"]').clear().type(arrival).blur();
              cy.get('input[formcontrolname="dateDeparture"]').clear().type(tomorrow).blur();

              // click Save as draft (button label is translated)
              cy.contains('button', 'Save as draft', { timeout: 10000 }).click({ force: true });

              cy.wait('@saveDraftVvnSimple');
              cy.location('pathname', { timeout: 15000 }).should('include', '/vessel-visit-notifications/list');
            });
          });

          it('hazardous container with single crew member on update shows hazmat requirement error', () => {
            const vvnId = 'VVN-UPDATE-HAZ-1';
            const sample = {
              vesselVisitNotificationId: vvnId,
              vesselIMO: '5566778',
              shippingAgentRepresentativeId: 'REP-HAZ-1',
              cargoManifest: { loading: true, unloading: false, containers: [ { containerId: 'UPD-HAZ-SINGLE', cargoTeu: 1, cargoType: '2', description: 'Hazardous', row: 1, bay: 1, tier: 1, sizeTeu: 1 } ] },
              crewManifest: { crewMembers: [ { citizenId: '93000001', name: 'Solo Hazard', nationalityCode: 'PT', nationalityName: 'Portugal' } ] },
              dateArrival: { day: 1, month: 1, year: 2026 },
              dateDeparture: { day: 2, month: 1, year: 2026 },
              vvnStatus: 'InProgress'
            };

            cy.intercept('GET', `/api/VesselVisitNotification/${vvnId}`, { statusCode: 200, body: sample }).as('getVvn');

            cy.visit(`${basePath}/${vvnId}`);
            cy.wait(['@getMe','@getVessels']);
            cy.wait('@getVvn');


            const now = new Date();
            const arrival = now.toISOString().slice(0,10);
            const tomorrow = new Date(now.getTime() + 24*60*60*1000).toISOString().slice(0,10);
            cy.get('input[formcontrolname="dateArrival"]').clear().type(arrival).blur();
            cy.get('input[formcontrolname="dateDeparture"]').clear().type(tomorrow).blur();

            // Note: we only need to verify the UI shows the hazardous warning for a single crew member.
            // Search globally for the translated error message (long timeout to handle slow renders).
            cy.contains('Hazardous cargo requires safety officers.', { timeout: 20000 }).should('be.visible');
           });

         });
