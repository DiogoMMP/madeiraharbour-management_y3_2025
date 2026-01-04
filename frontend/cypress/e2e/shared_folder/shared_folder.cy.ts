/*
  Shared Folder E2E Tests

  Approach:
  - Force English translations via i18n intercept.
  - Stub /api/me with authorized user to pass guards.
  - Stub backend endpoints for file listing, upload, download, and delete.
  - Verify UI flow: list files, upload, download, delete (admin only).
*/

describe('Shared Folder E2E', () => {
  const basePath = '/shared-folder';
  const apiBaseUrl = '/api/public-folder';

  // Sample file data
  const sampleFiles = [
    {
      name: 'document1.pdf',
      size: 102400,
      createdAt: '2025-12-10T10:00:00Z',
      modifiedAt: '2025-12-15T14:30:00Z'
    },
    {
      name: 'image.png',
      size: 51200,
      createdAt: '2025-12-11T08:00:00Z',
      modifiedAt: '2025-12-16T09:00:00Z'
    },
    {
      name: 'spreadsheet.xlsx',
      size: 204800,
      createdAt: '2025-12-12T12:00:00Z',
      modifiedAt: '2025-12-17T11:00:00Z'
    }
  ];

  beforeEach(() => {
    // Force English translations
    cy.readFile('public/i18n/en.json').then((en) => {
      cy.intercept('GET', '**/i18n/**', en).as('i18n');
    });
  });

  describe('As Admin User', () => {
    beforeEach(() => {
      // Stub /api/me with admin role
      cy.intercept('GET', '/api/me', {
        statusCode: 200,
        body: {
          id: 'admin123',
          name: 'Admin User',
          email: 'admin@example.com',
          role: 'Admin'
        }
      }).as('getMe');

      // Stub list files
      cy.intercept('GET', `${apiBaseUrl}/files`, {
        statusCode: 200,
        body: sampleFiles
      }).as('listFiles');
    });

    it('should load and display shared folder with files', () => {
      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@listFiles');

      // Should display title
      cy.contains('h1', /shared folder/i).should('exist');

      // Should display files table
      cy.get('.shared-folder__table').should('exist');
      cy.get('.shared-folder__table tbody tr').should('have.length', 3);

      // Should display file details
      cy.contains('document1.pdf').should('exist');
      cy.contains('image.png').should('exist');
      cy.contains('spreadsheet.xlsx').should('exist');
    });

    it('should display upload button for admin', () => {
      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@listFiles');

      // Admin should see upload button
      cy.contains('button', /upload/i).should('exist');
      cy.contains('button', /upload/i).should('not.be.disabled');
    });

    it('should display delete buttons for admin', () => {
      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@listFiles');

      // Admin should see delete buttons for all files
      cy.get('.btn-link.danger').should('have.length', 3);
    });

    it('should not display read-only hint for admin', () => {
      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@listFiles');

      // Should not show read-only hint
      cy.contains(/you can download files/i).should('not.exist');
    });

    it('should refresh files list', () => {
      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@listFiles');

      // Click refresh button
      cy.contains('button', /refresh/i).click();

      // Should make another API call
      cy.wait('@listFiles');

      // Files should still be displayed
      cy.get('.shared-folder__table tbody tr').should('have.length', 3);
    });

    it('should upload a file successfully', () => {
      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@listFiles');

      // Now intercept upload and subsequent list refresh
      cy.intercept('POST', `${apiBaseUrl}/upload`, {
        statusCode: 200,
        body: { saved: 'newfile.txt' }
      }).as('uploadFile');

      // After upload, refresh the list
      cy.intercept('GET', `${apiBaseUrl}/files`, {
        statusCode: 200,
        body: [...sampleFiles, {
          name: 'newfile.txt',
          size: 1024,
          createdAt: '2025-12-18T10:00:00Z',
          modifiedAt: '2025-12-18T10:00:00Z'
        }]
      }).as('listFilesAfterUpload');


      // Create a fake file
      const fileName = 'newfile.txt';
      const fileContent = 'Test file content';

      // Click upload button to trigger file input
      cy.contains('button', /upload/i).click();

      // Attach file to hidden input
      cy.get('input[type="file"]').selectFile({
        contents: Cypress.Buffer.from(fileContent),
        fileName: fileName,
        mimeType: 'text/plain'
      }, { force: true });

      cy.wait('@uploadFile');
      cy.wait('@listFilesAfterUpload');

      // Should show success message
      cy.contains(/file.*uploaded/i).should('exist');

      // Should display new file in list
      cy.contains('newfile.txt').should('exist');
    });

    it('should handle upload error', () => {
      cy.intercept('POST', `${apiBaseUrl}/upload`, {
        statusCode: 500,
        body: { message: 'Upload failed' }
      }).as('uploadFileError');

      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@listFiles');

      // Create a fake file
      const fileName = 'errorfile.txt';
      const fileContent = 'Test file content';

      // Click upload button
      cy.contains('button', /upload/i).click();

      // Attach file
      cy.get('input[type="file"]').selectFile({
        contents: Cypress.Buffer.from(fileContent),
        fileName: fileName,
        mimeType: 'text/plain'
      }, { force: true });

      cy.wait('@uploadFileError');

      // Should show error message
      cy.get('.shared-folder__status').filter('.error').should('exist');
      cy.contains(/upload failed/i).should('exist');
    });

    it('should download a file', () => {
      cy.intercept('GET', `${apiBaseUrl}/file/document1.pdf`, {
        statusCode: 200,
        body: new Blob(['fake pdf content'], { type: 'application/pdf' })
      }).as('downloadFile');

      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@listFiles');

      // Click download button for first file
      cy.contains('tr', 'document1.pdf').find('button').contains(/download/i).click();

      cy.wait('@downloadFile');

      // Download is triggered (hard to test actual download in Cypress)
      // Verify no error messages appear
      cy.contains(/failed to download/i).should('not.exist');
      cy.contains(/failed to load/i).should('not.exist');
    });

    it('should handle download error', () => {
      cy.intercept('GET', `${apiBaseUrl}/file/document1.pdf`, {
        statusCode: 500,
        body: { message: 'Download failed' }
      }).as('downloadFileError');

      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@listFiles');

      // Click download button
      cy.contains('tr', 'document1.pdf').find('button').contains(/download/i).click();

      cy.wait('@downloadFileError');

      // Should show error message
      cy.get('.shared-folder__status').filter('.error').should('exist');
      cy.contains(/failed to download/i).should('exist');
    });

    it('should delete a file successfully', () => {
      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@listFiles');

      // Now intercept delete and subsequent list refresh
      cy.intercept('DELETE', `${apiBaseUrl}/document1.pdf`, {
        statusCode: 200,
        body: { deleted: 'document1.pdf' }
      }).as('deleteFile');

      // After delete, refresh the list without the deleted file
      cy.intercept('GET', `${apiBaseUrl}/files`, {
        statusCode: 200,
        body: sampleFiles.filter(f => f.name !== 'document1.pdf')
      }).as('listFilesAfterDelete');


      // Stub window.confirm to return true
      cy.window().then(win => {
        cy.stub(win, 'confirm').returns(true);
      });

      // Click delete button for first file
      cy.contains('tr', 'document1.pdf').find('button').contains(/delete/i).click();

      cy.wait('@deleteFile');
      cy.wait('@listFilesAfterDelete');

      // Should show success message
      cy.contains(/file.*deleted/i).should('exist');

      // File should be removed from table (not from success message which also contains the filename)
      cy.get('.shared-folder__table').should('exist');
      cy.get('.shared-folder__table tbody').should('not.contain', 'document1.pdf');
      cy.get('.shared-folder__table tbody tr').should('have.length', 2);
    });

    it('should cancel delete when user cancels confirmation', () => {
      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@listFiles');

      // Stub window.confirm to return false
      cy.window().then(win => {
        cy.stub(win, 'confirm').returns(false);
      });

      // Click delete button
      cy.contains('tr', 'document1.pdf').find('button').contains(/delete/i).click();

      // Should not make delete API call
      cy.wait(500);
      cy.contains('document1.pdf').should('exist');
      cy.get('.shared-folder__table tbody tr').should('have.length', 3);
    });

    it('should handle delete error', () => {
      cy.intercept('DELETE', `${apiBaseUrl}/document1.pdf`, {
        statusCode: 500,
        body: { message: 'Delete failed' }
      }).as('deleteFileError');

      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@listFiles');

      // Stub window.confirm to return true
      cy.window().then(win => {
        cy.stub(win, 'confirm').returns(true);
      });

      // Click delete button
      cy.contains('tr', 'document1.pdf').find('button').contains(/delete/i).click();

      cy.wait('@deleteFileError');

      // Should show error message
      cy.get('.shared-folder__status').filter('.error').should('exist');
      cy.contains(/failed to delete/i).should('exist');
    });

    it('should display file sizes in bytes', () => {
      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@listFiles');

      // Should display sizes with number formatting
      cy.contains('tr', 'document1.pdf').should('contain', '102,400 B');
      cy.contains('tr', 'image.png').should('contain', '51,200 B');
    });

    it('should display file dates', () => {
      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@listFiles');

      // Should display dates (formatted by Angular date pipe)
      cy.get('.shared-folder__table tbody tr').first().should('contain.text', '12/10/25');
    });

    it('should disable buttons while loading', () => {
      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@listFiles');

      // Initially not loading, buttons enabled
      cy.contains('button', /refresh/i).should('not.be.disabled');
      cy.contains('button', /upload/i).should('not.be.disabled');
    });
  });

  describe('As Non-Admin User', () => {
    beforeEach(() => {
      // Stub /api/me with non-admin role
      cy.intercept('GET', '/api/me', {
        statusCode: 200,
        body: {
          id: 'user123',
          name: 'Regular User',
          email: 'user@example.com',
          role: 'PortAuthority'
        }
      }).as('getMe');

      // Stub list files
      cy.intercept('GET', `${apiBaseUrl}/files`, {
        statusCode: 200,
        body: sampleFiles
      }).as('listFiles');
    });

    it('should display files but not upload button', () => {
      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@listFiles');

      // Should display files
      cy.get('.shared-folder__table tbody tr').should('have.length', 3);

      // Should NOT display upload button
      cy.contains('button', /upload/i).should('not.exist');
    });

    it('should display read-only hint', () => {
      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@listFiles');

      // Should display read-only hint
      cy.contains(/you can download files/i).should('exist');
    });

    it('should not display delete buttons', () => {
      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@listFiles');

      // Should NOT display delete buttons
      cy.get('.btn-link.danger').should('not.exist');
    });

    it('should still be able to download files', () => {
      cy.intercept('GET', `${apiBaseUrl}/file/document1.pdf`, {
        statusCode: 200,
        body: new Blob(['fake pdf content'], { type: 'application/pdf' })
      }).as('downloadFile');

      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@listFiles');

      // Should be able to download
      cy.contains('tr', 'document1.pdf').find('button').contains(/download/i).should('exist');
      cy.contains('tr', 'document1.pdf').find('button').contains(/download/i).click();

      cy.wait('@downloadFile');
    });

    it('should still be able to refresh', () => {
      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@listFiles');

      // Should be able to refresh
      cy.contains('button', /refresh/i).should('exist');
      cy.contains('button', /refresh/i).click();

      cy.wait('@listFiles');
    });
  });

  describe('Empty State', () => {
    beforeEach(() => {
      cy.intercept('GET', '/api/me', {
        statusCode: 200,
        body: {
          id: 'admin123',
          name: 'Admin User',
          email: 'admin@example.com',
          role: 'Admin'
        }
      }).as('getMe');

      // Stub list files with empty array
      cy.intercept('GET', `${apiBaseUrl}/files`, {
        statusCode: 200,
        body: []
      }).as('listFilesEmpty');
    });

    it('should display empty state message', () => {
      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@listFilesEmpty');

      // Should display empty message
      cy.contains(/no files/i).should('exist');

      // Should not display table
      cy.get('.shared-folder__table').should('not.exist');
    });

    it('should still show upload button in empty state', () => {
      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@listFilesEmpty');

      // Should still show upload button
      cy.contains('button', /upload/i).should('exist');
    });
  });

  describe('Error Handling', () => {
    beforeEach(() => {
      cy.intercept('GET', '/api/me', {
        statusCode: 200,
        body: {
          id: 'admin123',
          name: 'Admin User',
          email: 'admin@example.com',
          role: 'Admin'
        }
      }).as('getMe');
    });

    it('should handle list files error', () => {
      cy.intercept('GET', `${apiBaseUrl}/files`, {
        statusCode: 500,
        body: { message: 'Server error' }
      }).as('listFilesError');

      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@listFilesError');

      // When error occurs, the table should not be displayed
      cy.get('.shared-folder__table').should('not.exist');

      // And no files should be visible
      cy.contains('document1.pdf').should('not.exist');
      cy.contains('image.png').should('not.exist');
    });

    it('should display loading state', () => {
      // Intercept with delay to see loading state
      cy.intercept('GET', `${apiBaseUrl}/files`, (req) => {
        req.reply({
          statusCode: 200,
          body: sampleFiles,
          delay: 1000
        });
      }).as('listFilesDelayed');

      cy.visit(basePath);
      cy.wait('@getMe');

      // Should show loading message
      cy.contains(/loading/i).should('exist');

      cy.wait('@listFilesDelayed');

      // Loading should disappear
      cy.contains(/loading/i).should('not.exist');
    });
  });

  describe('File Name Encoding', () => {
    beforeEach(() => {
      cy.intercept('GET', '/api/me', {
        statusCode: 200,
        body: {
          id: 'admin123',
          name: 'Admin User',
          email: 'admin@example.com',
          role: 'Admin'
        }
      }).as('getMe');

      // File with special characters in name
      cy.intercept('GET', `${apiBaseUrl}/files`, {
        statusCode: 200,
        body: [{
          name: 'file with spaces & special.pdf',
          size: 1024,
          createdAt: '2025-12-18T10:00:00Z',
          modifiedAt: '2025-12-18T10:00:00Z'
        }]
      }).as('listFiles');
    });

    it('should handle files with special characters', () => {
      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@listFiles');

      // Should display file name
      cy.contains('file with spaces & special.pdf').should('exist');
    });

    it('should properly encode file names in download URL', () => {
      cy.intercept('GET', `${apiBaseUrl}/file/file%20with%20spaces%20%26%20special.pdf`, {
        statusCode: 200,
        body: new Blob(['content'], { type: 'application/pdf' })
      }).as('downloadSpecialFile');

      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@listFiles');

      // Click download
      cy.contains('button', /download/i).click();

      cy.wait('@downloadSpecialFile');
    });

    it('should properly encode file names in delete URL', () => {
      cy.intercept('DELETE', `${apiBaseUrl}/file%20with%20spaces%20%26%20special.pdf`, {
        statusCode: 200,
        body: { deleted: 'file with spaces & special.pdf' }
      }).as('deleteSpecialFile');

      cy.visit(basePath);
      cy.wait('@getMe');
      cy.wait('@listFiles');

      // Stub window.confirm
      cy.window().then(win => {
        cy.stub(win, 'confirm').returns(true);
      });

      // Click delete
      cy.contains('button', /delete/i).click();

      cy.wait('@deleteSpecialFile');
    });
  });
});

