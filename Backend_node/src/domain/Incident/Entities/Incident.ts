import { AggregateRoot } from "../../../core/domain/AggregateRoot.js";
import { UniqueEntityID } from "../../../core/domain/UniqueEntityID.js";
import { Result } from "../../../core/logic/Result.js";
import { Guard } from "../../../core/logic/Guard.js";
import { IncidentTypeID } from "../../IncidentType/ValueObjects/IncidentTypeID.js";
import { SeverityLevel } from "../../IncidentType/ValueObjects/SeverityLevel.js";
import { AuthorID } from "../../Shared/AuthorID.js";
import { IncidentDescription } from "../ValueObjects/IncidentDescription.js";

interface IncidentProps {
  incidentTypeId: IncidentTypeID;
  startTime: Date;
  endTime?: Date;
  severity: SeverityLevel;
  description: IncidentDescription;
  creatorId: AuthorID;
  affectedVves: string[]; // List of VVE ID strings (e.g. 'VVE-00001')
  duration?: number; // In minutes
  status: 'Active' | 'Resolved';
}

/**
 * Aggregate root representing an Incident in the system.
 *
 * Responsibilities:
 * - Hold incident properties (type, times, severity, description, creator, affected VVE ids, duration, status)
 * - Enforce domain invariants when creating or resolving incidents
 * - Provide domain behaviors such as resolve() and updateVves()
 */
export class Incident extends AggregateRoot<IncidentProps> {
  /** Get domain id */
  override get id(): UniqueEntityID { return this._id; }

  /** Get the incident type identifier VO */
  get incidentTypeId(): IncidentTypeID { return this.props.incidentTypeId; }

  /** Get the incident start time */
  get startTime(): Date { return this.props.startTime; }

  /** Get the incident end time (if resolved) */
  get endTime(): Date | undefined { return this.props.endTime; }

  /** Get the severity level VO */
  get severity(): SeverityLevel { return this.props.severity; }

  /** Get description VO */
  get description(): IncidentDescription { return this.props.description; }

  /** Get the creator (AuthorID VO) */
  get creatorId(): AuthorID { return this.props.creatorId; }

  /** Get affected VVE ids */
  get affectedVves(): string[] { return this.props.affectedVves; }

  /** Get duration in minutes (if computed) */
  get duration(): number | undefined { return this.props.duration; }

  /** Get status (Active | Resolved) */
  get status(): string { return this.props.status; }

  /**
   * Private constructor — use static create to build an instance.
   * @param props - Incident properties
   * @param id - Optional UniqueEntityID when hydrating persisted records
   */
  private constructor(props: IncidentProps, id?: UniqueEntityID) {
    super(props, id);
  }

  /**
   * Factory method to create a new Incident domain object.
   * When `id` is supplied the factory treats the call as hydration of a persisted record
   * and therefore skips the 'startTime cannot be before present' guard.
   *
   * @param props - Incident creation properties
   * @param id - Optional UniqueEntityID (present when hydrating persisted records)
   */
  public static create(props: {
    incidentTypeId: IncidentTypeID | string;
    startTime: Date;
    endTime?: Date;
    severity: SeverityLevel | string;
    description?: IncidentDescription | string;
    creatorId: AuthorID | string;
    affectedVves?: string[];
    duration?: number;
    status?: string;
  }, id?: UniqueEntityID): Result<Incident> {
    const guardedProps = [
      { argument: props.incidentTypeId, argumentName: 'incidentTypeId' },
      { argument: props.startTime, argumentName: 'startTime' },
      { argument: props.severity, argumentName: 'severity' },
      { argument: props.creatorId, argumentName: 'creatorId' }
    ];

    const guardResult = Guard.againstNullOrUndefinedBulk(guardedProps);
    if (!guardResult.succeeded) {
      return Result.fail<Incident>(guardResult.message);
    }

    // Disallow dates before the present time
    const now = new Date();
    if (isNaN(props.startTime.getTime())) {
      return Result.fail<Incident>('startTime must be a valid Date');
    }
    if (!id && props.startTime.getTime() < now.getTime()) {
      return Result.fail<Incident>('startTime cannot be before the present time');
    }

    if (props.endTime) {
      if (isNaN(props.endTime.getTime())) {
        return Result.fail<Incident>('endTime must be a valid Date');
      }
      if (!id && props.endTime.getTime() < now.getTime()) {
        return Result.fail<Incident>('endTime cannot be before the present time');
      }
      if (props.endTime.getTime() < props.startTime.getTime()) {
        return Result.fail<Incident>('endTime cannot be before startTime');
      }
    }

    // Duration (if supplied) must not be negative
    if (props.duration !== undefined && props.duration < 0) {
      return Result.fail<Incident>('duration cannot be below 0');
    }

    // Build/validate IncidentTypeID
    let incidentTypeVo: IncidentTypeID;
    if (typeof props.incidentTypeId === 'string') {
      const idOrError = IncidentTypeID.create(props.incidentTypeId);
      if (idOrError.isFailure) {
        return Result.fail<Incident>(idOrError.error as string);
      }
      incidentTypeVo = idOrError.getValue();
    } else {
      incidentTypeVo = props.incidentTypeId as IncidentTypeID;
    }

    // Build/validate SeverityLevel
    let severityVo: SeverityLevel;
    if (typeof props.severity === 'string') {
      const sevOrError = SeverityLevel.create(props.severity);
      if (sevOrError.isFailure) {
        return Result.fail<Incident>(sevOrError.error as string);
      }
      severityVo = sevOrError.getValue();
    } else {
      severityVo = props.severity as SeverityLevel;
    }

    // Build/validate Creator (AuthorID)
    let creatorVo: AuthorID;
    if (typeof props.creatorId === 'string') {
      const cOrError = AuthorID.create(props.creatorId);
      if (cOrError.isFailure) {
        return Result.fail<Incident>(cOrError.error as string);
      }
      creatorVo = cOrError.getValue();
    } else {
      creatorVo = props.creatorId as AuthorID;
    }

    // Build/validate Description VO
    let descriptionVo: IncidentDescription;
    if (props.description === undefined || props.description === null) {
      const descOr = IncidentDescription.create('');
      if (descOr.isFailure) return Result.fail<Incident>(descOr.error as string);
      descriptionVo = descOr.getValue();
    } else if (typeof props.description === 'string') {
      const descOr = IncidentDescription.create(props.description);
      if (descOr.isFailure) return Result.fail<Incident>(descOr.error as string);
      descriptionVo = descOr.getValue();
    } else {
      descriptionVo = props.description as IncidentDescription;
    }

    // Normalize affected VVE ids as plain trimmed strings
    const affectedVves = (props.affectedVves || []).map(v => (v ?? '').toString().trim()).filter(v => v.length > 0);

    // Determine Status and Duration logic
    let status: 'Active' | 'Resolved' = 'Active';
    let duration = props.duration;

    if (props.endTime) {
      if (props.endTime < props.startTime) {
        return Result.fail<Incident>("End time cannot be before start time.");
      }
      status = 'Resolved';
      // Calculate duration in minutes if not provided
      if (duration === undefined) {
        const diffMs = props.endTime.getTime() - props.startTime.getTime();
        duration = Math.floor(diffMs / 60000);
      }
    }

    const incident = new Incident({
      incidentTypeId: incidentTypeVo,
      startTime: props.startTime,
      endTime: props.endTime,
      severity: severityVo,
      description: descriptionVo,
      creatorId: creatorVo,
      affectedVves: affectedVves,
      duration: duration,
      status: (props.status as 'Active' | 'Resolved') || status
    }, id);

    return Result.ok<Incident>(incident);
  }

  /**
   * Resolve the incident by providing an endTime. Computes duration and flips status to 'Resolved'.
   * @param endTime - Resolution timestamp
   */
  public resolve(endTime: Date): Result<void> {
    if (this.props.status === 'Resolved') {
      return Result.fail<void>("Incident is already resolved.");
    }
    const now = new Date();
    if (isNaN(endTime.getTime())) {
      return Result.fail<void>('endTime must be a valid Date');
    }
    if (endTime.getTime() < now.getTime()) {
      return Result.fail<void>('endTime cannot be before the present time');
    }
    if (endTime.getTime() < this.props.startTime.getTime()) {
      return Result.fail<void>("End time cannot be before start time.");
    }

    this.props.endTime = endTime;
    this.props.status = 'Resolved';

    // Calculate duration in minutes
    const diffMs = endTime.getTime() - this.props.startTime.getTime();
    const computed = Math.floor(diffMs / 60000);
    if (computed < 0) {
      return Result.fail<void>('computed duration is negative');
    }
    this.props.duration = computed;

    return Result.ok<void>();
  }

  /**
   * Replace affected VVE ids for the incident.
   * @param vveIds - Array of VVE identifiers
   */
  public updateVves(vveIds: string[]): Result<void> {
    this.props.affectedVves = (vveIds || []).map(v => (v ?? '').toString().trim()).filter(v => v.length > 0);
    return Result.ok<void>();
  }

  /**
   * Update the incident type identifier
   */
  public updateIncidentType(incidentTypeId: IncidentTypeID | string): Result<void> {
    let incidentTypeVo: IncidentTypeID;
    if (typeof incidentTypeId === 'string') {
      const idOrError = IncidentTypeID.create(incidentTypeId);
      if (idOrError.isFailure) return Result.fail<void>(idOrError.error as string);
      incidentTypeVo = idOrError.getValue();
    } else {
      incidentTypeVo = incidentTypeId as IncidentTypeID;
    }

    this.props.incidentTypeId = incidentTypeVo;
    return Result.ok<void>();
  }

  /**
   * Update the start time. Ensures chronological consistency with endTime.
   */
  public updateStartTime(startTime: Date): Result<void> {
    if (!startTime || isNaN(startTime.getTime())) return Result.fail<void>('startTime must be a valid Date');
    // If an endTime exists, ensure startTime is not after endTime
    if (this.props.endTime && startTime.getTime() > this.props.endTime.getTime()) {
      return Result.fail<void>('startTime cannot be after endTime');
    }
    this.props.startTime = startTime;
    return Result.ok<void>();
  }

  /**
   * Update severity level
   */
  public updateSeverity(severity: SeverityLevel | string): Result<void> {
    let severityVo: SeverityLevel;
    if (typeof severity === 'string') {
      const sevOrError = SeverityLevel.create(severity);
      if (sevOrError.isFailure) return Result.fail<void>(sevOrError.error as string);
      severityVo = sevOrError.getValue();
    } else {
      severityVo = severity as SeverityLevel;
    }

    this.props.severity = severityVo;
    return Result.ok<void>();
  }

  /**
   * Update description
   */
  public updateDescription(description: IncidentDescription | string): Result<void> {
    let descriptionVo: IncidentDescription;
    if (typeof description === 'string') {
      const descOr = IncidentDescription.create(description);
      if (descOr.isFailure) return Result.fail<void>(descOr.error as string);
      descriptionVo = descOr.getValue();
    } else {
      descriptionVo = description as IncidentDescription;
    }

    this.props.description = descriptionVo;
    return Result.ok<void>();
  }

  /**
   * Apply multiple updatable fields from a partial DTO-like object.
   */
  public applyUpdates(updates: {
    incidentTypeId?: IncidentTypeID | string;
    startTime?: Date;
    endTime?: Date;
    severity?: SeverityLevel | string;
    description?: IncidentDescription | string;
    affectedVves?: string[];
  }): Result<void> {
    // Apply in an order that validates date consistency first
    if (updates.incidentTypeId !== undefined) {
      const r = this.updateIncidentType(updates.incidentTypeId);
      if (r.isFailure) return r;
    }

    if (updates.startTime !== undefined) {
      const r = this.updateStartTime(updates.startTime);
      if (r.isFailure) return r;
    }

    if (updates.severity !== undefined) {
      const r = this.updateSeverity(updates.severity);
      if (r.isFailure) return r;
    }

    if (updates.description !== undefined) {
      const r = this.updateDescription(updates.description);
      if (r.isFailure) return r;
    }

    if (updates.affectedVves !== undefined) {
      this.updateVves(updates.affectedVves);
    }

    // End time handled via resolve() in service when status -> Resolved
    return Result.ok<void>();
  }
}
