import { Mapper } from "../core/infra/Mapper.js";
import { OperationPlan } from "../domain/OperationPlan/Entities/OperationPlan.js";
import { DateVO } from "../domain/Shared/Date.js";
import { AuthorID } from "../domain/Shared/AuthorID.js";
import { Algorithm } from "../domain/OperationPlan/ValueObjects/Algorithm.js";
import { Operation } from "../domain/OperationPlan/ValueObjects/Operation.js";
import { OperationType } from "../domain/OperationPlan/ValueObjects/OperationType.js";
import { TimeWindow } from "../domain/OperationPlan/ValueObjects/TimeWindow.js";
import { Resource } from "../domain/OperationPlan/ValueObjects/Resource.js";
import { Staff } from "../domain/OperationPlan/ValueObjects/Staff.js";
import { Dock } from "../domain/OperationPlan/ValueObjects/Dock.js";
import { UniqueEntityID } from "../core/domain/UniqueEntityID.js";
import type { IOperationPersistence, IResourcePersistence, IStaffPersistence, IDockPersistence } from "../dataschema/IOperationPlanPersistence.js";
import type IOperationPlanDTO from "../dto/IOperationPlanDTO.js";
import type { IOperationDTO, IResourceDTO, IStaffDTO, IDockDTO } from "../dto/IOperationPlanDTO.js";

/**
 * Mapper for OperationPlan aggregate.
 * Converts between domain model, persistence model, and DTO.
 */
export class OperationPlanMap implements Mapper<OperationPlan> {
  /**
   * Converts a persistence document to a domain OperationPlan.
   * @param raw - The persistence document from MongoDB.
   * @returns The OperationPlan domain object or null if conversion fails.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public static async toDomain(raw: any): Promise<OperationPlan | null> {
    // Create DateVO for day
    const dayResult = DateVO.createFromParts(raw.day.day, raw.day.month, raw.day.year);
    if (dayResult.isFailure) return null;

    // Create DateVO for createdAt
    const createdAtResult = DateVO.createFromParts(
      raw.createdAt.day,
      raw.createdAt.month,
      raw.createdAt.year,
      true // allowPastDates for createdAt
    );
    if (createdAtResult.isFailure) return null;

    // Create AuthorID
    const authorResult = AuthorID.create(raw.author);
    if (authorResult.isFailure) return null;

    // Create Algorithm
    const algorithmResult = Algorithm.create(raw.algorithm);
    if (algorithmResult.isFailure) return null;

    // Convert docks
    const docks: Dock[] = [];
    for (const dockRaw of raw.docks || []) {
      const dock = OperationPlanMap.dockToDomain(dockRaw);
      if (dock === null) return null;
      docks.push(dock);
    }

    // Convert resources
    const resources: Resource[] = [];
    for (const resRaw of raw.resources || []) {
      const resource = OperationPlanMap.resourceToDomain(resRaw);
      if (resource === null) return null;
      resources.push(resource);
    }

    // Convert staff
    const staff: Staff[] = [];
    for (const staffRaw of raw.staff || []) {
      const staffMember = OperationPlanMap.staffToDomain(staffRaw);
      if (staffMember === null) return null;
      staff.push(staffMember);
    }

    // Convert changeLogs if present
    const changeLogs: { date: DateVO; author: AuthorID; reason: string }[] = [];
    for (const clRaw of raw.changeLogs || []) {
      const dateResult = DateVO.createFromParts(clRaw.date.day, clRaw.date.month, clRaw.date.year, true);
      if (dateResult.isFailure) return null;
      const authorResult = AuthorID.create(clRaw.author);
      if (authorResult.isFailure) return null;
      changeLogs.push({ date: dateResult.getValue(), author: authorResult.getValue(), reason: clRaw.reason });
    }

    // Convert operations
    const operations: Operation[] = [];
    for (const opRaw of raw.operations || []) {
      const operation = OperationPlanMap.operationToDomain(opRaw);
      if (operation === null) return null;
      operations.push(operation);
    }

    // Create OperationPlan aggregate
    const operationPlanResult = OperationPlan.create(
      {
        imo: raw.imo,
        day: dayResult.getValue(),
        author: authorResult.getValue(),
        algorithm: algorithmResult.getValue(),
        docks,
        resources,
        staff,
        operations,
        createdAt: createdAtResult.getValue(),
        groupId: raw.groupId
      },
      new UniqueEntityID(raw.domainId)
    );

    if (operationPlanResult.isFailure) {
      console.log(operationPlanResult.error);
    }

    const opPlan = operationPlanResult.isSuccess ? operationPlanResult.getValue() : null;
    if (opPlan && changeLogs.length > 0) {
      (opPlan as any).props.changeLogs = changeLogs;
    }

    return opPlan;
  }

  /**
   * Converts a raw dock persistence object to a Dock value object.
   */
  private static dockToDomain(raw: IDockPersistence): Dock | null {
    const dockResult = Dock.create({ dockId: raw.dockId });
    if (dockResult.isFailure) return null;
    return dockResult.getValue();
  }

  /**
   * Converts a raw resource persistence object to a Resource value object.
   */
  private static resourceToDomain(raw: IResourcePersistence): Resource | null {
    const resourceResult = Resource.create({
      resourceId: raw.resourceId,
      dockId: raw.dockId,
      assignedStaffId: raw.assignedStaffId
    });
    if (resourceResult.isFailure) return null;
    return resourceResult.getValue();
  }

  /**
   * Converts a raw staff persistence object to a Staff value object.
   */
  private static staffToDomain(raw: IStaffPersistence): Staff | null {
    const staffResult = Staff.create({
      staffId: raw.staffId,
      dockId: raw.dockId,
      assignedResourceId: raw.assignedResourceId
    });
    if (staffResult.isFailure) return null;
    return staffResult.getValue();
  }

  /**
   * Converts a raw operation persistence object to an Operation value object.
   */
  private static operationToDomain(raw: IOperationPersistence): Operation | null {
    const operationTypeResult = OperationType.create(raw.operationType);
    if (operationTypeResult.isFailure) return null;

    const timeWindowResult = TimeWindow.create(
      raw.timeWindow.startHour,
      raw.timeWindow.endHour
    );
    if (timeWindowResult.isFailure) return null;

    const operationResult = Operation.create({
      imo: raw.imo,
      operationType: operationTypeResult.getValue(),
      dockId: raw.dockId,
      timeWindow: timeWindowResult.getValue(),
      assignedResourceId: raw.assignedResourceId,
      assignedStaffId: raw.assignedStaffId
    });
    if (operationResult.isFailure) return null;

    return operationResult.getValue();
  }

  /**
   * Converts an OperationPlan domain object to a persistence document.
   * @param operationPlan - The OperationPlan domain object.
   * @returns The persistence document for MongoDB.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public static toPersistence(operationPlan: OperationPlan): any {
    return {
      domainId: operationPlan.id.toString(),
      imo: operationPlan.imo,
      day: {
        day: operationPlan.day.day,
        month: operationPlan.day.month,
        year: operationPlan.day.year
      },
      author: operationPlan.author.value,
      algorithm: operationPlan.algorithm.value,
      docks: operationPlan.docks.map(dock => ({
        dockId: dock.dockId
      })),
      resources: operationPlan.resources.map(res => ({
        resourceId: res.resourceId,
        dockId: res.dockId,
        assignedStaffId: res.assignedStaffId
      })),
      staff: operationPlan.staff.map(s => ({
        staffId: s.staffId,
        dockId: s.dockId,
        assignedResourceId: s.assignedResourceId
      })),
      operations: operationPlan.operations.map(op => ({
        imo: op.imo,
        operationType: op.operationType.value,
        dockId: op.dockId,
        timeWindow: {
          startHour: op.timeWindow.startHour,
          endHour: op.timeWindow.endHour
        },
        assignedResourceId: op.assignedResourceId,
        assignedStaffId: op.assignedStaffId
      })),
      createdAt: {
        day: operationPlan.createdAt.day,
        month: operationPlan.createdAt.month,
        year: operationPlan.createdAt.year
      },
      changeLogs: operationPlan.changeLogs.map(cl => ({
        date: { day: cl.date.day, month: cl.date.month, year: cl.date.year },
        author: cl.author.value,
        reason: cl.reason
      })),
      groupId: operationPlan.groupId
    };
  }

  /**
   * Converts an OperationPlan domain object to a DTO for API responses.
   * @param operationPlan - The OperationPlan domain object.
   * @returns The DTO for the operation plan.
   */
  public static toDTO(operationPlan: OperationPlan): IOperationPlanDTO {
    return {
      id: operationPlan.id.toString(),
      imo: operationPlan.imo,
      day: {
        day: operationPlan.day.day,
        month: operationPlan.day.month,
        year: operationPlan.day.year
      },
      author: operationPlan.author.value,
      algorithm: operationPlan.algorithm.value,
      docks: operationPlan.docks.map(dock => ({
        dockId: dock.dockId
      })),
      resources: operationPlan.resources.map(res => ({
        resourceId: res.resourceId,
        dockId: res.dockId,
        assignedStaffId: res.assignedStaffId
      })),
      staff: operationPlan.staff.map(s => ({
        staffId: s.staffId,
        dockId: s.dockId,
        assignedResourceId: s.assignedResourceId
      })),
      operations: operationPlan.operations.map(op => ({
        imo: op.imo,
        operationType: op.operationType.value,
        dockId: op.dockId,
        timeWindow: {
          startHour: op.timeWindow.startHour,
          endHour: op.timeWindow.endHour
        },
        assignedResourceId: op.assignedResourceId,
        assignedStaffId: op.assignedStaffId
      })),
      createdAt: {
        day: operationPlan.createdAt.day,
        month: operationPlan.createdAt.month,
        year: operationPlan.createdAt.year
      },
      changeLogs: operationPlan.changeLogs.map(cl => ({
        date: { day: cl.date.day, month: cl.date.month, year: cl.date.year },
        author: cl.author.value,
        reason: cl.reason
      })),
      groupId: operationPlan.groupId
    };
  }

  /**
   * Converts a DTO to domain OperationPlan (for creating new plans from API input).
   * @param dto - The OperationPlan DTO.
   * @param id - Optional existing ID.
   * @returns Result containing OperationPlan or error message.
   */
  public static toDomainFromDTO(dto: IOperationPlanDTO, id?: string): OperationPlan | null {
    // Create DateVO for day
    const dayResult = DateVO.createFromParts(dto.day.day, dto.day.month, dto.day.year);
    if (dayResult.isFailure) {
      console.error('[OperationPlanMap] Failed to create day DateVO:', dayResult.error);
      return null;
    }

    // Create DateVO for createdAt (allow past dates for audit/historical records)
    const createdAtResult = DateVO.createFromParts(
      dto.createdAt.day,
      dto.createdAt.month,
      dto.createdAt.year,
      true // allowPastDates = true for createdAt
    );
    if (createdAtResult.isFailure) {
      console.error('[OperationPlanMap] Failed to create createdAt DateVO:', createdAtResult.error);
      return null;
    }

    // Create AuthorID
    const authorResult = AuthorID.create(dto.author);
    if (authorResult.isFailure) {
      console.error('[OperationPlanMap] Failed to create AuthorID:', authorResult.error);
      return null;
    }

    // Create Algorithm
    const algorithmResult = Algorithm.create(dto.algorithm);
    if (algorithmResult.isFailure) {
      console.error('[OperationPlanMap] Failed to create Algorithm:', algorithmResult.error);
      return null;
    }

    // Convert docks
    const docks: Dock[] = [];
    for (const dockDto of dto.docks || []) {
      const dock = OperationPlanMap.dockDTOToDomain(dockDto);
      if (dock === null) {
        console.error('[OperationPlanMap] Failed to create Dock from DTO:', dockDto);
        return null;
      }
      docks.push(dock);
    }

    // Pre-validate cross-references: ensure resources/staff/operations reference known docks
    const dockIds = new Set(docks.map(d => d.dockId));

    // Validate resources reference existing docks
    for (const resDto of dto.resources || []) {
      if (!dockIds.has(resDto.dockId)) {
        console.error(`[OperationPlanMap] Resource '${resDto.resourceId}' references unknown dock ID: ${resDto.dockId}`);
        return null;
      }
    }

    // Validate staff reference existing docks
    for (const staffDto of dto.staff || []) {
      if (!dockIds.has(staffDto.dockId)) {
        console.error(`[OperationPlanMap] Staff '${staffDto.staffId}' references unknown dock ID: ${staffDto.dockId}`);
        return null;
      }
    }

    // Validate operations reference existing docks and resources/staff (by ID presence in DTO arrays)
    const resourceIds = new Set((dto.resources || []).map(r => r.resourceId));
    const staffIds = new Set((dto.staff || []).map(s => s.staffId));
    for (const opDto of dto.operations || []) {
      if (!dockIds.has(opDto.dockId)) {
        console.error(`[OperationPlanMap] Operation for imo '${opDto.imo}' references unknown dock ID: ${opDto.dockId}`);
        return null;
      }
      if (opDto.assignedResourceId && !resourceIds.has(opDto.assignedResourceId)) {
        console.error(`[OperationPlanMap] Operation for imo '${opDto.imo}' references unknown resource ID: ${opDto.assignedResourceId}`);
        return null;
      }
      if (opDto.assignedStaffId && !staffIds.has(opDto.assignedStaffId)) {
        console.error(`[OperationPlanMap] Operation for imo '${opDto.imo}' references unknown staff ID: ${opDto.assignedStaffId}`);
        return null;
      }
    }

    // Convert resources
    const resources: Resource[] = [];
    for (const resDto of dto.resources || []) {
      const resource = OperationPlanMap.resourceDTOToDomain(resDto);
      if (resource === null) {
        console.error('[OperationPlanMap] Failed to create Resource from DTO:', resDto);
        return null;
      }
      resources.push(resource);
    }

    // Convert staff
    const staff: Staff[] = [];
    for (const staffDto of dto.staff || []) {
      const staffMember = OperationPlanMap.staffDTOToDomain(staffDto);
      if (staffMember === null) {
        console.error('[OperationPlanMap] Failed to create Staff from DTO:', staffDto);
        return null;
      }
      staff.push(staffMember);
    }

    // Convert operations
    const operations: Operation[] = [];
    for (const opDto of dto.operations) {
      const operation = OperationPlanMap.operationDTOToDomain(opDto);
      if (operation === null) {
        console.error('[OperationPlanMap] Failed to create Operation from DTO:', opDto);
        return null;
      }
      operations.push(operation);
    }

    // Convert changeLogs DTOs if present
    const changeLogs: { date: DateVO; author: AuthorID; reason: string }[] = [];
    for (const clDto of (dto.changeLogs || [])) {
      const dateResult = DateVO.createFromParts(clDto.date.day, clDto.date.month, clDto.date.year, true);
      if (dateResult.isFailure) {
        console.error('[OperationPlanMap] Failed to create ChangeLog date VO:', dateResult.error);
        return null;
      }
      const authorResult = AuthorID.create(clDto.author);
      if (authorResult.isFailure) {
        console.error('[OperationPlanMap] Failed to create ChangeLog author:', authorResult.error);
        return null;
      }
      changeLogs.push({ date: dateResult.getValue(), author: authorResult.getValue(), reason: clDto.reason });
    }

    // Create OperationPlan aggregate
    const operationPlanResult = OperationPlan.create(
      {
        imo: dto.imo,
        day: dayResult.getValue(),
        author: authorResult.getValue(),
        algorithm: algorithmResult.getValue(),
        docks,
        resources,
        staff,
        operations,
        createdAt: createdAtResult.getValue(),
        groupId: dto.groupId
      },
      id ? new UniqueEntityID(id) : undefined
    );

    if (operationPlanResult.isFailure) {
      console.error('[OperationPlanMap] Failed to create OperationPlan:', operationPlanResult.error);
      return null;
    }
    const operationPlan = operationPlanResult.getValue();
    if (changeLogs.length > 0) {
      // append the parsed change logs into the created operation plan
      // the aggregate stores changeLogs in props directly
      (operationPlan as any).props.changeLogs = changeLogs;
    }
    return operationPlan;
  }

  /**
   * Converts a dock DTO to a Dock value object.
   */
  private static dockDTOToDomain(dto: IDockDTO): Dock | null {
    const dockResult = Dock.create({ dockId: dto.dockId });
    if (dockResult.isFailure) {
      console.error('[OperationPlanMap] Failed to create Dock:', dockResult.error);
      return null;
    }
    return dockResult.getValue();
  }

  /**
   * Converts a resource DTO to a Resource value object.
   */
  private static resourceDTOToDomain(dto: IResourceDTO): Resource | null {
    const resourceResult = Resource.create({
      resourceId: dto.resourceId,
      dockId: dto.dockId,
      assignedStaffId: dto.assignedStaffId
    });
    if (resourceResult.isFailure) {
      console.error('[OperationPlanMap] Failed to create Resource:', resourceResult.error);
      return null;
    }
    return resourceResult.getValue();
  }

  /**
   * Converts a staff DTO to a Staff value object.
   */
  private static staffDTOToDomain(dto: IStaffDTO): Staff | null {
    const staffResult = Staff.create({
      staffId: dto.staffId,
      dockId: dto.dockId,
      assignedResourceId: dto.assignedResourceId
    });
    if (staffResult.isFailure) {
      console.error('[OperationPlanMap] Failed to create Staff:', staffResult.error);
      return null;
    }
    return staffResult.getValue();
  }

  /**
   * Converts an operation DTO to an Operation value object.
   */
  private static operationDTOToDomain(dto: IOperationDTO): Operation | null {
    const operationTypeResult = OperationType.create(dto.operationType);
    if (operationTypeResult.isFailure) {
      console.error('[OperationPlanMap] Failed to create OperationType:', operationTypeResult.error);
      return null;
    }

    const timeWindowResult = TimeWindow.create(
      dto.timeWindow.startHour,
      dto.timeWindow.endHour
    );
    if (timeWindowResult.isFailure) {
      console.error('[OperationPlanMap] Failed to create TimeWindow:', timeWindowResult.error);
      return null;
    }

    const operationResult = Operation.create({
      imo: dto.imo,
      operationType: operationTypeResult.getValue(),
      dockId: dto.dockId,
      timeWindow: timeWindowResult.getValue(),
      assignedResourceId: dto.assignedResourceId,
      assignedStaffId: dto.assignedStaffId
    });
    if (operationResult.isFailure) {
      console.error('[OperationPlanMap] Failed to create Operation:', operationResult.error);
      return null;
    }

    return operationResult.getValue();
  }
}

