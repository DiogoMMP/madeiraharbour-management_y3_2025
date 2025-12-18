import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { UsersService } from './users.service';
import { UserDTO, CreateUserRequest } from '../../features/admin/data/users.model';

/**
 * Integration tests for UsersService using HttpTestingController
 */
describe('UsersService', () => {
  let service: UsersService;
  let httpMock: HttpTestingController;

  /**
   * Setup TestBed and inject service and HttpTestingController before each test.
   */
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [UsersService]
    });

    service = TestBed.inject(UsersService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  /**
   * Verify no outstanding HTTP requests after each test.
   */
  afterEach(() => {
    httpMock.verify();
  });

  /**
   * getAll() should GET /api/User and return list
   */
  it('getAll() should GET /api/User and return list', done => {
    const mock: UserDTO[] = [
      { userId: 'u1', email: 'user@test.com', name: 'Test User', role: 'Admin', status: 'Active', isActive: true } as UserDTO
    ];

    service.getAll().subscribe(res => {
      expect(res).toEqual(mock);
      done();
    });

    const req = httpMock.expectOne('/api/User');
    expect(req.request.method).toBe('GET');
    req.flush(mock);
  });

  /**
   * createUser() should POST to /api/User/create-user with body and return created user
   */
  it('createUser() should POST to /api/User/create-user with body and return created user', done => {
    const payload: CreateUserRequest = { name: 'New User', email: 'new@test.com' };
    const returned = { id: 'u2', name: 'New User', role: 'Pending', isActive: false, locale: null };

    service.createUser(payload).subscribe(res => {
      expect(res).toEqual(returned);
      done();
    });

    const req = httpMock.expectOne('/api/User/create-user');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    req.flush(returned);
  });

  /**
   * getUserById() should GET /api/User/{encodedId}
   */
  it('getUserById() should GET /api/User/{encodedId}', done => {
    const id = 'user@test.com';
    const encoded = encodeURIComponent(id);
    const mock: UserDTO = { userId: 'u123', email: 'user@test.com', name: 'User', role: 'User', status: 'Active', isActive: true } as UserDTO;

    service.getUserById(id).subscribe(res => {
      expect(res).toEqual(mock);
      done();
    });

    const req = httpMock.expectOne(`/api/User/${encoded}`);
    expect(req.request.method).toBe('GET');
    req.flush(mock);
  });

  /**
   * addRole() should PUT to /api/User/{userId}/add-role with role as JSON body
   */
  it('addRole() should PUT to /api/User/{userId}/add-role with role as JSON body', done => {
    const userId = 'u123';
    const role = 'Admin';
    const encoded = encodeURIComponent(userId);
    const mock: UserDTO = { userId: userId, email: 'user@test.com', name: 'User', role: role, status: 'Active', isActive: true } as UserDTO;

    service.addRole(userId, role).subscribe(res => {
      expect(res).toEqual(mock);
      done();
    });

    const req = httpMock.expectOne(`/api/User/${encoded}/add-role`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toBe(JSON.stringify(role));
    expect(req.request.headers.get('Content-Type')).toBe('application/json');
    req.flush(mock);
  });

});

