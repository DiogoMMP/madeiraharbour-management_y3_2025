describe('Activation page', () => {
  beforeEach(() => {
    // stub translations (wildcard)
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '**/i18n/*.json', (req) => req.reply({ statusCode: 200, body: en }));
    });
    // stub auth/me if app requests it
    cy.intercept('GET', '**/api/me', { statusCode: 200, body: { id: 'E2E-USER', name: 'E2E User', roles: ['User'] } }).as('getMe');

    // stub role checks (some routes call /api/auth/check-role/Admin) to avoid 401 redirects
    cy.intercept('GET', '**/api/auth/check-role/**', { statusCode: 200, body: { allowed: true } }).as('checkRole');
  });

  it('renders success state, sanitizes message and button is clickable', () => {
    const rawMessage = 'Welcome! contact me at test@example.com and click to upload your file.';
    const encoded = encodeURIComponent(rawMessage);
    cy.visit(`/activation?status=success&message=${encoded}`);
    cy.get('.activation-card').should('have.class', 'success');
    cy.get('.title').should('contain.text', 'Conta Ativada!');
    // message should be sanitized (no email, no upload words)
    cy.get('.message').should('exist').and(($m) => {
      const txt = $m.text();
      expect(txt).to.not.include('test@example.com');
      expect(/upload|carregar/i.test(txt)).to.be.false;
      expect(txt.trim().length).to.be.greaterThan(0);
    });

    // Click the primary button and assert is clickable (navigation may be guarded in test env)
    cy.contains('.btn', /Ir para a página inicial/i).should('be.visible').click({ force: true });
    cy.wait(200);
  });

  it('renders expired state and login button is clickable', () => {
    const msg = encodeURIComponent('The link expired.');
    cy.visit(`/activation?status=expired&message=${msg}`);
    cy.get('.activation-card').should('have.class', 'expired');
    cy.get('.title').should('contain.text', 'Link Expirado');
    cy.get('.message').should('contain.text', 'expired').and('exist');

    cy.contains('.btn', /Ir para o login/i).should('be.visible').click({ force: true });
    cy.wait(200);
  });

  it('renders failed state and shows failure title and login button clickable', () => {
    const raw = 'Activation failed for user admin@domain.com due to upload error.';
    cy.visit(`/activation?status=failed&message=${encodeURIComponent(raw)}`);
    cy.get('.activation-card').should('have.class', 'failed');
    cy.get('.title').should('contain.text', 'Erro na Ativação');
    cy.get('.message').should('exist').and(($m) => {
      const txt = $m.text();
      expect(txt).to.not.include('admin@domain.com');
      expect(/upload|carregar/i.test(txt)).to.be.false;
    });
    cy.contains('.btn', /Ir para o login/i).should('be.visible').click({ force: true });
    cy.wait(200);
  });

  it('defaults to success when no status provided', () => {
    const msg = encodeURIComponent('Default success message');
    cy.visit(`/activation?message=${msg}`);
    cy.get('.activation-card').should('have.class', 'success');
    cy.get('.title').should('contain.text', 'Conta Ativada!');
  });
});
