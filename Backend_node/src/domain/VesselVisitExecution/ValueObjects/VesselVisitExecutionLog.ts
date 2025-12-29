import { ValueObject } from "../../../core/domain/ValueObject.js";
import { Result } from "../../../core/logic/Result.js";
import { Guard } from "../../../core/logic/Guard.js";
import { AuthorID } from "../../Shared/AuthorID.js";

interface VesselVisitExecutionLogProps {
    timestamp: string;
    notes?: string | null;
    userId: string;
}

/**
 * Value Object representing a log entry for a Vessel Visit Execution.
 * Contains an ISO timestamp, a notes field and the id of the user who created the log.
 */
export class VesselVisitExecutionLog extends ValueObject<VesselVisitExecutionLogProps> {
  get timestamp (): string { return this.props.timestamp }
  get notes (): string { return this.props.notes ?? '' }
  get userId (): string { return this.props.userId }

  private constructor (props: VesselVisitExecutionLogProps) { super(props) }

  /**
   * Create from a JS Date, notes and userId.
   */
  public static createFromDate (date: unknown, notes: string, userId: string): Result<VesselVisitExecutionLog> {
    const guardResult = Guard.againstNullOrUndefined(date, 'timestamp')
    if (!guardResult.succeeded) return Result.fail<VesselVisitExecutionLog>(guardResult.message)

    // build a Date object from the provided value and validate it
    const candidate = new Date(date as any)
    if (Number.isNaN(candidate.getTime())) {
      return Result.fail<VesselVisitExecutionLog>('Provided timestamp is not a valid Date')
    }

    return VesselVisitExecutionLog.createFromISO(candidate.toISOString(), notes, userId)
  }

  /**
   * Create from an ISO timestamp string, notes and userId.
   */
  public static createFromISO (iso: string, notes: string, userId: string): Result<VesselVisitExecutionLog> {
    const guardResult = Guard.againstNullOrUndefined(iso, 'timestamp')
    if (!guardResult.succeeded) return Result.fail<VesselVisitExecutionLog>(guardResult.message)

    const guardNotes = Guard.againstNullOrUndefined(notes, 'notes')
    if (!guardNotes.succeeded) return Result.fail<VesselVisitExecutionLog>(guardNotes.message)

    const guardUser = Guard.againstNullOrUndefined(userId, 'userId')
    if (!guardUser.succeeded) return Result.fail<VesselVisitExecutionLog>(guardUser.message)

    const trimmedIso = iso.trim()
    if (trimmedIso.length === 0) return Result.fail<VesselVisitExecutionLog>('timestamp must be a non-empty ISO string')

    const parsed = Date.parse(trimmedIso)
    if (Number.isNaN(parsed)) return Result.fail<VesselVisitExecutionLog>(`timestamp '${trimmedIso}' is not a valid ISO date string`)

    const trimmedNotes = (notes ?? '').toString().trim()
    if (trimmedNotes.length === 0) return Result.fail<VesselVisitExecutionLog>('notes must be a non-empty string')

    // validate userId via AuthorID value object
    const authorRes = AuthorID.create(userId)
    if (authorRes.isFailure) return Result.fail<VesselVisitExecutionLog>(authorRes.error)
    const author = authorRes.getValue()

    // optional: enforce max notes length
    const MAX_NOTES = 2000
    if (trimmedNotes.length > MAX_NOTES) return Result.fail<VesselVisitExecutionLog>(`notes must not exceed ${MAX_NOTES} characters`)

    return Result.ok<VesselVisitExecutionLog>(new VesselVisitExecutionLog({ timestamp: new Date(parsed).toISOString(), notes: trimmedNotes, userId: author.value }))
  }
}
