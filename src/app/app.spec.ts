import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { App } from './app';

describe('LandingOS demo workflows', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({ imports:[App], providers:[provideHttpClient()] }).compileComponents();
  });

  it('starts with the required Mikindani coordination gaps', () => {
    const app = TestBed.createComponent(App).componentInstance;
    const mikindani = app.events()[0];
    expect(app.remain(mikindani)).toBe(40);
    expect(app.resourceGap(mikindani,'ice')).toBe(20);
    expect(app.resourceGap(mikindani,'storage')).toBe(20);
    expect(app.urgent()).toBe(2);
  });

  it('registers catches and persists them to local storage', () => {
    const app = TestBed.createComponent(App).componentInstance;
    app.species.set('Snapper');
    app.fisher.set('Demo Fisher');
    app.amount.set(30);
    app.addEvent();
    expect(app.events()[0].species).toBe('Snapper');
    expect(app.events()[0].kg).toBe(30);
    expect(JSON.parse(localStorage.getItem('landingos-demo-v1')!).events[0].fisher).toBe('Demo Fisher');
  });

  it('caps reservations at remaining catch and updates unallocated inventory', () => {
    const app = TestBed.createComponent(App).componentInstance;
    const event = app.events()[0];
    app.amount.set(999);
    app.reserve(event);
    expect(app.reserved(event.id)).toBe(120);
    expect(app.remain(event)).toBe(0);
  });

  it('confirms and cancels buyer reservations without losing catch quantity', () => {
    const app = TestBed.createComponent(App).componentInstance;
    const pending = app.reservations().find((reservation) => reservation.status === 'Pending')!;
    const before = app.remain(app.events().find((event) => event.id === pending.eventId)!);
    app.setReservationStatus(pending,'Confirmed');
    expect(app.reserved(pending.eventId)).toBe(32);
    app.setReservationStatus(app.reservations().find((reservation) => reservation.eventId === pending.eventId)!,'Cancelled');
    expect(app.remain(app.events().find((event) => event.id === pending.eventId)!)).toBe(before+32);
  });

  it('approves resources across suppliers and clears local gaps', () => {
    const app = TestBed.createComponent(App).componentInstance;
    const event = app.events()[0];
    app.allocate('ice',event);
    app.allocate('storage',event);
    const updated = app.events()[0];
    expect(updated.iceAllocated).toBe(40);
    expect(updated.storageAllocated).toBe(40);
    expect(app.resourceGap(updated,'ice')).toBe(0);
    expect(app.resourceGap(updated,'storage')).toBe(0);
    expect(app.preservedCatch()).toBe(40);
  });

  it('renders the LandingOS dashboard heading', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('h1')?.textContent).toContain('Good morning, James');
  });
});
