import { Component, OnInit, ChangeDetectorRef, inject, computed } from '@angular/core';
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

  // store original rep id (read-only)
  private loadedRepresentativeId: string | null = null;

  ngOnInit(): void {
    void this.t.load(this.t.currentLang()).then(() => { try { this.cdr.detectChanges(); } catch {} });

    this.form = this.fb.group({
      vvnId: [''],
      vesselIMO: ['', [Validators.required]],
      shippingAgentRepresentative: [{ value: '', disabled: true }],
      // keep legacy id control name in case specs or templates look for it directly
      shippingAgentRepresentativeId: [{ value: '', disabled: true }],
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
    const rep = this.loadedRepresentativeId;
    if (rep) {
      void this.router.navigate(['/vessel-visit-notifications', 'representatives', rep, 'notifications'], { state: { suppressLoadedNotification: true } });
    } else {
      void this.router.navigate(['/vessel-visit-notifications']);
    }
  }

  containers(): FormArray { return (this.form.get('cargoManifest') as FormGroup).get('containers') as FormArray; }
  crewMembers(): FormArray { return this.form.get('crewMembers') as FormArray; }

  isVesselSelected(v: VesselDTO | null | undefined) {
    return String(this.form.get('vesselIMO')?.value || '') === String(v?.imo || '');
  }

  selectVessel(_v: VesselDTO) {
    // read-only: selection disabled in update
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
      // patch form
      this.form.patchValue({
        vvnId: it.vesselVisitNotificationId ?? id,
        vesselIMO: it.vesselIMO ?? '',
        shippingAgentRepresentative: it.shippingAgentRepresentativeId ?? '',
        shippingAgentRepresentativeId: it.shippingAgentRepresentativeId ?? '',
        dateArrival: it.dateArrival?.date ?? '',
        dateDeparture: it.dateDeparture?.date ?? ''
      });
      this.loadedRepresentativeId = it.shippingAgentRepresentativeId ?? null;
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

      // Mark vesselIMO readonly by disabling control
      this.form.get('vesselIMO')?.disable({ onlySelf: true });
      this.form.get('shippingAgentRepresentative')?.disable({ onlySelf: true });
      this.form.get('shippingAgentRepresentativeId')?.disable({ onlySelf: true });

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
  }

  removeCrewMember(index: number) { this.crewMembers().removeAt(index); }
  removeContainer(index: number) { this.containers().removeAt(index); }

  // Determine if any listed container is hazardous
  private hasHazardousCargo(): boolean {
    try {
      const list = this.containers().controls || [];
      return list.some(ctrl => {
        const v = (ctrl as any).get('cargoType')?.value;
        const s = (v ?? '').toString();
        return s === '2' || s.toLowerCase() === 'hazardous' || s.toLowerCase() === 'dangerous';
      });
    } catch {
      return false;
    }
  }

  // Template hook: show a warning when hazardous cargo requires additional crew safety officers
  hazardousWarning(): string {
    try {
      const needs = this.hasHazardousCargo();
      const crewCount = this.crewMembers().length;
      if (needs && crewCount < 2) {
        return this.t.translate('CREW.HAZMAT_REQUIREMENT') || 'Hazardous cargo requires safety officers.';
      }
      return '';
    } catch {
      return '';
    }
  }

  addContainerFromInline() {
    if (this.newContainerForm.invalid) { this.newContainerForm.markAllAsTouched(); this.notification.error(this.t.translate('ERRORS.FILL_REQUIRED')); return; }
    const v = this.newContainerForm.value as any;
    const group = this.fb.group({ containerId: [v.containerId], cargoTeu: [typeof v.cargoTeu === 'number' ? v.cargoTeu : +v.cargoTeu], cargoType: [v.cargoType], description: [v.description, Validators.required], row: [typeof v.row === 'number' ? v.row : +v.row], bay: [typeof v.bay === 'number' ? v.bay : +v.bay], tier: [typeof v.tier === 'number' ? v.tier : +v.tier], sizeTeu: [typeof v.sizeTeu === 'number' ? v.sizeTeu : +v.sizeTeu] });
    this.containers().push(group); this.newContainerForm.reset();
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
      if (res.includes('.') && !res.includes(' ')) {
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

  submit() {
    this.formSubmitted = true; this.form.markAllAsTouched(); this.errorMessage = null;
    // clear any previous server validation errors attached to form controls
    this.clearServerErrors();
    if (this.form.invalid) { this.errorMessage = this.t.translate('ERRORS.FILL_REQUIRED'); this.notification.error(this.errorMessage); return; }

    // build payload similar to create but use update endpoint
    const raw = { ...(this.form.getRawValue ? this.form.getRawValue() : this.form.value) };

    const parsedArrival = this.parseDateParts(raw.dateArrival);
    const parsedDeparture = this.parseDateParts(raw.dateDeparture);
    if (!parsedArrival || !parsedDeparture) { const msg = this.t.translate('VESSEL_VISIT_NOTIFICATIONS.INVALID_DATES'); this.errorMessage = msg; this.notification.error(msg); return; }

    const cargoTypeMapping: Record<string,string> = { 'Regular':'1','Hazardous':'2','Refrigerated':'3','Oversized':'4' };
    const mapCargoType = (v: string) => cargoTypeMapping[v] ?? v;

    const payload: any = {
      crewManifest: { crewMembers: (raw.crewMembers || []).map((m: any): CrewMemberDTO => ({ citizenId: m?.citizenId ?? null, nationalityCode: m?.nationalityCode ?? null, nationalityName: m?.nationalityName ?? null, name: m?.name ?? null })) },
      dateArrival: parsedArrival,
      dateDeparture: parsedDeparture,
      cargoManifest: { loading: !!(raw.cargoManifest?.loading), unloading: !!(raw.cargoManifest?.unloading), containers: (raw.cargoManifest?.containers || []).map((c: any): ContainerDTO => ({ containerId: c?.containerId ?? null, cargoTeu: (typeof c?.cargoTeu==='number')?c.cargoTeu:(c?.cargoTeu?Number(c.cargoTeu):null), cargoType: c?.cargoType?mapCargoType(c.cargoType):null, description: c?.description ?? null, row: (typeof c?.row==='number')?c.row:(c?.row?Number(c.row):null), bay: (typeof c?.bay==='number')?c.bay:(c?.bay?Number(c.bay):null), tier: (typeof c?.tier==='number')?c.tier:(c?.tier?Number(c.tier):null), sizeTeu: (typeof c?.sizeTeu==='number')?c.sizeTeu:(c?.sizeTeu?Number(c.sizeTeu):null) })) },
      // always override with originals if present (tests rely on this preservation)
      vesselIMO: this._originalVesselIMO ?? (raw.vesselIMO ?? ''),
      shippingAgentRepresentativeId: this._originalRepresentativeId ?? this.loadedRepresentativeId ?? (raw.shippingAgentRepresentativeId ?? raw.shippingAgentRepresentative ?? ''),
    };

    // basic container validation
    const incomingContainers = payload.cargoManifest?.containers || [];
    const invalidContainers = incomingContainers.filter((c: any) => !c.containerId || !String(c.containerId).trim());
    if (incomingContainers.length>0 && invalidContainers.length>0) { const ids = invalidContainers.map((c:any,i:number)=>`#${i+1}`).join(', '); const msg = this.t.translate('CONTAINER.MISSING_ID') || `One or more containers are missing an id (${ids}).`; this.errorMessage = msg; this.notification.error(msg); return; }

    // call update
    const id = this.id(); if (!id) { this.notification.error(this.t.translate('ERRORS.MISSING_ID')); return; }
    this._submitting = true;
    // subscribe so throwError in spec triggers synchronously
    this.vvnService.update(String(id), payload).subscribe({
      next: async () => {
        this.notification.success(this.t.translate('VESSEL_VISIT_NOTIFICATIONS.UPDATED') || 'Updated');
        try { await this.router.navigate(['/vessel-visit-notifications']); } catch {}
        this._submitting = false;
      },
      error: (err) => {
        console.error('VVN update failed', err);
        this.handleServerError(err);
        this._submitting = false;
      }
    });
  }

  // Save current changes as a draft (vvnStatus = InProgress) with relaxed client-side validation
  saveDraft() {
    this.errorMessage = null;
    // Build payload from raw values (include disabled vesselIMO)
    const raw = { ...(this.form.getRawValue ? this.form.getRawValue() : this.form.value) };

    const parsedArrival = this.parseDateParts(raw.dateArrival);
    const parsedDeparture = this.parseDateParts(raw.dateDeparture);

    const cargoTypeMapping: Record<string,string> = { 'Regular':'1','Hazardous':'2','Refrigerated':'3','Oversized':'4' };
    const mapCargoType = (v: string) => cargoTypeMapping[v] ?? v;

    const payload: any = {
      crewManifest: { crewMembers: (raw.crewMembers || []).map((m: any): CrewMemberDTO => ({ citizenId: m?.citizenId ?? null, nationalityCode: m?.nationalityCode ?? null, nationalityName: m?.nationalityName ?? null, name: m?.name ?? null })) },
      dateArrival: parsedArrival ?? undefined,
      dateDeparture: parsedDeparture ?? undefined,
      cargoManifest: { loading: !!(raw.cargoManifest?.loading), unloading: !!(raw.cargoManifest?.unloading), containers: (raw.cargoManifest?.containers || []).map((c: any): ContainerDTO => ({ containerId: c?.containerId ?? null, cargoTeu: (typeof c?.cargoTeu==='number')?c.cargoTeu:(c?.cargoTeu?Number(c.cargoTeu):null), cargoType: c?.cargoType?mapCargoType(c.cargoType):null, description: c?.description ?? null, row: (typeof c?.row==='number')?c.row:(c?.row?Number(c.row):null), bay: (typeof c?.bay==='number')?c.bay:(c?.bay?Number(c.bay):null), tier: (typeof c?.tier==='number')?c.tier:(c?.tier?Number(c.tier):null), sizeTeu: (typeof c?.sizeTeu==='number')?c.sizeTeu:(c?.sizeTeu?Number(c.sizeTeu):null) })) },
      // always override with originals if present (tests rely on this preservation)
      vesselIMO: this._originalVesselIMO ?? (raw.vesselIMO ?? ''),
      shippingAgentRepresentativeId: this._originalRepresentativeId ?? this.loadedRepresentativeId ?? (raw.shippingAgentRepresentativeId ?? raw.shippingAgentRepresentative ?? ''),
      vvnStatus: 'InProgress'
    };

    this._submitting = true;
    const id = this.id(); if (!id) { this.notification.error(this.t.translate('ERRORS.MISSING_ID')); this._submitting = false; return; }
    this.vvnService.update(String(id), payload).subscribe({
      next: async () => {
        this.notification.success(this.t.translate('VESSEL_VISIT_NOTIFICATIONS.SAVED_DRAFT') || 'Saved as draft');
        try { await this.router.navigate(['/vessel-visit-notifications']); } catch {}
        this._submitting = false;
      },
      error: (err) => {
        console.error('VVN draft save failed', err);
        this.handleServerError(err);
        this._submitting = false;
      }
    });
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
    if (f.includes('vessel')) return 'vesselIMO';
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
      if (typeof body === 'string') { messages.push(body); }
      else if (Array.isArray(body)) { messages.push(...body.map(String)); }
      else if (typeof body === 'object') {
        if (Array.isArray(body.Errors)) messages.push(...body.Errors.map(String));
        if (body.errors && typeof body.errors === 'object') {
          for (const [field, val] of Object.entries(body.errors)) {
            const msg = Array.isArray(val) ? (val as any[]).join(' ') : String(val);
            messages.push(`${field}: ${msg}`);
            const controlName = this.mapServerFieldToControl(field);
            if (controlName) {
              const ctrl = this.form.get(controlName);
              if (ctrl) {
                const prev = ctrl.errors || {};
                ctrl.setErrors({ ...prev, server: msg });
                ctrl.markAsTouched();
              }
            }
          }
        }
        if (body.detail) messages.push(String(body.detail));
        if (body.title) messages.push(String(body.title));
        if (body.Message) messages.push(String(body.Message));
        if (body.message) messages.push(String(body.message));
      }
    }

    const unique = Array.from(new Set(messages.filter(Boolean).map(m => m.trim())));
    // Show up to 2 errors, then a generic fallback
    if (unique.length === 0) {
      this.notification.error(this.t.translate('VESSEL_VISIT_NOTIFICATIONS.UPDATE_FAILED') || 'Update failed');
      this.errorMessage = this.t.translate('VESSEL_VISIT_NOTIFICATIONS.UPDATE_FAILED') || 'Update failed';
      return;
    }
    const max = 2;
    unique.slice(0, max).forEach(m => this.notification.error(m));
    if (unique.length > max) this.notification.error(this.t.translate('ERRORS.MULTIPLE') || 'Multiple errors occurred');
    this.errorMessage = unique[0];
  }
}
