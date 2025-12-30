describe('VVE Update Berth flow', () => {
  const baseUrl = '/vessel-visit-executions/update-berth';

  beforeEach(() => {
    // common docks list
    cy.intercept('GET', '/api/Dock', {
      statusCode: 200,
      body: [
        { dockId: 'D00001', dockName: 'Dock One' },
        { dockId: 'D00002', dockName: 'Dock Two' },
        { dockId: 'D00003', dockName: 'Dock Three' }
      ]
    }).as('getDocks');
  });

  it('submits without notes when selected dock is unchanged', () => {
    const vveId = '2025-APRAM-VVE000001';

    // VVE already has dock D00001
    cy.intercept('GET', `/oem-api/vessel-visit-executions/${vveId}`, {
      statusCode: 200,
      body: {
        vveId,
        vvnId: 'VVN-001',
        vesselIMO: '1234567',
        arrivalTime: '2025-12-27T15:00:00Z',
        userId: 'operator-1',
        status: 'InProgress',
        dockId: 'D00001'
      }
    }).as('getVve');

    // intercept patch and return OK; capture request
    cy.intercept('PATCH', `/oem-api/vessel-visit-executions/${vveId}/berth-info`, (req) => {
      req.reply({ statusCode: 200, body: { message: 'Updated', data: req.body } });
    }).as('patchBerth');

    cy.visit(`${baseUrl}/${vveId}`);

    // wait for initial calls
    cy.wait(['@getDocks', '@getVve']);

    // ensure dock select is pre-populated with current dock
    cy.get('select[formControlName="dockId"]').should('have.value', 'D00001');

    // set actual arrival (datetime-local expects no Z)
    cy.get('input[formControlName="actualArrive"]').clear().type('2025-12-27T15:00');

    // submit
    cy.get('button.primary-btn.resource-save-btn').click();

    // assert patch request body
    cy.wait('@patchBerth').its('request.body').should((body) => {
      expect(body).to.have.property('dockId', 'D00001');
      expect(body).to.have.property('actualArrive');
      expect(body).to.have.property('userId');
      // notes must NOT be present when dock unchanged
      expect(body).to.not.have.property('notes');
    });
  });

  it('submits with auto-generated notes when dock changed', () => {
    const vveId = '2025-APRAM-VVE000002';

    // VVE currently at D00002
    cy.intercept('GET', `/oem-api/vessel-visit-executions/${vveId}`, {
      statusCode: 200,
      body: {
        vveId,
        vvnId: 'VVN-002',
        vesselIMO: '7654321',
        arrivalTime: '2025-12-27T12:00:00Z',
        userId: 'operator-2',
        status: 'InProgress',
        dockId: 'D00002'
      }
    }).as('getVve2');

    cy.intercept('PATCH', `/oem-api/vessel-visit-executions/${vveId}/berth-info`, (req) => {
      req.reply({ statusCode: 200, body: { message: 'Updated', data: req.body } });
    }).as('patchBerth2');

    cy.visit(`${baseUrl}/${vveId}`);

    cy.wait(['@getDocks', '@getVve2']);

    // change dock to D00003
    cy.get('select[formControlName="dockId"]').select('D00003');

    // set actual arrival
    cy.get('input[formControlName="actualArrive"]').clear().type('2025-12-27T16:00');

    // submit
    cy.get('button.primary-btn.resource-save-btn').click();

    // assert patch request body contains notes indicating dock change
    cy.wait('@patchBerth2').its('request.body').should((body) => {
      expect(body).to.have.property('dockId', 'D00003');
      expect(body).to.have.property('actualArrive');
      expect(body).to.have.property('userId');
      expect(body).to.have.property('notes');
      expect(body.notes).to.contain('Dock changed from D00002');
      expect(body.notes).to.contain('to D00003');
    });
  });
});

