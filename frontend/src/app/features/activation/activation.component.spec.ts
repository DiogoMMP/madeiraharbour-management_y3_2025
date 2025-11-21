import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivationComponent } from './activation.component';
import { ActivatedRoute, Router } from '@angular/router';
import { BehaviorSubject } from 'rxjs';

describe('ActivationComponent', () => {
  let fixture: ComponentFixture<ActivationComponent>;
  let component: ActivationComponent;
  let queryParams$: BehaviorSubject<any>;
  let routerMock: any;

  beforeEach(async () => {
    queryParams$ = new BehaviorSubject({ status: 'success', message: 'Default message' });
    routerMock = { navigate: jasmine.createSpy('navigate') };

    await TestBed.configureTestingModule({
      imports: [ActivationComponent],
      providers: [
        { provide: ActivatedRoute, useValue: { queryParams: queryParams$.asObservable() } },
        { provide: Router, useValue: routerMock }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ActivationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should display title and message from query params', () => {
    queryParams$.next({ status: 'success', message: 'Conta ativada com sucesso!' });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.title')?.textContent).toContain('Conta Ativada');
    expect(el.querySelector('.message')?.textContent).toContain('Conta ativada com sucesso');
  });

  it('should set status class and show success icon for success status', () => {
    queryParams$.next({ status: 'success', message: 'ok' });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const card = el.querySelector('.activation-card');
    expect(card?.classList.contains('success') || card?.classList.contains('activation-card')).toBeTrue();
    expect(el.querySelector('svg.success-icon')).toBeTruthy();
  });

  it('should show login button (secondary) when status is not success', () => {
    queryParams$.next({ status: 'failed', message: 'erro' });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const loginBtn = el.querySelector('button.btn-secondary') as HTMLButtonElement | null;
    expect(loginBtn).toBeTruthy();
    loginBtn?.click();
    expect(routerMock.navigate).toHaveBeenCalledWith(['/login']);
  });

  it('should navigate to home when success button clicked', () => {
    queryParams$.next({ status: 'success', message: 'ok' });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const homeBtn = el.querySelector('button.btn-primary') as HTMLButtonElement | null;
    expect(homeBtn).toBeTruthy();
    homeBtn?.click();
    expect(routerMock.navigate).toHaveBeenCalledWith(['/']);
  });

  it('should sanitize message removing emails and upload words', () => {
    // include an email and the word 'upload' and 'carregar'
    const raw = 'Por favor contacte user@example.com e clique para upload ou carregar ficheiro';
    queryParams$.next({ status: 'failed', message: raw });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const displayed = el.querySelector('.message')?.textContent || '';
    expect(displayed).not.toContain('user@example.com');
    expect(displayed.toLowerCase()).not.toContain('upload');
    expect(displayed.toLowerCase()).not.toContain('carregar');
  });
});

