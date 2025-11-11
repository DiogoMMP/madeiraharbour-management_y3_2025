import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators, FormGroup, FormArray } from '@angular/forms';
import { RouterModule, Router } from '@angular/router';
import { VesselVisitNotificationsService } from '../data/vessel_visit_notifications.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { HttpErrorResponse } from '@angular/common/http';
import { VesselsService } from '../../vessels/data/vessels.service';
import { VesselDTO } from '../../vessels/data/vessels.model';
import { SimpleDateDTO, ContainerDTO, CrewMemberDTO, CreateVesselVisitNotificationDTO } from '../data/vessel_visit_notifications.model';

/**
 * Component for submitting a new Vessel Visit Notification (VVN).
 */
@Component({
  selector: 'app-vvn-submit',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './vessel_visit_notifications-submit.component.html'
})

/**
 * Component for submitting a new Vessel Visit Notification (VVN).
 */
export class VesselVisitNotificationsSubmitComponent implements OnInit {
  /**
   * Main form group for the VVN submission.
   */
  form!: FormGroup;

  /**
   * Inline form group for adding a new container.
   */
  newContainerForm!: FormGroup;

  /**
   * Popup form group for adding a new crew member.
   */
  newCrewMemberForm!: FormGroup;

  /**
   * Flags to control visibility of modals.
   */
  showContainerModal = false;

  /**
   * Flag to control visibility of crew member modal.
   */
  showCrewModal = false;

  /**
   * Submission state flag.
   * @private
   */
  private _submitting = false;

  /**
   * Flag indicating whether the form has been submitted.
   */
  formSubmitted = false;

  /**
   * Error message to display to the user.
   */
  errorMessage: string | null = null;

  /**
   * Vessel options loaded from the backend for selection/validation.
   */
  vesselsLoading = false;
  vesselsError: string | null = null;
  vesselsOptions: VesselDTO[] = [];

  /**
   * Mapping of backend error message patterns to translation keys.
   * @private
   */
  private backendMessageMap: Array<{ pattern: RegExp; key: string }> = [
    { pattern: /vessel.*not found|assigned vessel.*does not exist/i, key: 'VVN_ERRORS.VESSEL_NOT_FOUND' },
    { pattern: /shipping agent representative.*does not exist|representative.*does not exist/i, key: 'VVN_ERRORS.REP_NOT_FOUND' },
    { pattern: /container assignment conflict|container.*conflict|container already assigned|container.*already assigned/i, key: 'VVN_ERRORS.CONTAINER_CONFLICT' },
    { pattern: /container not found|no such container/i, key: 'VVN_ERRORS.CONTAINER_NOT_FOUND' },
    { pattern: /invalid arrival|invalid departure|invalid date|date.*invalid/i, key: 'VVN_ERRORS.INVALID_DATE' },
    // match common 'required' variants (e.g. 'is required', 'required field', 'must be provided')
    { pattern: /must be provided|\brequired\b|required field/i, key: 'VVN_ERRORS.REQUIRED_FIELDS' },
    { pattern: /not found/i, key: 'VVN_ERRORS.NOT_FOUND' }
  ];

  /**
   * Maps a backend error message to a translation key based on predefined patterns.
   * @param msg The backend error message.
   * @returns The corresponding translation key, or null if no match is found.
   * @private
   */
  private mapBackendMessageToTranslation(msg: string): string | null {
    if (!msg) return null;
    try {
      for (const m of this.backendMessageMap) {
        if (m.pattern.test(msg)) return m.key;
      }
    } catch {
      // ignore mapping errors
    }
    return null;
  }

  /**
   * Constructor for the VVN submission component.
   * @param fb FormBuilder
   * @param vvnService VesselVisitNotificationsService
   * @param router Router
   * @param t TranslationService
   * @param notification NotificationService
   * @param vesselsService VesselsService
   * @param cdr ChangeDetectorRef
   */
  constructor(
    private fb: FormBuilder,
    private vvnService: VesselVisitNotificationsService,
    private router: Router,
    public t: TranslationService,
    private notification: NotificationService,
    private vesselsService: VesselsService,
    private cdr: ChangeDetectorRef
  ) {}

  /**
   * Initializes the component.
   */
  ngOnInit(): void {
    // Ensure translations are loaded for this component so translate() returns strings (not keys)
    void this.t.load(this.t.currentLang()).then(() => { try { this.cdr.detectChanges(); } catch {} });
    this.form = this.fb.group({
      vesselIMO: ['', [Validators.required]],
      shippingAgentRepresentative: ['', [Validators.required]],
      cargoManifest: this.fb.group({
        loading: [false],
        unloading: [false],
        containers: this.fb.array([])
      }),
      crewMembers: this.fb.array([]),
      dateArrival: ['', [Validators.required]],
      dateDeparture: ['', [Validators.required]]
    });

    // inline form used to create a new container before pushing to the FormArray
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

    // popup form for adding a crew member
    this.newCrewMemberForm = this.fb.group({
      citizenId: ['', [Validators.required, Validators.pattern(/^\d{8}$/)]],
      nationalityCode: ['', [Validators.required, Validators.pattern(/^[A-Z]{2}$/)]],
      nationalityName: ['', [Validators.required, Validators.pattern(/^[^0-9]+$/)]],
      name: ['', [Validators.required, Validators.pattern(/^[A-Za-zÀ-ÖØ-öø-ÿ]+\s+[A-Za-zÀ-ÖØ-öø-ÿ]+$/)]]
    });

    // Close popup / disable containers if manifest toggles off
    const cm = this.form.get('cargoManifest') as FormGroup;
    if (cm) {
      cm.get('loading')?.valueChanges.subscribe(() => this.handleManifestToggle());
      cm.get('unloading')?.valueChanges.subscribe(() => this.handleManifestToggle());
    }

    // Load vessels in background (used for validation or future UI needs)
    this.loadVessels();
  }

  /**
   * Safely translates a key, returning a fallback if the key is not found.
   * @param key Key to translate
   * @param fallback Fallback string if translation is missing
   * @returns Translated string or fallback
   * @private
   */
  private safeTranslate(key: string, fallback: string): string {
    const v = this.t.translate(key);
    return v === key ? fallback : v;
  }

  /**
   * Gets the containers FormArray from the cargoManifest.
   * @returns FormArray of containers
   */
  containers(): FormArray {
    return (this.form.get('cargoManifest') as FormGroup).get('containers') as FormArray;
  }

  /**
   * Gets the crewMembers FormArray.
   * @returns FormArray of crew members
   */
  crewMembers(): FormArray {
    return this.form.get('crewMembers') as FormArray;
  }

  /**
   * Adds a crew member inline to the crewMembers FormArray.
   * @param member Optional crew member data to prefill the form group
   */
  addCrewMemberInline(member?: any) {
    const m = member || { citizenId: '', nationalityCode: '', nationalityName: '', name: '' };
    const group = this.fb.group({
      citizenId: [m.citizenId, [Validators.required, Validators.pattern(/^\d{8}$/)]],
      nationalityCode: [m.nationalityCode, [Validators.required, Validators.pattern(/^[A-Z]{2}$/)]],
      nationalityName: [m.nationalityName, [Validators.required, Validators.pattern(/^[^0-9]+$/)]],
      name: [m.name, [Validators.required, Validators.pattern(/^[A-Za-zÀ-ÖØ-öø-ÿ]+\s+[A-Za-zÀ-ÖØ-öø-ÿ]+$/)]]
    });
    this.crewMembers().push(group);
  }

  /**
   * Adds a crew member from the popup form.
   */
  addCrewMemberFromPopup() {
    if (this.newCrewMemberForm.invalid) {
      this.newCrewMemberForm.markAllAsTouched();
      this.notification.error(this.t.translate('ERRORS.FILL_REQUIRED'));
      return;
    }
    const v = this.newCrewMemberForm.value;
    v.nationalityCode = (v.nationalityCode || '').toUpperCase();
    this.addCrewMemberInline({
      citizenId: v.citizenId,
      nationalityCode: v.nationalityCode,
      nationalityName: v.nationalityName,
      name: v.name
    });
    this.newCrewMemberForm.reset();
    this.closeCrewModal();
  }

  /**
   * Removes a crew member at the specified index.
   * @param index Index of the crew member to remove
   */
  removeCrewMember(index: number) { this.crewMembers().removeAt(index); }

  hasHazardousCargo(): boolean { return this.containers().controls.some(c => c.get('cargoType')?.value === 'Hazardous'); }
  crewRequirementSatisfied(): boolean {
    const count = this.crewMembers().length;
    return this.hasHazardousCargo() ? count >= 2 : count >= 1;
  }

  /**
   * Checks if the cargo manifest has loading or unloading selected.
   * @returns True if loading or unloading is selected, false otherwise.
   */
  manifestHasSelection(): boolean {
    const cm = this.form.get('cargoManifest') as FormGroup;
    if (!cm) return false;
    return !!cm.get('loading')?.value || !!cm.get('unloading')?.value;
  }

  /**
   * Indicates whether the form is currently being submitted.
   * @returns True if submitting, false otherwise.
   */
  submitting() { return this._submitting; }

  /**
   * Gets the current error message.
   * @returns The error message or null if none.
   */
  error() { return this.errorMessage; }

  /**
   * Submits the VVN form.
   */
  submit() {
    this.formSubmitted = true;
    this.form.markAllAsTouched();
    this.clearServerErrors();

    if (this.form.invalid) {
      this.errorMessage = this.t.translate('ERRORS.FILL_REQUIRED');
      this.notification.error(this.errorMessage);
      return;
    }

    if (!this.crewRequirementSatisfied()) {
      this.notification.error(this.t.translate('VESSEL_VISIT_NOTIFICATIONS.CREW_REQUIREMENT_ERROR'));
      return;
    }

    this._submitting = true;
    this.errorMessage = null;

    const raw = this.form.value;

    // Helper to parse HTML date input (YYYY-MM-DD) into day/month/year
    const parseDateParts = (d: any): SimpleDateDTO | null => {
      if (!d) return null;

      // Prefer splitting YYYY-MM-DD because HTML date inputs provide that
      const asStr = String(d);
      const hyphenParts = asStr.split('-').map(x => parseInt(x, 10));
      if (hyphenParts.length === 3 && hyphenParts.every(n => Number.isInteger(n) && !isNaN(n))) {
        const [year, month, day] = hyphenParts;
        // basic sanity
        if (year > 1900 && month >= 1 && month <= 12 && day >= 1 && day <= 31)
          return { day, month, year } as SimpleDateDTO;
      }

      // Fallback: try JS Date parsing (handles full ISO strings)
      try {
        const dt = new Date(d);
        if (!isNaN(dt.getTime())) {
          const day = dt.getUTCDate();
          const month = dt.getUTCMonth() + 1;
          const year = dt.getUTCFullYear();
          return { day, month, year } as SimpleDateDTO;
        }
      } catch { }

      // Not parseable
      return null;
    };

    // Map cargo type textual label to backend enum numeric string (example mapping)
    const cargoTypeMapping: Record<string,string> = {
      'Regular': '1',
      'Hazardous': '2',
      'Refrigerated': '3',
      'Oversized': '4'
    };
    const mapCargoType = (v: string) => cargoTypeMapping[v] ?? v;

    // Validate parsed dates before building payload (avoid sending nulls for non-nullable server ints)
    const parsedArrival = parseDateParts(raw.dateArrival);
    const parsedDeparture = parseDateParts(raw.dateDeparture);
    if (!parsedArrival || !parsedDeparture) {
      const msg = this.t.translate('VESSEL_VISIT_NOTIFICATIONS.INVALID_DATES');
      this.errorMessage = msg;
      this.notification.error(msg);
      console.warn('Aborting VVN create: invalid dates', { rawArrival: raw.dateArrival, rawDeparture: raw.dateDeparture });
      this._submitting = false;
      return;
    }

    // Ensure departure is the same or after arrival
    try {
      // Non-null assertion to satisfy TS, plus runtime sanity checks
      const ay = parsedArrival.year!;
      const am = parsedArrival.month!;
      const ad = parsedArrival.day!;
      const dy = parsedDeparture.year!;
      const dm = parsedDeparture.month!;
      const dd = parsedDeparture.day!;

      // Ensure parts are integers before constructing Date objects
      if (![ay, am, ad, dy, dm, dd].every(n => Number.isInteger(n))) {
        console.debug('Parsed date parts are invalid, skipping client-side date comparison', { parsedArrival, parsedDeparture });
      } else {
        const a = new Date(ay, am - 1, ad);
        const d = new Date(dy, dm - 1, dd);
        if (d < a) {
          const msg = this.t.translate('VVN_ERRORS.INVALID_DATE');
          this.errorMessage = msg;
          this.notification.error(msg);
          // Set a server/validation error on the departure control so it shows inline
          const depCtrl = this.form.get('dateDeparture');
          if (depCtrl) {
            const prev = depCtrl.errors || {};
            depCtrl.setErrors({ ...prev, server: msg });
            depCtrl.markAsTouched();
          }
          this._submitting = false;
          return;
        }
      }
    } catch (e) {
      // If anything unexpected happens, continue and let server validate
      console.debug('Date comparison failed (ignored) — letting server validate if needed:', e);
    }

    // Build minimal payload for creation DTO expected by server
    const createDto: CreateVesselVisitNotificationDTO = {
      crewManifest: {
        crewMembers: (raw.crewMembers || []).map((m: any) : CrewMemberDTO => ({
          citizenId: (m?.citizenId ?? null),
          nationalityCode: (m?.nationalityCode ?? null),
          nationalityName: (m?.nationalityName ?? null),
          name: (m?.name ?? null)
        }))
      },
      dateArrival: parsedArrival,
      dateDeparture: parsedDeparture,
      cargoManifest: {
        loading: !!(raw.cargoManifest?.loading),
        unloading: !!(raw.cargoManifest?.unloading),
        containers: (raw.cargoManifest?.containers || []).map((c: any) : ContainerDTO => ({
          containerId: c?.containerId ?? null,
          cargoTeu: (typeof c?.cargoTeu === 'number') ? c.cargoTeu : (c?.cargoTeu ? Number(c.cargoTeu) : null),
          cargoType: c?.cargoType ? mapCargoType(c.cargoType) : null,
          description: c?.description ?? null,
          row: (typeof c?.row === 'number') ? c.row : (c?.row ? Number(c.row) : null),
          bay: (typeof c?.bay === 'number') ? c.bay : (c?.bay ? Number(c.bay) : null),
          tier: (typeof c?.tier === 'number') ? c.tier : (c?.tier ? Number(c.tier) : null),
          sizeTeu: (typeof c?.sizeTeu === 'number') ? c.sizeTeu : (c?.sizeTeu ? Number(c.sizeTeu) : null)
        }))
      },
      vesselIMO: raw.vesselIMO ?? '',
      shippingAgentRepresentativeId: raw.shippingAgentRepresentative ?? '',
      // default initial status: Submitted
      vvnStatus: 'Submitted'
    };

    // send creation DTO to service (service.create accepts CreateVesselVisitNotificationDTO)

    // Validate containers presence/ids to avoid server-side parsing errors
    const incomingContainers = createDto.cargoManifest?.containers || [];
    const invalidContainers = incomingContainers.filter(c => !c.containerId || !String(c.containerId).trim());
    if (incomingContainers.length > 0 && invalidContainers.length > 0) {
      // show a helpful message and do not send
      const ids = invalidContainers.map((c, i) => `#${i + 1}`).join(', ');
      const msg = this.t.translate('CONTAINER.MISSING_ID') || `One or more containers are missing an id (${ids}). Please provide container ids.`;
      this.errorMessage = msg;
      this.notification.error(msg);
      console.warn('Aborting VVN create: invalid containers', invalidContainers, 'full payload would be', createDto);
      this._submitting = false;
      return;
    }

    // Do not keep payload in UI; send directly and handle server errors friendlily

    this.vvnService.create(createDto as any).subscribe({
       next: (_res: any) => {
         this._submitting = false;
         this.notification.success(this.t.translate('VESSEL_VISIT_NOTIFICATIONS.CREATED'));
         this.router.navigate(['/vessel-visit-notifications/representatives']);
       },
       error: (err: any) => {
         console.error('create vvn failed', err); // keep full error in console for developers
         this._submitting = false;
         this.handleServerError(err);
       }
    });
  }

  /**
   * Adds a container from the inline form to the containers FormArray.
   */
  addContainerFromInline() {
    this.formSubmitted = false;
    if (!this.manifestHasSelection()) {
      this.notification.error(this.t.translate('VESSEL_VISIT_NOTIFICATIONS.MANIFEST_SELECT_FIRST'));
      return;
    }
    if (this.newContainerForm.invalid) {
      this.newContainerForm.markAllAsTouched();
      this.notification.error(this.t.translate('ERRORS.FILL_REQUIRED'));
      return;
    }
    const v = this.newContainerForm.value as any;
    const group = this.fb.group({
      containerId: [v.containerId],
      cargoTeu: [typeof v.cargoTeu === 'number' ? v.cargoTeu : +v.cargoTeu],
      cargoType: [v.cargoType],
      description: [v.description, Validators.required],
      row: [typeof v.row === 'number' ? v.row : +v.row],
      bay: [typeof v.bay === 'number' ? v.bay : +v.bay],
      tier: [typeof v.tier === 'number' ? v.tier : +v.tier],
      sizeTeu: [typeof v.sizeTeu === 'number' ? v.sizeTeu : +v.sizeTeu]
    });
    this.containers().push(group);
    this.newContainerForm.reset();
    this.closeContainerModal();
  }

  saveDraft() {
    this.formSubmitted = true;
    this.form.markAllAsTouched();
    this.clearServerErrors();

    if (this.form.invalid) {
      this.errorMessage = this.t.translate('ERRORS.FILL_REQUIRED');
      this.notification.error(this.errorMessage);
      return;
    }

    if (!this.crewRequirementSatisfied()) {
      this.notification.error(this.t.translate('VESSEL_VISIT_NOTIFICATIONS.CREW_REQUIREMENT_ERROR'));
      return;
    }

    this._submitting = true;
    this.errorMessage = null;

    const raw = this.form.value;

    const parseDateParts = (d: any): SimpleDateDTO | null => {
      if (!d) return null;
      const asStr = String(d);
      const hyphenParts = asStr.split('-').map(x => parseInt(x, 10));
      if (hyphenParts.length === 3 && hyphenParts.every(n => Number.isInteger(n) && !isNaN(n))) {
        const [year, month, day] = hyphenParts;
        if (year > 1900 && month >= 1 && month <= 12 && day >= 1 && day <= 31)
          return { day, month, year } as SimpleDateDTO;
      }
      try {
        const dt = new Date(d);
        if (!isNaN(dt.getTime())) {
          const day = dt.getUTCDate();
          const month = dt.getUTCMonth() + 1;
          const year = dt.getUTCFullYear();
          return { day, month, year } as SimpleDateDTO;
        }
      } catch { }
      return null;
    };

    const parsedArrival = parseDateParts(raw.dateArrival);
    const parsedDeparture = parseDateParts(raw.dateDeparture);
    if (!parsedArrival || !parsedDeparture) {
      const msg = this.t.translate('VESSEL_VISIT_NOTIFICATIONS.INVALID_DATES');
      this.errorMessage = msg;
      this.notification.error(msg);
      this._submitting = false;
      return;
    }

    const cargoTypeMapping: Record<string,string> = { 'Regular':'1','Hazardous':'2','Refrigerated':'3','Oversized':'4' };
    const mapCargoType = (v: string) => cargoTypeMapping[v] ?? v;

    const createDto: CreateVesselVisitNotificationDTO = {
      crewManifest: { crewMembers: (raw.crewMembers || []).map((m: any) : CrewMemberDTO => ({
          citizenId: (m?.citizenId ?? null),
          nationalityCode: (m?.nationalityCode ?? null),
          nationalityName: (m?.nationalityName ?? null),
          name: (m?.name ?? null)
        }))},
      dateArrival: parsedArrival,
      dateDeparture: parsedDeparture,
      cargoManifest: { loading: !!(raw.cargoManifest?.loading), unloading: !!(raw.cargoManifest?.unloading), containers: (raw.cargoManifest?.containers || []).map((c: any) : ContainerDTO => ({
          containerId: c?.containerId ?? null,
          cargoTeu: (typeof c?.cargoTeu === 'number') ? c.cargoTeu : (c?.cargoTeu ? Number(c.cargoTeu) : null),
          cargoType: c?.cargoType ? mapCargoType(c.cargoType) : null,
          description: c?.description ?? null,
          row: (typeof c?.row === 'number') ? c.row : (c?.row ? Number(c.row) : null),
          bay: (typeof c?.bay === 'number') ? c.bay : (c?.bay ? Number(c.bay) : null),
          tier: (typeof c?.tier === 'number') ? c.tier : (c?.tier ? Number(c.tier) : null),
          sizeTeu: (typeof c?.sizeTeu === 'number') ? c.sizeTeu : (c?.sizeTeu ? Number(c.sizeTeu) : null)
        }))},
      vesselIMO: raw.vesselIMO ?? '',
      shippingAgentRepresentativeId: raw.shippingAgentRepresentative ?? '',
      vvnStatus: 'InProgress'
    };

    const incomingContainers = createDto.cargoManifest?.containers || [];
    const invalidContainers = incomingContainers.filter(c => !c.containerId || !String(c.containerId).trim());
    if (incomingContainers.length > 0 && invalidContainers.length > 0) {
      const ids = invalidContainers.map((c, i) => `#${i + 1}`).join(', ');
      const msg = this.t.translate('CONTAINER.MISSING_ID') || `One or more containers are missing an id (${ids}). Please provide container ids.`;
      this.errorMessage = msg;
      this.notification.error(msg);
      this._submitting = false;
      return;
    }

    this.vvnService.create(createDto as any).subscribe({
      next: (_res: any) => {
        this._submitting = false;
        this.notification.success(this.t.translate('VESSEL_VISIT_NOTIFICATIONS.SAVED_DRAFT') || 'Saved as draft');
        this.router.navigate(['/vessel-visit-notifications/representatives']);
      },
      error: (err: any) => { console.error('save draft failed', err); this._submitting = false; this.handleServerError(err); }
    });
  }

  /**
   * Removes a container at the specified index.
   * @param index Index of the container to remove
   */
  removeContainer(index: number) {
    this.containers().removeAt(index);
  }

  /**
   * Opens the container modal.
   */
  openContainerModal() {
    if (!this.manifestHasSelection()) {
      this.notification.error(this.t.translate('VESSEL_VISIT_NOTIFICATIONS.MANIFEST_SELECT_FIRST'));
      return;
    }
    this.newContainerForm.reset();
    this.showContainerModal = true;
    try { document.body.classList.add('no-scroll'); } catch {}
  }

  /**
   * Opens the crew member modal.
   */
  openCrewModal() {
    this.newCrewMemberForm.reset();
    this.showCrewModal = true;
    try { document.body.classList.add('no-scroll'); } catch {}
  }

  /**
   * Closes the crew member modal.
   */
  closeCrewModal() {
    this.showCrewModal = false;
    try { document.body.classList.remove('no-scroll'); } catch {}
  }

  /**
   * Closes the container modal.
   */
  closeContainerModal() {
    this.showContainerModal = false;
    try { document.body.classList.remove('no-scroll'); } catch {}
  }

  /**
   * Handles toggling of the cargo manifest options.
   * @private
   */
  private handleManifestToggle() {
    if (!this.manifestHasSelection() && this.showContainerModal) {
      this.closeContainerModal();
    }
  }

  /**
   * Clears server-side validation errors from the form controls.
   * @private
   */
  private clearServerErrors() {
    Object.keys(this.form.controls).forEach(k => {
      const ctrl = this.form.get(k);
      if (!ctrl) return;
      const errs = { ...(ctrl.errors || {}) } as any;
      if (errs && errs['server']) {
        delete errs['server'];
        const remaining = Object.keys(errs).length ? errs : null;
        ctrl.setErrors(remaining);
      }
    });
  }

  /**
   * Maps a server field name to a form control name.
   * @param field Server field name
   * @returns Corresponding form control name or null if not found
   * @private
   */
  private mapServerFieldToControl(field: string) {
    if (!field) return null;
    const f = field.toString().toLowerCase();
    if (f.includes('vessel') || f.includes('imo')) return 'vesselIMO';
    if (f.includes('shippingagentrepresentativeid')) return 'shippingAgentRepresentative';
    if (f.includes('shipping') || f.includes('representative')) return 'shippingAgentRepresentative';
    if (f.includes('cargo')) return 'cargoManifest';
    if (f.includes('arrival')) return 'dateArrival';
    if (f.includes('departure')) return 'dateDeparture';
    return null;
  }

  /**
   * Handles server errors during VVN creation.
   * @param err The error object from the server
   * @private
   */
  private handleServerError(err: any) {
    // Ensure full details are logged for debugging
    console.error('VVN creation error (full):', err);

    const messages: string[] = [];
    let rawBody: any = null;

    if (err instanceof HttpErrorResponse) {
      // Do not surface raw HTTP status to users; keep it in console only
      const statusLine = `HTTP ${err.status} ${err.statusText || ''}`.trim();
      console.debug('VVN server status:', statusLine);

      rawBody = err.error;

      // body can be string, array, or object with several shapes
      if (rawBody) {
        // If server returned a plain string message
        if (typeof rawBody === 'string') {
          messages.push(rawBody);
        }

        // If server returned an array of messages
        else if (Array.isArray(rawBody)) {
          messages.push(...rawBody.map(String));
        }

        // If server returned a structured object, try common fields
        else if (typeof rawBody === 'object') {
          const b: any = rawBody;

          // Common ASP.NET shapes: errorMessages, Errors, errors, Message, detail, title
          if (Array.isArray(b.errorMessages)) messages.push(...b.errorMessages.map(String));
          if (Array.isArray(b.Errors)) messages.push(...b.Errors.map(String));

          // body.errors may be validation dictionary: { field: [msgs] }
          if (b.errors && typeof b.errors === 'object') {
            for (const [field, val] of Object.entries(b.errors)) {
              const msg = Array.isArray(val) ? (val as any).join(' ') : String(val);
              messages.push(`${field}: ${msg}`);

              // Translate backend message when possible and attach to the mapped control
              const translatedKey = this.mapBackendMessageToTranslation(msg);
              const userText = translatedKey ? this.t.translate(translatedKey) : msg;

              // Map server field -> form control and attach server error to control
              const controlName = this.mapServerFieldToControl(field);
              if (controlName) {
                const ctrl = this.form.get(controlName);
                if (ctrl) {
                  const prev = ctrl.errors || {};
                  ctrl.setErrors({ ...prev, server: userText });
                  ctrl.markAsTouched();
                }
              }
            }
          }

          if (b.detail) messages.push(String(b.detail));
          if (b.title) messages.push(String(b.title));
          if (b.Message) messages.push(String(b.Message));
          if (b.message && typeof b.message === 'string') messages.push(b.message);
        }
      } else {
        messages.push(err.message || 'Unknown server error');
      }
    } else {
      messages.push(err?.message ?? String(err));
    }

    // Try to attach top-level error arrays (errorMessages / Errors) to form controls if they appear to reference fields
    try {
      if (rawBody && typeof rawBody === 'object') {
        const b: any = rawBody;
        const topArrays = (Array.isArray(b.errorMessages) ? b.errorMessages : []).concat(Array.isArray(b.Errors) ? b.Errors : []);
        for (const m of topArrays) {
          const msg = String(m);
          const translatedKey = this.mapBackendMessageToTranslation(msg);
          const userText = translatedKey ? this.t.translate(translatedKey) : msg;
          const controlName = this.mapServerFieldToControl(String(m));
          if (controlName) {
            const ctrl = this.form.get(controlName);
            if (ctrl) {
              const prev = ctrl.errors || {};
              ctrl.setErrors({ ...prev, server: userText });
              ctrl.markAsTouched();
            }
          }
        }
      }
    } catch { /* ignore mapping errors */ }

    // Deduplicate and prepare final message list
    const uniqueMessages = Array.from(new Set(messages.filter(Boolean).map(m => String(m).trim())));

    // Detect container IDs in messages and attach server errors to the specific container controls when present
    try {
      const containerRegex = /\b([A-Z]{4}\d{7})\b/; // e.g. CSQU3054383
      for (const msg of uniqueMessages) {
        const match = containerRegex.exec(msg);
        if (match) {
          const cid = match[1];
          const idx = this.containers().controls.findIndex(c => (c.get('containerId')?.value || '').toString() === cid);
          if (idx >= 0) {
            const ctrl = (this.containers().at(idx) as FormGroup).get('containerId');
            if (ctrl) {
              const mappedKey = this.mapBackendMessageToTranslation(msg);
              const text = mappedKey ? this.t.translate(mappedKey) : msg;
              const prev = ctrl.errors || {};
              ctrl.setErrors({ ...prev, server: text });
              ctrl.markAsTouched();
            }
          }
        }
      }
    } catch (e) {
      console.debug('Error while mapping container-specific messages', e);
    }

    // Prepare user-facing messages (filter out technical lines like HTTP status)
    const userMessages = uniqueMessages.filter(m => !/^HTTP\s+\d{3}/i.test(m) && !/bad request/i.test(m));
    try {
      if (userMessages.length) {
        // show up to 2 specific messages (translated when possible), then a friendly summary
        const maxIndividual = 2;
        userMessages.slice(0, maxIndividual).forEach(m => {
          const mapped = this.mapBackendMessageToTranslation(m);
          const text = mapped ? this.t.translate(mapped) : m;
          this.notification.error(text);
        });
        if (userMessages.length > maxIndividual) {
          this.notification.error(this.t.translate('ERRORS.MULTIPLE') || this.t.translate('VVN_ERRORS.FAILED_CREATE'));
        }
      } else {
        // Generic friendly message to avoid 'Bad Request' jargon
        const friendly = this.t.translate('VVN_ERRORS.FAILED_CREATE');
        this.notification.error(friendly);
      }
    } catch (e) {
      console.warn('NotificationService failed to display backend errors', e);
    }

    // Store user-friendly message inside component; raw server response kept only in console logs
    this.errorMessage = this.t.translate('VVN_ERRORS.FAILED_CREATE');

    // Also output the full message to console for copy/paste
    if (rawBody !== null && rawBody !== undefined) {
      try { console.debug('VVN creation: server response (raw):', rawBody); } catch {}
    }
    console.info('VVN creation: friendly error stored in component.errorMessage');
  }

  // Load vessels to populate the selection list used for IMO validation
  private loadVessels() {
    this.vesselsLoading = true;
    this.vesselsError = null;
    this.vesselsService.getAll().subscribe({
      next: (res: any) => {
        this.vesselsOptions = Array.isArray(res) ? res : [];
        this.vesselsLoading = false;
        try { this.cdr.detectChanges(); } catch {}
      },
      error: (_err: any) => {
        this.vesselsLoading = false;
        this.vesselsError = this.safeTranslate('ERRORS.FAILED_LOAD', 'Failed to load vessels.');
        try { this.cdr.detectChanges(); } catch {}
      }
    });
  }

  /**
   * Refreshes the list of vessels from the backend.
   */
  refreshVessels() {
    this.loadVessels();
  }

  /**
   * Helper used by the template to check if a vessel is selected
   * @param v VesselDTO to check
   * @returns True if the vessel is selected, false otherwise
   */
  isVesselSelected(v: VesselDTO): boolean {
    const current = this.form.get('vesselIMO')?.value;
    return !!current && v?.imo === current;
  }

  /**
   * Selects a vessel and updates the form control.
   * @param v VesselDTO to select
   */
  selectVessel(v: VesselDTO) {
    this.form.get('vesselIMO')?.setValue(v?.imo ?? '');
  }
}
