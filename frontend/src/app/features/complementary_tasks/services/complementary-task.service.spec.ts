import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';

import { ComplementaryTaskService } from './complementary-task.service';
import { environment } from '../../../../environments/environment';

describe('ComplementaryTaskService', () => {
  let service: ComplementaryTaskService;
  let httpMock: HttpTestingController;

  const apiUrl = `${environment.oemApiBaseUrl}/complementary-tasks`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [ComplementaryTaskService]
    });

    service = TestBed.inject(ComplementaryTaskService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('createTask should POST /complementary-tasks with credentials', () => {
    const dto: any = { taskCategoryId: 'CAT-1', vveId: 'VVE-1', createdBy: 'u', assignedStaff: ['S1'], startTime: '2026-01-03T10:00:00Z', endTime: '2026-01-03T11:00:00Z', executionMode: 'Parallel' };

    service.createTask(dto).subscribe(res => expect(res).toEqual({ ok: true }));

    const req = httpMock.expectOne(apiUrl);
    expect(req.request.method).toBe('POST');
    expect(req.request.withCredentials).toBeTrue();
    expect(req.request.body).toEqual(dto);
    req.flush({ ok: true });
  });

  it('getAllTasks should GET /complementary-tasks with optional query params', () => {
    service.getAllTasks({ status: 'Completed', vveId: 'VVE-1', categoryId: 'CAT-1' }).subscribe();

    const req = httpMock.expectOne(r => r.url === apiUrl);
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBeTrue();
    expect(req.request.params.get('status')).toBe('Completed');
    expect(req.request.params.get('vveId')).toBe('VVE-1');
    expect(req.request.params.get('categoryId')).toBe('CAT-1');
    req.flush({ data: [] });
  });

  it('getTaskById should GET /complementary-tasks/:id with credentials', () => {
    service.getTaskById('TR-1').subscribe();

    const req = httpMock.expectOne(`${apiUrl}/TR-1`);
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBeTrue();
    req.flush({ data: { taskRecordId: 'TR-1' } });
  });

  it('getTasksByVVE should GET /complementary-tasks/vve/:vveId', () => {
    service.getTasksByVVE('VVE-1').subscribe();

    const req = httpMock.expectOne(`${apiUrl}/vve/VVE-1`);
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBeTrue();
    req.flush({ data: [] });
  });

  it('getTasksByCategory should GET /complementary-tasks/category/:categoryId', () => {
    service.getTasksByCategory('CAT-1').subscribe();

    const req = httpMock.expectOne(`${apiUrl}/category/CAT-1`);
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBeTrue();
    req.flush({ data: [] });
  });

  it('getActiveBlockingTasks should GET /complementary-tasks/blocking/active and pass vveId when provided', () => {
    service.getActiveBlockingTasks('VVE-1').subscribe();

    const req = httpMock.expectOne(r => r.url === `${apiUrl}/blocking/active`);
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBeTrue();
    expect(req.request.params.get('vveId')).toBe('VVE-1');
    req.flush({ data: [] });
  });

  it('updateTask should PUT /complementary-tasks/:id with credentials', () => {
    const dto: any = { assignedStaff: ['S1'], notes: 'n', startTime: '2026-01-03T10:00:00Z', endTime: '2026-01-03T11:00:00Z' };
    service.updateTask('TR-1', dto).subscribe();

    const req = httpMock.expectOne(`${apiUrl}/TR-1`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.withCredentials).toBeTrue();
    expect(req.request.body).toEqual(dto);
    req.flush({ ok: true });
  });

  it('updateTaskStatus should PATCH /complementary-tasks/:id/status with credentials', () => {
    const dto: any = { status: 'Completed', endTime: '2026-01-03T11:00:00Z' };

    service.updateTaskStatus('TR-1', dto).subscribe();

    const req = httpMock.expectOne(`${apiUrl}/TR-1/status`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.withCredentials).toBeTrue();
    expect(req.request.body).toEqual(dto);
    req.flush({ ok: true });
  });

  it('cancelTask should POST /complementary-tasks/:id/cancel with empty body', () => {
    service.cancelTask('TR-1').subscribe();

    const req = httpMock.expectOne(`${apiUrl}/TR-1/cancel`);
    expect(req.request.method).toBe('POST');
    expect(req.request.withCredentials).toBeTrue();
    expect(req.request.body).toEqual({});
    req.flush({ ok: true });
  });

  it('deleteTask should DELETE /complementary-tasks/:id with credentials', () => {
    service.deleteTask('TR-1').subscribe();

    const req = httpMock.expectOne(`${apiUrl}/TR-1`);
    expect(req.request.method).toBe('DELETE');
    expect(req.request.withCredentials).toBeTrue();
    req.flush({ ok: true });
  });
});

