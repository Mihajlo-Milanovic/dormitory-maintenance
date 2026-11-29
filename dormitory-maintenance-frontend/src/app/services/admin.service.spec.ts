import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminService } from '@services/admin.service';
import { ApiUser } from '@models/api-user.model';

const rawUser: ApiUser = {
  id: 'u1',
  email: 'janitor@dorm.edu',
  name: 'Janitor',
  role: 'janitor',
  roomNumber: '101',
  active: false,
  specializations: [{ category: 'plumbing' }, { category: 'electrical' }],
  createdAt: '2026-11-28T00:00:00Z',
};

describe('AdminService', () => {
  let service: AdminService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AdminService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('posts CSV to the backend import endpoint with the DTO key', () => {
    const receive = vi.fn();
    service.importUsersCsv('name,email,role\nA,a@b.com,student').subscribe(receive);
    const req = http.expectOne('/api/v1/users/import');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ csvData: 'name,email,role\nA,a@b.com,student' });
    const result = { imported: 1, errors: [] };
    req.flush(result);
    expect(receive).toHaveBeenCalledExactlyOnceWith(result);
  });

  it('maps backend active/specializations fields on getUsers', () => {
    const receive = vi.fn();
    service.getUsers().subscribe(receive);
    http.expectOne('/api/v1/users').flush([rawUser]);
    expect(receive).toHaveBeenCalledExactlyOnceWith([
      {
        id: 'u1',
        email: 'janitor@dorm.edu',
        name: 'Janitor',
        role: 'janitor',
        specializations: ['plumbing', 'electrical'],
        // Kept for the users table until it renders the full list.
        specialization: 'plumbing',
        isActive: false,
        activatedAt: null,
        createdAt: '2026-11-28T00:00:00Z',
      },
    ]);
  });

  it('sends backend field names when creating a user', () => {
    const receive = vi.fn();
    service
      .createUser({
        name: 'Janitor',
        email: 'janitor@dorm.edu',
        role: 'janitor',
        specializations: ['plumbing', 'electrical'],
      })
      .subscribe(receive);
    const req = http.expectOne('/api/v1/users');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      name: 'Janitor',
      email: 'janitor@dorm.edu',
      role: 'janitor',
      specializations: ['plumbing', 'electrical'],
    });
    req.flush(rawUser);
    expect(receive).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ isActive: false }));
  });

  it('sends active instead of isActive when updating a user', () => {
    const receive = vi.fn();
    service.updateUser('u1', { isActive: true }).subscribe(receive);
    const req = http.expectOne('/api/v1/users/u1');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ active: true });
    expect(req.request.body).not.toHaveProperty('isActive');
    req.flush({ ...rawUser, active: true });
    expect(receive).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ isActive: true }));
  });

  it('reports whether the activation email was sent on create', () => {
    const receive = vi.fn();
    service.createUserWithInvite({ name: 'Student', email: 'a@b.com', role: 'student' }).subscribe(receive);
    const req = http.expectOne('/api/v1/users');
    req.flush({ ...rawUser, emailSent: false });
    expect(receive).toHaveBeenCalledExactlyOnceWith({
      user: expect.objectContaining({ id: 'u1' }),
      emailSent: false,
    });
  });

  it('posts to the invite endpoint when resending an activation email', () => {
    const receive = vi.fn();
    service.resendActivationEmail('u1').subscribe(receive);
    const req = http.expectOne('/api/v1/users/u1/invite');
    expect(req.request.method).toBe('POST');
    req.flush({ message: 'Activation email sent', emailSent: true, user: { id: 'u1', email: 'a@b.com' } });
    expect(receive).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ emailSent: true }),
    );
  });
});
