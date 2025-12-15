import { Mapper } from "../core/infra/Mapper.js";
import { OperationPlan } from "../domain/OperationPlan/Entities/OperationPlan.js";
import { DateVO } from "../domain/Shared/Date.js";
import { AuthorID } from "../domain/Shared/AuthorID.js";
import { Algorithm } from "../domain/OperationPlan/ValueObjects/Algorithm.js";
import { Operation } from "../domain/OperationPlan/ValueObjects/Operation.js";
import { TimeWindow } from "../domain/OperationPlan/ValueObjects/TimeWindow.js";
import { AssignedResource } from "../domain/OperationPlan/ValueObjects/AssignedResource.js";
import type { ResourceType } from "../domain/OperationPlan/ValueObjects/AssignedResource.js";
import { UniqueEntityID } from "../core/domain/UniqueEntityID.js";
import type { IOperationPlanPersistence, IOperationPersistence } from "../dataschema/IOperationPlanPersistence.js";
import type IOperationPlanDTO from "../dto/IOperationPlanDTO.js";
import type { IOperationDTO } from "../dto/IOperationPlanDTO.js";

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
  public static async toDomain(raw: any): Promise<OperationPlan | null> {
    // Create DateVO for day
    const dayResult = DateVO.createFromParts(raw.day.day, raw.day.month, raw.day.year);
    if (dayResult.isFailure) return null;

    // Create DateVO for createdAt
    const createdAtResult = DateVO.createFromParts(
      raw.createdAt.day,
      raw.createdAt.month,
      raw.createdAt.year,
      false
    );
    if (createdAtResult.isFailure) return null;

    // Create AuthorID
    const authorResult = AuthorID.create(raw.author);
    if (authorResult.isFailure) return null;

    // Create Algorithm
    const algorithmResult = Algorithm.create(raw.algorithm);
    if (algorithmResult.isFailure) return null;

    // Convert operations
    const operations: Operation[] = [];
    for (const opRaw of raw.operations) {
      const operation = OperationPlanMap.operationToDomain(opRaw);
      if (operation === null) return null;
      operations.push(operation);
    }

    // Create OperationPlan aggregate
    const operationPlanResult = OperationPlan.create(
      {
        day: dayResult.getValue(),
        author: authorResult.getValue(),
        algorithm: algorithmResult.getValue(),
        operations,
        createdAt: createdAtResult.getValue()
      },
      new UniqueEntityID(raw.domainId)
    );

    operationPlanResult.isFailure ? console.log(operationPlanResult.error) : '';

    return operationPlanResult.isSuccess ? operationPlanResult.getValue() : null;
  }

  /**
   * Converts a raw operation persistence object to an Operation value object.
   */
  private static operationToDomain(raw: IOperationPersistence): Operation | null {
    const timeWindowResult = TimeWindow.create(
      raw.timeWindow.startHour,
      raw.timeWindow.endHour
    );
    if (timeWindowResult.isFailure) return null;

    const assignedResourceResult = AssignedResource.create({
      resourceId: raw.assignedResource.resourceId,
      type: raw.assignedResource.type as ResourceType,
      quantity: raw.assignedResource.quantity
    });
    if (assignedResourceResult.isFailure) return null;

    const operationResult = Operation.create({
      imo: raw.imo,
      timeWindow: timeWindowResult.getValue(),
      assignedResource: assignedResourceResult.getValue()
    });
    if (operationResult.isFailure) return null;

    return operationResult.getValue();
  }

  /**
   * Converts an OperationPlan domain object to a persistence document.
   * @param operationPlan - The OperationPlan domain object.
   * @returns The persistence document for MongoDB.
   */
  public static toPersistence(operationPlan: OperationPlan): any {
    return {
      // Don't include _id - let MongoDB generate it automatically
      domainId: operationPlan.id.toString(),
      day: {
        day: operationPlan.day.day,
        month: operationPlan.day.month,
        year: operationPlan.day.year
      },
      author: operationPlan.author.value,
      algorithm: operationPlan.algorithm.value,
      operations: operationPlan.operations.map(op => ({
        imo: op.imo,
        timeWindow: {
          startHour: op.timeWindow.startHour,
          endHour: op.timeWindow.endHour
        },
        assignedResource: {
          resourceId: op.assignedResource.resourceId,
          type: op.assignedResource.type,
          quantity: op.assignedResource.quantity
        }
      })),
      createdAt: {
        day: operationPlan.createdAt.day,
        month: operationPlan.createdAt.month,
        year: operationPlan.createdAt.year
      }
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
      day: {
        day: operationPlan.day.day,
        month: operationPlan.day.month,
        year: operationPlan.day.year
      },
      author: operationPlan.author.value,
      algorithm: operationPlan.algorithm.value,
      operations: operationPlan.operations.map(op => ({
        imo: op.imo,
        timeWindow: {
          startHour: op.timeWindow.startHour,
          endHour: op.timeWindow.endHour
        },
        assignedResource: {
          resourceId: op.assignedResource.resourceId,
          type: op.assignedResource.type,
          quantity: op.assignedResource.quantity
        }
      })),
      createdAt: {
        day: operationPlan.createdAt.day,
        month: operationPlan.createdAt.month,
        year: operationPlan.createdAt.year
      }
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

    // Create OperationPlan aggregate
    const operationPlanResult = OperationPlan.create(
      {
        day: dayResult.getValue(),
        author: authorResult.getValue(),
        algorithm: algorithmResult.getValue(),
        operations,
        createdAt: createdAtResult.getValue()
      },
      id ? new UniqueEntityID(id) : undefined
    );

    if (operationPlanResult.isFailure) {
      console.error('[OperationPlanMap] Failed to create OperationPlan:', operationPlanResult.error);
      return null;
    }
    return operationPlanResult.getValue();
  }

  /**
   * Converts an operation DTO to an Operation value object.
   */
  private static operationDTOToDomain(dto: IOperationDTO): Operation | null {
    const timeWindowResult = TimeWindow.create(dto.timeWindow.startHour, dto.timeWindow.endHour);
    if (timeWindowResult.isFailure) {
      console.error('[OperationPlanMap] Failed to create TimeWindow:', timeWindowResult.error);
      return null;
    }

    const assignedResourceResult = AssignedResource.create({
      resourceId: dto.assignedResource.resourceId,
      type: dto.assignedResource.type as ResourceType,
      quantity: dto.assignedResource.quantity
    });
    if (assignedResourceResult.isFailure) {
      console.error('[OperationPlanMap] Failed to create AssignedResource:', assignedResourceResult.error);
      return null;
    }

    const operationResult = Operation.create({
      imo: dto.imo,
      timeWindow: timeWindowResult.getValue(),
      assignedResource: assignedResourceResult.getValue()
    });
    if (operationResult.isFailure) {
      console.error('[OperationPlanMap] Failed to create Operation:', operationResult.error);
      return null;
    }

    return operationResult.getValue();
  }
}

