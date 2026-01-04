/*
  Profile E2E Tests

  Approach:
  - Force English translations via wildcard i18n intercept.
  - Stub /api/me with an authorized user to pass guards.
  - Stub backend endpoints for profile data retrieval and modifications.
  - Verify UI flow: profile display, edit profile, download data, delete operations.
*/

describe('Profile E2E', () => {
  const basePath = '/profile';

  // Sample user data
  const sampleUser = {
    id: 'user123',
    name: 'John Doe',
    email: 'john.doe@example.com',
    role: 'Admin',
    picture: 'https://example.com/profile.jpg'
  };

  const sampleProfile: any = {
    userId: 'user123',
    name: 'John Doe',
    email: 'john.doe@example.com',
    role: 'Admin',
    picture: 'https://example.com/profile.jpg'
  };

  beforeEach(() => {
    // Force English translations
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '**/i18n/*.json', (req) => req.reply({ statusCode: 200, body: en, headers: { 'content-type': 'application/json' } }));
    });

    // Stub /api/me with an authorized user
    cy.intercept('GET', '/api/me', {
      statusCode: 200,
      body: sampleUser
    }).as('getMe');

    // Stub getUserById
    cy.intercept('GET', `/api/User/${sampleUser.id}`, {
      statusCode: 200,
      body: sampleProfile
    }).as('getProfile');
  });

  describe('Profile Display', () => {
    it('should load and display user profile', () => {
      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@getProfile');

      // Should display profile information
      cy.contains('h2', sampleUser.name).should('exist');
      cy.contains('.profile-email', sampleUser.email).should('exist');
      cy.get('.profile-role').should('exist');

      // Should display profile picture
      cy.get('.avatar-image').should('exist');
    });

    it('should display initials when image fails to load', () => {
      // Intercept with a broken image URL
      cy.intercept('GET', `/api/User/${sampleUser.id}`, {
        statusCode: 200,
        body: {
          ...sampleProfile,
          picture: 'https://example.com/broken.jpg'
        }
      }).as('getProfileBroken');

      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@getProfileBroken');

      // Trigger image error
      cy.get('.avatar-image').then($img => {
        ($img[0] as HTMLImageElement).dispatchEvent(new Event('error'));
      });

      // Should display initials fallback
      cy.get('.avatar-fallback').should('contain', 'JD');
    });

    it('should handle profile load error', () => {
      cy.intercept('GET', `/api/User/${sampleUser.id}`, {
        statusCode: 500,
        body: { message: 'Server error' }
      }).as('getProfileError');

      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@getProfileError');

      // Should display error message
      cy.get('.profile-error').should('exist');
    });

    it('should display correct role label', () => {
      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@getProfile');

      // Should display role with translation
      cy.get('.profile-role').should('exist');
      cy.get('.role-admin').should('exist'); // Admin role class
    });
  });

  describe('Profile Actions', () => {
    it('should navigate back when back button is clicked', () => {
      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@getProfile');

      // Click back button
      cy.contains('button', /back/i).click();

      // Should navigate back (either to previous page or home)
      cy.url().should('not.include', basePath);
    });

    it('should logout when logout button is clicked', () => {
      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@getProfile');

      // Click logout button
      cy.contains('button', /logout/i).click();

      // Should navigate to login page (after logout, users are redirected to login)
      cy.url().should('include', '/login');
    });

    it('should navigate to profile update page', () => {
      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@getProfile');

      // Click edit button
      cy.get('.data-rights-actions button').contains(/edit/i).click();

      // Should navigate to update page
      cy.url().should('include', '/profile/update');
    });

    it('should download profile data as PDF', () => {
      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@getProfile');

      // Click download button
      cy.get('.data-rights-actions button').contains(/download/i).click();

      // PDF download is triggered (hard to test actual PDF generation in E2E)
      // We verify the button is clickable and no errors occur
      cy.contains(sampleUser.name).should('exist');
    });
  });

  describe('Profile Deletion Operations', () => {
    it('should delete profile picture', () => {
      cy.intercept('DELETE', `/api/User/${sampleUser.id}/picture`, {
        statusCode: 200,
        body: { message: 'Picture deleted successfully' }
      }).as('deletePicture');

      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@getProfile');

      // Stub window.confirm to return true
      cy.window().then(win => {
        cy.stub(win, 'confirm').returns(true);
      });

      // Click delete picture button
      cy.get('.danger-zone button').contains(/delete.*picture/i).click();

      cy.wait('@deletePicture');

      // Should reload page after deletion
      // (In real scenario, page reloads)
    });

    it('should cancel delete picture when user cancels confirmation', () => {
      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@getProfile');

      // Stub window.confirm to return false
      cy.window().then(win => {
        cy.stub(win, 'confirm').returns(false);
      });

      // Click delete picture button
      cy.get('.danger-zone button').contains(/delete.*picture/i).click();

      // Should not make API call (confirmation was cancelled)
      cy.wait(500);
      cy.get('.profile-name').should('exist');
    });

    it('should delete user name', () => {
      cy.intercept('DELETE', `/api/User/${sampleUser.id}/name`, {
        statusCode: 200,
        body: { message: 'Name deleted successfully' }
      }).as('deleteName');

      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@getProfile');

      // Stub window.confirm to return true
      cy.window().then(win => {
        cy.stub(win, 'confirm').returns(true);
      });

      // Click delete name button
      cy.get('.danger-zone button').contains(/delete.*name/i).click();

      cy.wait('@deleteName');

      // Should reload page after deletion
    });

    it('should delete entire account', () => {
      cy.intercept('DELETE', `/api/User/${sampleUser.id}`, {
        statusCode: 200,
        body: { message: 'Account deleted successfully' }
      }).as('deleteAccount');

      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@getProfile');

      // Stub window.confirm to return true
      cy.window().then(win => {
        cy.stub(win, 'confirm').returns(true);
      });

      // Click delete account button
      cy.get('.danger-zone button').contains(/delete.*account/i).click();

      cy.wait('@deleteAccount');

      // Should reload page after deletion
    });

    it('should handle delete picture error', () => {
      cy.intercept('DELETE', `/api/User/${sampleUser.id}/picture`, {
        statusCode: 500,
        body: { message: 'Failed to delete picture' }
      }).as('deletePictureError');

      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@getProfile');

      // Stub window.confirm to return true
      cy.window().then(win => {
        cy.stub(win, 'confirm').returns(true);
      });

      // Click delete picture button
      cy.get('.danger-zone button').contains(/delete.*picture/i).click();

      cy.wait('@deletePictureError');

      // Error notification should be shown
      // Profile should still be displayed
      cy.get('.profile-name').should('exist');
    });

    it('should not show delete picture button when no picture exists', () => {
      cy.intercept('GET', `/api/User/${sampleUser.id}`, {
        statusCode: 200,
        body: {
          ...sampleProfile,
          picture: null
        }
      }).as('getProfileNoPicture');

      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@getProfileNoPicture');

      // Delete picture button should not exist
      cy.get('.danger-zone button').contains(/delete.*picture/i).should('not.exist');
    });

    it('should not show delete name button when no name exists', () => {
      cy.intercept('GET', `/api/User/${sampleUser.id}`, {
        statusCode: 200,
        body: {
          ...sampleProfile,
          name: ''
        }
      }).as('getProfileNoName');

      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@getProfileNoName');

      // Delete name button should not exist
      cy.get('.danger-zone button').contains(/delete.*name/i).should('not.exist');
    });
  });

  describe('Profile Update', () => {
    const updatePath = `/profile/update/${sampleUser.id}`;

    beforeEach(() => {
      // Stub getUserById for update page
      cy.intercept('GET', `/api/User/${sampleUser.id}`, {
        statusCode: 200,
        body: sampleProfile
      }).as('getProfileForUpdate');
    });

    it('should load profile update page', () => {
      cy.visit(updatePath);
      cy.wait('@getMe');
      cy.wait('@getProfileForUpdate');

      // Should display form with profile data
      cy.get('input[formControlName="name"]').should('have.value', sampleUser.name);
      cy.get('input[formControlName="email"]').should('have.value', sampleUser.email);
      cy.get('input[formControlName="email"]').should('be.disabled');
      cy.get('input[formControlName="role"]').should('be.disabled');
    });

    it('should update user name successfully', () => {
      const newName = 'Jane Doe Updated';

      cy.intercept('PUT', `/api/User/${sampleUser.id}`, {
        statusCode: 200,
        body: { message: 'Name updated successfully' }
      }).as('updateName');

      cy.visit(updatePath);
      cy.wait('@getMe');
      cy.wait('@getProfileForUpdate');

      // Clear and type new name
      cy.get('input[formControlName="name"]').clear().type(newName);

      // Click save button
      cy.contains('button', /save/i).click();

      cy.wait('@updateName');

      // Should navigate back to profile page
      cy.url().should('include', '/profile');
      cy.url().should('not.include', '/update');
    });

    it('should show validation error when name is empty', () => {
      cy.visit(updatePath);
      cy.wait('@getMe');
      cy.wait('@getProfileForUpdate');

      // Clear name field
      cy.get('input[formControlName="name"]').clear();

      // Try to save
      cy.contains('button', /save/i).click();

      // Should not make API call and should show validation error
      // Form should be invalid
      cy.get('input[formControlName="name"]').should('have.class', 'ng-invalid');
    });

    it('should cancel update and navigate back', () => {
      cy.visit(updatePath);
      cy.wait('@getMe');
      cy.wait('@getProfileForUpdate');

      // Click cancel button
      cy.contains('button', /cancel/i).click();

      // Should navigate back to profile page
      cy.url().should('include', '/profile');
      cy.url().should('not.include', '/update');
    });

    it('should handle update error', () => {
      cy.intercept('PUT', `/api/User/${sampleUser.id}`, {
        statusCode: 500,
        body: { message: 'Failed to update name' }
      }).as('updateNameError');

      cy.visit(updatePath);
      cy.wait('@getMe');
      cy.wait('@getProfileForUpdate');

      // Type new name
      cy.get('input[formControlName="name"]').clear().type('New Name');

      // Click save button
      cy.contains('button', /save/i).click();

      cy.wait('@updateNameError');

      // Should remain on update page and show error
      cy.url().should('include', '/update');
      cy.get('input[formControlName="name"]').should('exist');
    });

    it('should display profile picture in update form', () => {
      cy.visit(updatePath);
      cy.wait('@getMe');
      cy.wait('@getProfileForUpdate');

      // Should display profile picture or initials
      cy.get('.avatar-wrapper').should('exist');
    });

    it('should handle image error in update form', () => {
      cy.intercept('GET', `/api/User/${sampleUser.id}`, {
        statusCode: 200,
        body: {
          ...sampleProfile,
          picture: 'https://example.com/broken.jpg'
        }
      }).as('getProfileBrokenUpdate');

      cy.visit(updatePath);
      cy.wait('@getMe');
      cy.wait('@getProfileBrokenUpdate');

      // Trigger image error
      cy.get('.avatar-image').then($img => {
        if ($img.length > 0) {
          ($img[0] as HTMLImageElement).dispatchEvent(new Event('error'));
        }
      });

      // Should display initials fallback
      cy.get('.avatar-fallback').should('contain', 'JD');
    });

    it('should validate name max length', () => {
      cy.visit(updatePath);
      cy.wait('@getMe');
      cy.wait('@getProfileForUpdate');

      // Type name longer than max length (100 characters)
      const longName = 'A'.repeat(101);
      cy.get('input[formControlName="name"]').clear().type(longName);

      // Try to save
      cy.contains('button', /save/i).click();

      // Form should be invalid
      cy.get('input[formControlName="name"]').should('have.class', 'ng-invalid');
    });

    it('should handle profile load error in update page', () => {
      cy.intercept('GET', `/api/User/${sampleUser.id}`, {
        statusCode: 500,
        body: { message: 'Server error' }
      }).as('getProfileErrorUpdate');

      cy.visit(updatePath);
      cy.wait('@getMe');
      cy.wait('@getProfileErrorUpdate');

      // Should handle error gracefully
      // The page section should exist even if profile fails to load
      cy.get('.profile-update-page').should('exist');
    });
  });

  describe('Different User Roles', () => {
    const roles = [
      { role: 'Admin', key: 'ADMIN', cls: 'role-admin' },
      { role: 'PortAuthority', key: 'PORT_AUTHORITY', cls: 'role-port-authority' },
      { role: 'ShippingAgentRepresentative', key: 'SHIPPING_AGENT_REPRESENTATIVE', cls: 'role-shipping-agent' },
      { role: 'LogisticsOperator', key: 'LOGISTICS_OPERATOR', cls: 'role-logistics-operator' }
    ];

    roles.forEach(({ role, cls }) => {
      it(`should display correct role styling for ${role}`, () => {
        cy.intercept('GET', '/api/me', {
          statusCode: 200,
          body: { ...sampleUser, role }
        }).as('getMeRole');

        cy.intercept('GET', `/api/User/${sampleUser.id}`, {
          statusCode: 200,
          body: { ...sampleProfile, role }
        }).as('getProfileRole');

        cy.visit(basePath);
        cy.wait('@getMeRole');
        cy.wait('@getProfileRole');

        // Should display role with correct CSS class
        cy.get(`.${cls}`).should('exist');
      });
    });
  });

  describe('Data Rights Section', () => {
    it('should display data rights section', () => {
      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@getProfile');

      // Should display data rights section
      cy.contains('h4', /your data and rights/i).should('exist');
      cy.get('.data-rights-description').should('exist');
    });

    it('should display danger zone section', () => {
      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@getProfile');

      // Should display danger zone
      cy.get('.danger-zone').should('exist');
      cy.get('.danger-zone-title').should('exist');
    });
  });

  describe('Profile Without User', () => {
    it('should handle missing user data', () => {
      cy.intercept('GET', '/api/me', {
        statusCode: 401,
        body: { message: 'Unauthorized' }
      }).as('getMeUnauthorized');

      cy.visit(basePath);
      cy.wait('@getMeUnauthorized');

      // Should redirect to login or show appropriate state
      // The profile section should not be visible without user
      cy.get('.profile-page').should('not.exist');
    });
  });
});

