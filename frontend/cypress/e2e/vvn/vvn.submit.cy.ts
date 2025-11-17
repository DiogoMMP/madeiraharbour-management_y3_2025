/*
  VVN Submit E2E tests

  Purpose:
  - End-to-end tests for the Vessel Visit Notification (VVN) submit page.

  Behavior:
  - Tests four manifest scenarios: none, loading only, unloading only, both.
  - For each scenario runs two checks: invalid dates (departure before arrival) and valid dates (submit succeeds).
  - When manifest has selection adds two containers: one regular and one hazardous (requires 2 crew members).

  Notes:
  - The tests stub translations (`/i18n/*.json`) and `/api/me` to avoid auth-related failures.
  - The vessels list is read from the running backend (so use the DB/bootstrap you provided).
*/

describe('VVN E2E - Submit', () => {
  const basePath = '/vessel-visit-notifications/submit';

  const addContainer = (id: string, type: 'Regular' | 'Hazardous' = 'Regular') => {
    // open the container modal from the cargoManifest section (scoped) - click by button label
    cy.contains('[formgroupname="cargoManifest"] button', 'Add Container', { timeout: 8000 }).click({ force: true });
    cy.get('.popup-dialog', { timeout: 5000 }).should('be.visible').within(() => {
      cy.get('input[formcontrolname="containerId"]').clear().type(id);
      cy.get('input[formcontrolname="cargoTeu"]').clear().type('1');
      cy.get('select[formcontrolname="cargoType"]').select(type);
      cy.get('input[formcontrolname="description"]').clear().type(type === 'Hazardous' ? 'Hazardous cargo' : 'Normal cargo');
      cy.get('input[formcontrolname="row"]').clear().type('1');
      cy.get('input[formcontrolname="bay"]').clear().type('1');
      cy.get('input[formcontrolname="tier"]').clear().type('1');
      cy.get('input[formcontrolname="sizeTeu"]').clear().type('1');
      cy.contains('button', 'Add', { timeout: 2000 }).click({ force: true });
    });
    // wait a tick for modal to close and form to update
    cy.get('.popup-dialog').should('not.exist');
  };

  const addCrewMember = (citizenId: string, name = 'John Doe') => {
    // click the Add Member button inside the crewMembers section (scoped by label)
    cy.contains('[formarrayname="crewMembers"] button', 'Add Member', { timeout: 8000 }).click({ force: true });
    cy.get('.popup-dialog', { timeout: 5000 }).should('be.visible').within(() => {
      cy.get('input[formcontrolname="citizenId"]').clear().type(citizenId);
      cy.get('input[formcontrolname="nationalityCode"]').clear().type('PT');
      cy.get('input[formcontrolname="nationalityName"]').clear().type('Portugal');
      cy.get('input[formcontrolname="name"]').clear().type(name);
      cy.contains('button', 'Add', { timeout: 2000 }).click({ force: true });
    });
    cy.get('.popup-dialog').should('not.exist');
  };

  // Ensure vessels are loaded: if the checkbox list is empty, click the refresh button and wait for @getVessels
  const ensureVesselsLoaded = (retries = 4) => {
    const attempt = (remaining: number): Cypress.Chainable<number> => {
      // increase per-query timeout to allow slow environments
      return cy.get('.checkbox-list .checkbox-item', { timeout: 10000 }).its('length').then(len => {
        if (len > 0) return cy.wrap(len);
        if (remaining <= 0) return cy.wrap(0);
        cy.log(`VVN E2E: vessels empty, refreshing (remaining=${remaining})`);
        cy.get('.vessels-controls').within(() => cy.get('button.secondary-btn').click({ force: true }));
        cy.wait('@getVessels', { timeout: 20000 });
        // after wait, try again
        return attempt(remaining - 1);
      });
    };
    return attempt(retries);
  };

  /**
   * Clicks a vessel checkbox label by IMO text;
   * internally ensures the vessels list is loaded before attempting selection.
   */
  const clickVesselLabel = (imo: string): Cypress.Chainable<JQuery<HTMLElement>> => {
    cy.log(`Selecting vessel: ${imo}`);
    return ensureVesselsLoaded(3).then(() => {
      // Click the label element containing the IMO text, then verify the underlying checkbox is checked
      return cy.contains('.checkbox-list .checkbox-item', imo, { timeout: 20000 })
        .should('exist')
        .scrollIntoView()
        .then($el => {
          // click the label/span to simulate user interaction
          cy.wrap($el).click({ force: true });
          // then ensure checkbox is checked; if not, check it as fallback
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


  beforeEach(() => {
    // force english translations and stub /api/me
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '**/i18n/*.json', (req) => req.reply({ statusCode: 200, body: en }));
    });
    cy.intercept('GET', '/api/me', { statusCode: 200, body: { authenticated: false } });

    // capture the real vessels request from backend (do NOT stub) so tests use the DB/bootstrap data that you injected
    // use a glob pattern to match requests with query strings or different paths (same approach used for VesselType in docks specs)
    cy.intercept('GET', '/api/Vessel').as('getVessels');
  });

  const scenarios = [
    { name: 'none', loading: false, unloading: false },
    { name: 'loading-only', loading: true, unloading: false },
    { name: 'unloading-only', loading: false, unloading: true },
    { name: 'both', loading: true, unloading: true }
  ];

  // Flatten scenarios: register two top-level it() per scenario (no nested describe blocks)
  scenarios.forEach(s => {
    it(`${s.name} - rejects departure before arrival (shows date error)`, () => {
      cy.visit(basePath);
      // wait for the vessels list backend request to complete so DOM can render reliably
      cy.wait('@getVessels', { timeout: 20000 });
      // fill representative first, then ensure list rendered and select IMO from UI
      cy.get('input[formcontrolname="shippingAgentRepresentative"]').clear().type('REP001');
      ensureVesselsLoaded(3).then(len => {
        expect(len).to.be.greaterThan(0, 'Vessels list should contain at least one item');
        cy.get('.checkbox-list .checkbox-item', { timeout: 20000 }).first().should('be.visible').invoke('text').then(text => {
          const imoFromUi = text.split('—')[0].trim();
          // explicitly ensure vessels loaded then select the vessel label
          ensureVesselsLoaded(3).then(() => clickVesselLabel(imoFromUi));
        });
      });

      // set manifest checkboxes according to scenario
      if (s.loading) cy.get('input[formcontrolname="loading"]').check({ force: true });
      if (s.unloading) cy.get('input[formcontrolname="unloading"]').check({ force: true });

      // if manifest selected, add containers: one regular and one hazardous
      if (s.loading || s.unloading) {
        addContainer('CSQU3054383', 'Regular');
        addContainer('HAZU1234567', 'Hazardous');
        // hazardous requires 2 crew
        addCrewMember('12345678', 'Alice Smith');
        addCrewMember('87654321', 'Bob Smith');
      } else {
        // no manifest selection -> add one crew member
        addCrewMember('12345678', 'Solo Crew');
      }

      // set invalid dates: departure before arrival
      const now = new Date();
      const arrival = now.toISOString().slice(0,10);
      const yesterday = new Date(now.getTime() - 24*60*60*1000).toISOString().slice(0,10);
      cy.get('input[formcontrolname="dateArrival"]').clear().type(arrival);
      cy.get('input[formcontrolname="dateDeparture"]').clear().type(yesterday);

      // submit
      cy.get('.resource-save-btn').click();

      // dateDeparture control should show server error or inline notification
      cy.get('input[formcontrolname="dateDeparture"]').parents('.row', { timeout: 10000 }).within(() => {
        cy.get('.error').should('exist');
      });
    });

    it(`${s.name} - submits valid payload and server receives correct DTO`, () => {
      cy.visit(basePath);
      // wait for vessels backend request to complete
      cy.wait('@getVessels', { timeout: 20000 });
      // ensure vessels list is present and pick the first IMO from UI (don't depend on xhr)
      ensureVesselsLoaded(3).then(len => {
        expect(len).to.be.greaterThan(0);
        cy.get('.checkbox-list .checkbox-item', { timeout: 20000 }).first().should('be.visible').invoke('text').then(text => {
          const imoFromUi = text.split('—')[0].trim();
          // fill representative first
          cy.get('input[formcontrolname="shippingAgentRepresentative"]').clear().type('REP001');
          // ensure list loaded and select vessel; return IMO so it's available downstream
          return ensureVesselsLoaded(3).then(() => clickVesselLabel(imoFromUi).then(() => imoFromUi));
        }).then((imo: string) => {
          // prepare POST stub to assert payload
          cy.intercept('POST', '/api/VesselVisitNotification', (req) => {
            // payload assertions
            expect(req.body).to.have.property('vesselIMO', imo);
            expect(req.body).to.have.property('shippingAgentRepresentativeId', 'REP001');

            const containers = req.body.cargoManifest?.containers || [];
            if (s.loading || s.unloading) {
              // expect two containers and one hazardous mapped to '2'
              expect(containers.length).to.equal(2);
              const types = containers.map((c: any) => String(c.cargoType));
              expect(types).to.include('2');
            } else {
              expect(containers.length).to.equal(0);
            }

            const crew = req.body.crewManifest?.crewMembers || [];
            if (s.loading || s.unloading) {
              expect(crew.length).to.be.gte(2);
            } else {
              expect(crew.length).to.be.gte(1);
            }

            // dates present and parsed
            expect(req.body.dateArrival).to.be.ok;
            expect(req.body.dateDeparture).to.be.ok;

            req.reply({ statusCode: 201, body: req.body });
          }).as('createVvn');

          // fill manifests (representative was already filled before selecting the vessel)
          if (s.loading) cy.get('input[formcontrolname="loading"]').check({ force: true });
          if (s.unloading) cy.get('input[formcontrolname="unloading"]').check({ force: true });

          if (s.loading || s.unloading) {
            addContainer('CSQU3054383', 'Regular');
            addContainer('HAZU1234567', 'Hazardous');
            addCrewMember('12345678', 'Alice Smith');
            addCrewMember('87654321', 'Bob Smith');
          } else {
            addCrewMember('12345678', 'Solo Crew');
          }

          // valid dates: today and tomorrow
          const now = new Date();
          const arrival = now.toISOString().slice(0,10);
          const tomorrow = new Date(now.getTime() + 24*60*60*1000).toISOString().slice(0,10);
          cy.get('input[formcontrolname="dateArrival"]').clear().type(arrival);
          cy.get('input[formcontrolname="dateDeparture"]').clear().type(tomorrow);

          // submit
          cy.get('.resource-save-btn').click();

          // wait for POST and navigation
          cy.wait('@createVvn');
          cy.location('pathname', { timeout: 10000 }).should('include', '/vessel-visit-notifications/representatives');
        });
      });
    });

    it(`${s.name} - saves draft and sends InProgress status`, () => {
      cy.visit(basePath);
      cy.wait('@getVessels', { timeout: 20000 });

      // prepare to assert the outgoing draft payload
      cy.get('.checkbox-list .checkbox-item', { timeout: 20000 }).first().should('be.visible').invoke('text')
        .then(text => text.split('—')[0].trim())
        .then(imoFromUi => {
          // fill representative then select vessel and return IMO downstream
          cy.get('input[formcontrolname="shippingAgentRepresentative"]').clear().type('REP001');
          return ensureVesselsLoaded(3).then(() => clickVesselLabel(imoFromUi).then(() => imoFromUi));
        }).then((imo: string) => {
        // intercept POST and assert vvnStatus
        // use wildcard to match possible query params or slight path variations
        cy.intercept('POST', '/api/VesselVisitNotification*', (req) => {
          expect(req.body).to.have.property('vesselIMO', imo);
          expect(req.body).to.have.property('shippingAgentRepresentativeId', 'REP001');
          // draft must set InProgress
          expect(req.body).to.have.property('vvnStatus', 'InProgress');
          req.reply({ statusCode: 201, body: req.body });
        }).as('saveDraftVvn');

        // set manifests / containers / crew as per scenario
        if (s.loading) cy.get('input[formcontrolname="loading"]').check({ force: true });
        if (s.unloading) cy.get('input[formcontrolname="unloading"]').check({ force: true });

        if (s.loading || s.unloading) {
          addContainer('CSQU3054383', 'Regular');
          addContainer('HAZU1234567', 'Hazardous');
          addCrewMember('12345678', 'Alice Smith');
          addCrewMember('87654321', 'Bob Smith');
        } else {
          addCrewMember('12345678', 'Solo Crew');
        }

        // set valid dates
        const now = new Date();
        const arrival = now.toISOString().slice(0,10);
        const tomorrow = new Date(now.getTime() + 24*60*60*1000).toISOString().slice(0,10);
        cy.get('input[formcontrolname="dateArrival"]').clear().type(arrival);
        cy.get('input[formcontrolname="dateDeparture"]').clear().type(tomorrow);

        // make sure there are no visible validation errors before trying to save
        cy.get('body').then($body => {
          if ($body.find('.error:visible').length) {
            cy.get('.error:visible').each($err => {
              cy.log('Visible validation error before save:', $err.text());
            });
            // fail early so we can see what's wrong
            cy.get('.error:visible').should('not.exist');
          }
        });

        // click Save as draft (button text per en.json: 'Save as draft')
        cy.log('About to click Save as draft');
        cy.contains('Save as draft', { timeout: 10000 }).scrollIntoView().should('be.visible').then($btn => {
          // try a normal click first; fallback to force click if intercepted doesn't observe the request
          cy.wrap($btn).click({ force: true });
        });

        // wait for the POST; increase timeout because slow CI or DB can delay the request
        cy.wait('@saveDraftVvn', { timeout: 30000 });
        cy.location('pathname', { timeout: 10000 }).should('include', '/vessel-visit-notifications/representatives');
      });
    });

  });

  it('hazardous container with single crew member shows hazmat requirement error', () => {
    cy.visit(basePath);
    cy.wait('@getVessels', { timeout: 20000 });

    // select first vessel
    cy.get('.checkbox-list .checkbox-item', { timeout: 20000 }).first().should('be.visible').invoke('text').then(text => {
      const imoFromUi = text.split('—')[0].trim();
      cy.get('input[formcontrolname="shippingAgentRepresentative"]').clear().type('REP001');
      ensureVesselsLoaded(3).then(() => clickVesselLabel(imoFromUi));
    });

    // set manifest selection (loading)
    cy.get('input[formcontrolname="loading"]').check({ force: true });

    // add one hazardous container only
    addContainer('HAZU1234567', 'Hazardous');

    // add only one crew member (insufficient for hazardous)
    addCrewMember('12345678', 'Solo Hazard');

    // set valid dates
    const now = new Date();
    const arrival = now.toISOString().slice(0,10);
    const tomorrow = new Date(now.getTime() + 24*60*60*1000).toISOString().slice(0,10);
    cy.get('input[formcontrolname="dateArrival"]').clear().type(arrival);
    cy.get('input[formcontrolname="dateDeparture"]').clear().type(tomorrow);

    // submit
    cy.get('.resource-save-btn').click();

    // the crew members row should show the hazmat requirement error text
    cy.get('[formarrayname="crewMembers"]', { timeout: 10000 }).within(() => {
      cy.contains('Hazardous cargo requires safety officers.').should('be.visible');
    });
  });

});
