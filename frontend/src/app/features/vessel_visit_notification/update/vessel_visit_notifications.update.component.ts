import { Component, OnInit, ChangeDetectorRef, signal, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators, FormGroup, FormArray } from '@angular/forms';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { VesselVisitNotificationsService } from '../data/vessel_visit_notifications.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { VesselsService } from '../../vessels/data/vessels.service';
import { VesselDTO } from '../../vessels/data/vessels.model';
import { SimpleDateDTO, ContainerDTO, CrewMemberDTO } from '../data/vessel_visit_notifications.model';
import { firstValueFrom } from 'rxjs';

@Component({
  selector: 'app-vvn-update-full',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './vessel_visit_notifications.update.component.html'
})
export class VesselVisitNotificationsUpdateComponent implements OnInit {
  form!: FormGroup;
  newContainerForm!: FormGroup;
  newCrewMemberForm!: FormGroup;
  formSubmitted = false;
  private _submitting = false;
  errorMessage: string | null = null;

  // store originals to prevent disabled controls from being used to change identifiers
  private _originalVesselIMO: string | null = null;
  private _originalRepresentativeId: string | null = null;

  // modal flags (used by template popups)
  showContainerModal = false;
  showCrewModal = false;

  vesselsLoading = false;
  vesselsError: string | null = null;
  vesselsOptions: VesselDTO[] = [];

  private fb = inject(FormBuilder);
  private vvnService = inject(VesselVisitNotificationsService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  public t = inject(TranslationService);
  private notification = inject(NotificationService);
  private vesselsService = inject(VesselsService);
  private cdr = inject(ChangeDetectorRef);

  id = computed(() => this.route.snapshot.paramMap.get('id'));

  // Signal to track representative display ID
  representativeDisplayId = signal<string>('');

  ngOnInit(): void {
    void this.t.load(this.t.currentLang()).then(() => { try { this.cdr.detectChanges(); } catch {} });

    this.form = this.fb.group({
      vvnId: [''],
      vesselIMO: ['', [Validators.required]],
      shippingAgentRepresentative: ['', [Validators.required]],
      cargoManifest: this.fb.group({ loading: [false], unloading: [false], containers: this.fb.array([]) }),
      crewMembers: this.fb.array([]),
      dateArrival: ['', [Validators.required]],
      dateDeparture: ['', [Validators.required]]
    });

    this.newContainerForm = this.fb.group({
      containerId: ['', Validators.required],
      cargoTeu: [null, [Validators.required, Validators.min(1)]],
      cargoType: ['', Validators.required],
      description: ['', Validators.required],
      row: [null, [Validators.required, Validators.min(1)]],
      bay: [null, [Validators.required, Validators.min(1)]],
      tier: [null, [Validators.required, Validators.min(1)]],
      sizeTeu: [null, [Validators.required, Validators.min(1)]]
    });

    this.newCrewMemberForm = this.fb.group({
      citizenId: ['', [Validators.required, Validators.pattern(/^\d{8}$/)]],
      nationalityCode: ['', [Validators.required, Validators.pattern(/^[A-Z]{2}$/)]],
      nationalityName: ['', [Validators.required]],
      name: ['', [Validators.required]]
    });

    // load vessel options for display only
    void this.loadVessels();

    const id = this.id();
    if (id) {
      void this.loadItem(id);
    }
  }

  // Modal control methods
  openContainerModal() { this.showContainerModal = true; try { document.body.classList.add('no-scroll'); } catch {} }
  closeContainerModal() { this.showContainerModal = false; try { document.body.classList.remove('no-scroll'); } catch {} }
  openCrewModal() { this.showCrewModal = true; try { document.body.classList.add('no-scroll'); } catch {} }
  closeCrewModal() { this.showCrewModal = false; try { document.body.classList.remove('no-scroll'); } catch {} }

  // navigate back to the VVN list
  cancel() {
    // show cancelled notification then navigate back to the appropriate list
    try { this.notification.info(this.t.translate('VESSEL_VISIT_NOTIFICATIONS.CANCELLED') || 'Operation cancelled'); } catch {}
    const rep = this.getRepresentativeIdFromForm();
    const navExtras: any = { state: { suppressLoadedNotification: true } };
    if (rep) void this.router.navigate(['/vessel-visit-notifications', 'representatives', rep, 'notifications'], navExtras);
    else void this.router.navigate(['/vessel-visit-notifications'], navExtras);
  }

  private getRepresentativeIdFromForm(): string | null {
    // try control value (works even if disabled), then fallback to rawValue
    const ctrlVal = this.form.get('shippingAgentRepresentative')?.value;
    if (ctrlVal && String(ctrlVal).trim().length) return String(ctrlVal).trim();
    try {
      const raw = (this.form.getRawValue ? this.form.getRawValue() : this.form.value) as any;
      const rv = raw?.shippingAgentRepresentative || raw?.shippingAgentRepresentativeId || raw?.shippingAgentRepresentativeId;
      if (rv && String(rv).trim().length) return String(rv).trim();
    } catch {}
    return null;
  }

  /**
   * Helper to extract REP code from a string (e.g., "REP001" from any format)
   */
  private extractRepCode(id: string | null | undefined): string | null {
    if (!id || typeof id !== 'string') return null;

    // If it's already in REPXXX format, return as is
    if (id.match(/^REP\d+$/i)) {
      return id.toUpperCase();
    }

    // If it contains REP followed by digits, extract it
    const repMatch = id.match(/REP\d+/i);
    if (repMatch) {
      return repMatch[0].toUpperCase();
    }

    return null;
  }

  containers(): FormArray { return (this.form.get('cargoManifest') as FormGroup).get('containers') as FormArray; }
  crewMembers(): FormArray { return this.form.get('crewMembers') as FormArray; }

  isVesselSelected(v: VesselDTO | null | undefined) {
    return String(this.form.get('vesselIMO')?.value || '') === String(v?.imo || '');
  }

  selectVessel(v: VesselDTO) {
    // keep readonly behavior: do not change vesselIMO in update
  }

  async loadVessels() {
    this.vesselsLoading = true; this.vesselsError = null;
    try {
      const res = await firstValueFrom(this.vesselsService.getAll());
      this.vesselsOptions = res || [];
    } catch (err) {
      this.vesselsError = this.t.translate('VESSELS.FAILED_LOAD_VESSEL_TYPES') || 'Failed to load vessels';
    } finally { this.vesselsLoading = false; }
  }

  async loadItem(id: string) {
    this._submitting = false;
    this.errorMessage = null;
    try {
      const it = await firstValueFrom(this.vvnService.getById(id));

      // Debug: Check what we get from API
      console.log('[VVN Update] Loaded item:', it);
      console.log('[VVN Update] Representative ID:', it.shippingAgentRepresentativeId);
      console.log('[VVN Update] Representative Code:', it.shippingAgentRepresentativeCode);

      // Extract or use representative code
      const repCode = it.shippingAgentRepresentativeCode || this.extractRepCode(it.shippingAgentRepresentativeId);

      // Set the display ID signal
      this.representativeDisplayId.set(repCode || it.shippingAgentRepresentativeId || '');

      // patch form
      this.form.patchValue({
        vvnId: it.vesselVisitNotificationId ?? id,
        vesselIMO: it.vesselIMO ?? '',
        shippingAgentRepresentative: repCode || it.shippingAgentRepresentativeId || '',
        dateArrival: this.formatDateForInput(it.dateArrival) ?? '',
        dateDeparture: this.formatDateForInput(it.dateDeparture) ?? ''
      });

      // preserve originals so disabled controls cannot modify them in payload
      this._originalVesselIMO = it.vesselIMO ?? null;
      this._originalRepresentativeId = it.shippingAgentRepresentativeId ?? null;

      // clear arrays then populate
      const ca = this.containers(); while (ca.length) ca.removeAt(0);
      const cms = (it.cargoManifest?.containers || []);
      for (const c of cms) {
        this.containers().push(this.fb.group({
          containerId: [c.containerId], cargoTeu: [c.cargoTeu], cargoType: [c.cargoType], description: [c.description], row: [c.row], bay: [c.bay], tier: [c.tier], sizeTeu: [c.sizeTeu]
        }));
      }

      const cmArr = this.crewMembers(); while (cmArr.length) cmArr.removeAt(0);
      for (const m of (it.crewManifest?.crewMembers || [])) {
        this.crewMembers().push(this.fb.group({ citizenId: [m.citizenId], nationalityCode: [m.nationalityCode], nationalityName: [m.nationalityName], name: [m.name] }));
      }

      // Mark vesselIMO and representative readonly by disabling controls
      this.form.get('vesselIMO')?.disable({ onlySelf: true });
      this.form.get('shippingAgentRepresentative')?.disable({ onlySelf: true });

    } catch (err: any) {
      console.error('Failed to load VVN for update', err);
      this.notification.error(this.t.translate('ERRORS.FAILED_LOAD'));
    }
  }

  addCrewMemberInline(member?: any) {
    const m = member || { citizenId: '', nationalityCode: '', nationalityName: '', name: '' };
    const group = this.fb.group({ citizenId: [m.citizenId, [Validators.required, Validators.pattern(/^\d{8}$/)]], nationalityCode: [m.nationalityCode, [Validators.required, Validators.pattern(/^[A-Z]{2}$/)]], nationalityName: [m.nationalityName, Validators.required], name: [m.name, Validators.required] });
    this.crewMembers().push(group);
  }

  addCrewMemberFromPopup() {
    if (this.newCrewMemberForm.invalid) { this.newCrewMemberForm.markAllAsTouched(); this.notification.error(this.t.translate('ERRORS.FILL_REQUIRED')); return; }
    const v = this.newCrewMemberForm.value; v.nationalityCode = (v.nationalityCode || '').toUpperCase(); this.addCrewMemberInline(v); this.newCrewMemberForm.reset();
    // close popup after adding (keep parity with submit implementation)
    this.closeCrewModal();
  }

  removeCrewMember(index: number) { this.crewMembers().removeAt(index); }
  removeContainer(index: number) { this.containers().removeAt(index); }

  addContainerFromInline() {
    if (this.newContainerForm.invalid) { this.newContainerForm.markAllAsTouched(); this.notification.error(this.t.translate('ERRORS.FILL_REQUIRED')); return; }
    const v = this.newContainerForm.value as any;
    const group = this.fb.group({ containerId: [v.containerId], cargoTeu: [typeof v.cargoTeu === 'number' ? v.cargoTeu : +v.cargoTeu], cargoType: [v.cargoType], description: [v.description, Validators.required], row: [typeof v.row === 'number' ? v.row : +v.row], bay: [typeof v.bay === 'number' ? v.bay : +v.bay], tier: [typeof v.tier === 'number' ? v.tier : +v.tier], sizeTeu: [typeof v.sizeTeu === 'number' ? v.sizeTeu : +v.sizeTeu] });
    this.containers().push(group); this.newContainerForm.reset();
    // close popup after adding (keep parity with submit implementation)
    this.closeContainerModal();
  }

  /**
   * Save the current update as draft (InProgress) — similar to submit but sets vvnStatus and uses update endpoint.
   */
  async saveDraft() {
    this.formSubmitted = true; this.form.markAllAsTouched(); this.errorMessage = null; this.clearServerErrors();
    if (this.form.invalid) { this.errorMessage = this.t.translate('ERRORS.FILL_REQUIRED'); this.notification.error(this.errorMessage); return; }

    const raw = { ...(this.form.getRawValue ? this.form.getRawValue() : this.form.value) };
    const parsedArrival = this.parseDateParts(raw.dateArrival);
    const parsedDeparture = this.parseDateParts(raw.dateDeparture);
    if (!parsedArrival || !parsedDeparture) { const msg = this.t.translate('VESSEL_VISIT_NOTIFICATIONS.INVALID_DATES'); this.errorMessage = msg; this.notification.error(msg); return; }
    // ensure departure is after arrival
    if (!this.ensureDatesOrder(parsedArrival, parsedDeparture)) {
      const msg = this.t.translate('VESSEL_VISIT_NOTIFICATIONS.DEPARTURE_BEFORE_ARRIVAL') || 'Departure must be after arrival';
      this.errorMessage = msg; this.notification.error(msg); return;
    }

    const cargoTypeMapping: Record<string,string> = { 'Regular':'1','Hazardous':'2','Refrigerated':'3','Oversized':'4' };
    const mapCargoType = (v: string) => cargoTypeMapping[v] ?? v;

    const payload: any = {
      crewManifest: { crewMembers: (raw.crewMembers || []).map((m: any): CrewMemberDTO => ({ citizenId: m?.citizenId ?? null, nationalityCode: m?.nationalityCode ?? null, nationalityName: m?.nationalityName ?? null, name: m?.name ?? null })) },
      dateArrival: parsedArrival,
      dateDeparture: parsedDeparture,
      cargoManifest: { loading: !!(raw.cargoManifest?.loading), unloading: !!(raw.cargoManifest?.unloading), containers: (raw.cargoManifest?.containers || []).map((c: any): ContainerDTO => ({ containerId: c?.containerId ?? null, cargoTeu: (typeof c?.cargoTeu==='number')?c.cargoTeu:(c?.cargoTeu?Number(c.cargoTeu):null), cargoType: c?.cargoType?mapCargoType(c.cargoType):null, description: c?.description ?? null, row: (typeof c?.row==='number')?c.row:(c?.row?Number(c.row):null), bay: (typeof c?.bay==='number')?c.bay:(c?.bay?Number(c.bay):null), tier: (typeof c?.tier==='number')?c.tier:(c?.tier?Number(c.tier):null), sizeTeu: (typeof c?.sizeTeu==='number')?c.sizeTeu:(c?.sizeTeu?Number(c.sizeTeu):null) })) },
      vesselIMO: this._originalVesselIMO ?? (raw.vesselIMO ?? ''),
      shippingAgentRepresentativeId: this._originalRepresentativeId ?? (raw.shippingAgentRepresentative ?? ''),
      vvnStatus: 'InProgress'
    };

    const incomingContainers = payload.cargoManifest?.containers || [];
    const invalidContainers = incomingContainers.filter((c:any) => !c.containerId || !String(c.containerId).trim());
    if (incomingContainers.length>0 && invalidContainers.length>0) { const ids = invalidContainers.map((c:any,i:number)=>`#${i+1}`).join(', '); const msg = this.t.translate('CONTAINER.MISSING_ID') || `One or more containers are missing an id (${ids}).`; this.errorMessage = msg; this.notification.error(msg); return; }

    const id = this.id(); if (!id) { this.notification.error(this.t.translate('ERRORS.MISSING_ID')); return; }
    this._submitting = true;
    try {
      await firstValueFrom(this.vvnService.update(String(id), payload));
      this.notification.success(this.t.translate('VESSEL_VISIT_NOTIFICATIONS.SAVED_DRAFT') || 'Saved as draft');
      const rep = this.getRepresentativeIdFromForm();
      if (rep) await this.router.navigate(['/vessel-visit-notifications','representatives',rep,'notifications']); else await this.router.navigate(['/vessel-visit-notifications']);
    } catch (err:any) {
      console.error('VVN saveDraft failed', err);
      this.handleServerError(err);
    } finally { this._submitting = false; }
  }

  private parseDateParts(d: any): SimpleDateDTO | null {
    if (!d) return null; const asStr = String(d); const hyphenParts = asStr.split('-').map(x => parseInt(x,10)); if (hyphenParts.length===3 && hyphenParts.every(n=>Number.isInteger(n) && !isNaN(n))) { const [year,month,day]=hyphenParts; if (year>1900 && month>=1 && month<=12 && day>=1 && day<=31) return {day,month,year}; }
    try { const dt = new Date(d); if (!isNaN(dt.getTime())) return { day: dt.getUTCDate(), month: dt.getUTCMonth()+1, year: dt.getUTCFullYear() }; } catch {} return null;
  }

  submitting() { return this._submitting; }
  error() { return this.errorMessage; }

  /**
   * Safe translate helper similar to `vessels-update` to avoid showing dotted keys
   */
  translateKey(key: string, fallback?: string) {
    try {
      const res = this.t.translate(key);
      if (!res) return fallback ?? key;
      if (res === key) {
        if (key.includes('.')) return fallback ?? key.split('.').pop()!;
        return fallback ?? key;
      }
      if (typeof res === 'string' && res.includes('.') && !res.includes(' ')) {
        return res.split('.').pop();
      }
      return res;
    } catch (e) {
      return fallback ?? key;
    }
  }

  getUpdateTitle() {
    return this.translateKey('VESSEL_VISIT_NOTIFICATIONS.UPDATE_TITLE', 'Update Vessel Visit Notification');
  }

  getUpdateHint() {
    return this.translateKey('VESSEL_VISIT_NOTIFICATIONS.UPDATE_HINT', 'Update the fields below to modify the vessel visit notification.');
  }

  async submit() {
    this.formSubmitted = true; this.form.markAllAsTouched(); this.errorMessage = null;
    // clear any previous server validation errors attached to form controls
    this.clearServerErrors();
    if (this.form.invalid) { this.errorMessage = this.t.translate('ERRORS.FILL_REQUIRED'); this.notification.error(this.errorMessage); return; }

    // build payload similar to create but use update endpoint
    const raw = { ...(this.form.getRawValue ? this.form.getRawValue() : this.form.value) };

    const parsedArrival = this.parseDateParts(raw.dateArrival);
    const parsedDeparture = this.parseDateParts(raw.dateDeparture);
    if (!parsedArrival || !parsedDeparture) { const msg = this.t.translate('VESSEL_VISIT_NOTIFICATIONS.INVALID_DATES'); this.errorMessage = msg; this.notification.error(msg); return; }
    if (!this.ensureDatesOrder(parsedArrival, parsedDeparture)) {
      const msg = this.t.translate('VESSEL_VISIT_NOTIFICATIONS.DEPARTURE_BEFORE_ARRIVAL') || 'Departure must be after arrival';
      this.errorMessage = msg; this.notification.error(msg); return;
    }

    const cargoTypeMapping: Record<string,string> = { 'Regular':'1','Hazardous':'2','Refrigerated':'3','Oversized':'4' };
    const mapCargoType = (v: string) => cargoTypeMapping[v] ?? v;

    const payload: any = {
      crewManifest: { crewMembers: (raw.crewMembers || []).map((m: any): CrewMemberDTO => ({ citizenId: m?.citizenId ?? null, nationalityCode: m?.nationalityCode ?? null, nationalityName: m?.nationalityName ?? null, name: m?.name ?? null })) },
      dateArrival: parsedArrival,
      dateDeparture: parsedDeparture,
      cargoManifest: { loading: !!(raw.cargoManifest?.loading), unloading: !!(raw.cargoManifest?.unloading), containers: (raw.cargoManifest?.containers || []).map((c: any): ContainerDTO => ({ containerId: c?.containerId ?? null, cargoTeu: (typeof c?.cargoTeu==='number')?c.cargoTeu:(c?.cargoTeu?Number(c.cargoTeu):null), cargoType: c?.cargoType?mapCargoType(c.cargoType):null, description: c?.description ?? null, row: (typeof c?.row==='number')?c.row:(c?.row?Number(c.row):null), bay: (typeof c?.bay==='number')?c.bay:(c?.bay?Number(c.bay):null), tier: (typeof c?.tier==='number')?c.tier:(c?.tier?Number(c.tier):null), sizeTeu: (typeof c?.sizeTeu==='number')?c.sizeTeu:(c?.sizeTeu?Number(c.sizeTeu):null) })) },
      // always use preserved originals if present (disabled controls shouldn't override)
      vesselIMO: this._originalVesselIMO ?? (raw.vesselIMO ?? ''),
      shippingAgentRepresentativeId: this._originalRepresentativeId ?? (raw.shippingAgentRepresentative ?? ''),
      vvnStatus: 'Submitted'
    };

    // basic container validation
    const incomingContainers = payload.cargoManifest?.containers || [];
    const invalidContainers = incomingContainers.filter((c: any) => !c.containerId || !String(c.containerId).trim());
    if (incomingContainers.length>0 && invalidContainers.length>0) { const ids = invalidContainers.map((c:any,i:number)=>`#${i+1}`).join(', '); const msg = this.t.translate('CONTAINER.MISSING_ID') || `One or more containers are missing an id (${ids}).`; this.errorMessage = msg; this.notification.error(msg); return; }

    // call update
    const id = this.id(); if (!id) { this.notification.error(this.t.translate('ERRORS.MISSING_ID')); return; }
    this._submitting = true;
    try {
      await firstValueFrom(this.vvnService.update(String(id), payload));
      this.notification.success(this.t.translate('VESSEL_VISIT_NOTIFICATIONS.UPDATED') || 'Updated');
      const rep = this.getRepresentativeIdFromForm();
      if (rep) await this.router.navigate(['/vessel-visit-notifications', 'representatives', rep, 'notifications']);
      else await this.router.navigate(['/vessel-visit-notifications']);
    } catch (err:any) {
      console.error('VVN update failed', err);
      this.handleServerError(err);
    } finally { this._submitting = false; }
  }

  clearServerErrors() {
    Object.keys(this.form.controls).forEach(k => {
      const ctrl = this.form.get(k);
      if (!ctrl) return;
      const errs = { ...(ctrl.errors || {}) } as any | null;
      if (errs && errs['server']) {
        delete errs['server'];
        const remaining = Object.keys(errs).length ? errs : null;
        ctrl.setErrors(remaining);
      }
    });
  }

  private mapServerFieldToControl(field: string) {
    if (!field) return null;
    const f = field.toString().toLowerCase();
    // if field mentions vessel and imo -> vessel IMO control
    if (f.includes('vessel') && f.includes('imo')) return 'vesselIMO';
    // some APIs return just 'vessel' as the field key
    if (f === 'vessel' || f.includes('vessel ' ) || f.includes(' vessel') ) return 'vesselIMO';
    // shipping agent / representative
    if (f.includes('shippingagent') || f.includes('shipping_agent') || f.includes('representative') || f.includes('representant')) return 'shippingAgentRepresentative';
    if (f.includes('arrival')) return 'dateArrival';
    if (f.includes('departure')) return 'dateDeparture';
    if (f.includes('container')) return 'cargoManifest';
    return null;
  }

  private handleServerError(err: any) {
    const messages: string[] = [];
    if (err && err.status) messages.push(`HTTP ${err.status} ${err.statusText || ''}`.trim());
    const body = err && (err.error || err);

    if (body) {
      if (typeof body === 'string') {
        messages.push(body);
      } else if (Array.isArray(body)) {
        messages.push(...body.map(String));
      } else {
        if (body.Errors && Array.isArray(body.Errors)) messages.push(...body.Errors.map(String));
        if (body.errors && typeof body.errors === 'object') {
          for (const [field, val] of Object.entries(body.errors)) {
            const msg = Array.isArray(val) ? (val as any[]).join(' ') : String(val);
            // attempt to attach server validation to a matching control
            const controlName = this.mapServerFieldToControl(field as string);
            if (controlName) {
              const ctrl = this.form.get(controlName);
              if (ctrl) {
                const existing = { ...(ctrl.errors || {}) } as any;
                existing['server'] = (existing['server'] ? `${existing['server']} ` : '') + msg;
                ctrl.setErrors(existing);
                // do not duplicate message in top-level messages
                continue;
              }
            }
            messages.push(`${field}: ${msg}`);
          }
        }
        // fallback: if API returned a message property
        if (body.message && typeof body.message === 'string') messages.push(body.message);
      }
    }

    // assemble a friendly error summary
    this.errorMessage = messages.length ? messages.join(' | ') : this.t.translate('VESSEL_VISIT_NOTIFICATIONS.FAILED_UPDATE') || 'Failed to update';
    try { this.notification.error(this.errorMessage); } catch {};
    try { this.cdr.detectChanges(); } catch {}
  }

  // Helper: convert a SimpleDateDTO or date string/Date to 'YYYY-MM-DD' for date input value
  private formatDateForInput(d: any): string | null {
    if (!d) return null;
    // If already a string in ISO or yyyy-mm-dd
    if (typeof d === 'string' && d.trim().length) {
      // try to parse into Date
      const dt = new Date(d);
      if (!isNaN(dt.getTime())) {
        const y = dt.getFullYear(); const m = (`0${dt.getMonth()+1}`).slice(-2); const day = (`0${dt.getDate()}`).slice(-2);
        return `${y}-${m}-${day}`;
      }
      // if it's already in yyyy-mm-dd form, accept it
      const parts = d.split('-'); if (parts.length===3) return d;
    }
    // If object with day/month/year
    if (typeof d === 'object' && d !== null) {
      const y = Number(d.year); const m = Number(d.month); const day = Number(d.day);
      if (Number.isFinite(y) && Number.isFinite(m) && Number.isFinite(day)) {
        const mm = (`0${m}`).slice(-2); const dd = (`0${day}`).slice(-2);
        return `${y}-${mm}-${dd}`;
      }
    }
    // try Date fallback
    try { const dt = new Date(d); if (!isNaN(dt.getTime())) { const y=dt.getFullYear(); const m = (`0${dt.getMonth()+1}`).slice(-2); const day = (`0${dt.getDate()}`).slice(-2); return `${y}-${m}-${day}`; } } catch {}
    return null;
  }

  private ensureDatesOrder(parsedArrival: SimpleDateDTO | null, parsedDeparture: SimpleDateDTO | null): boolean {
    try {
      const departureCtrl = this.form.get('dateDeparture');
      const arrivalCtrl = this.form.get('dateArrival');
      if (!parsedArrival || !parsedDeparture) {
        // remove any order-related errors
        if (departureCtrl?.hasError('invalidOrder')) {
          const errs = { ...departureCtrl.errors } as any; delete errs['invalidOrder']; departureCtrl.setErrors(Object.keys(errs).length ? errs : null);
        }
        return true; // other validation handles missing dates
      }
      const a = new Date(Number(parsedArrival.year), (Number(parsedArrival.month ?? 1) - 1), Number(parsedArrival.day));
      const d = new Date(Number(parsedDeparture.year), (Number(parsedDeparture.month ?? 1) - 1), Number(parsedDeparture.day));
      if (d < a) {
        // set error on departure control
        const existing = { ...(departureCtrl?.errors || {}) } as any; existing['invalidOrder'] = true; departureCtrl?.setErrors(existing);
        return false;
      }
      // clear invalidOrder if present
      if (departureCtrl?.hasError('invalidOrder')) {
        const errs = { ...departureCtrl.errors } as any; delete errs['invalidOrder']; departureCtrl.setErrors(Object.keys(errs).length ? errs : null);
      }
      return true;
    } catch (e) { return true; }
  }

  hazardousWarning(): string | null {
    try {
      const containers = (this.form.get('cargoManifest') as FormGroup).get('containers') as FormArray;
      const crew = this.crewMembers();
      if (!containers || !crew) return null;
      const hasHaz = containers.controls.some(c => {
        const ct = c.get('cargoType')?.value; // may be '2' or 'Hazardous'
        return ct === '2' || String(ct).toLowerCase().includes('hazard');
      });
      if (hasHaz && crew.length < 2) {
        // prefer existing crew translation key (fallback to english literal)
        return this.t.translate('CREW.HAZMAT_REQUIREMENT') || 'Hazardous cargo requires safety officers.';
      }
      return null;
    } catch (e) { return null; }
  }

}
