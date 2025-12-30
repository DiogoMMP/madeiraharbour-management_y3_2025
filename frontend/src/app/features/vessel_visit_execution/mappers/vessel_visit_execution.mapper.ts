import { UpdateBerthInfoDTO } from '../dto/vessel_visit_execution.dto';
import { UpdateBerthInfoModel } from '../models/vessel_visit_execution.model';

/**
 * Mappers for Vessel Visit Execution operations
 */

/**
 * Map UI model to UpdateBerthInfoDTO for backend
 * @param model UI model from the update-berth component form
 * @param userId Authenticated user ID
 * @returns UpdateBerthInfoDTO ready for the backend
 */
export function mapModelToUpdateBerthInfoDTO(
  model: UpdateBerthInfoModel,
  userId: string
): UpdateBerthInfoDTO {
  const dto: UpdateBerthInfoDTO = {
    userId
  };

  // Add dockId if provided
  if (model.dockId) {
    dto.dockId = model.dockId;
  }

  // Add actualArrive if provided (convert to ISO string if needed)
  if (model.actualArrive) {
    // If the value is already in ISO format, use it directly
    // Otherwise, convert datetime-local format to ISO
    const dateValue = model.actualArrive;
    dto.actualArrive = dateValue.includes('T') && !dateValue.includes('Z')
      ? new Date(dateValue).toISOString()
      : dateValue;
  }

  // Always include notes field:
  // - If dock changed: contains auto-generated message
  // - If dock didn't change: empty string (backend now accepts optional notes)
  dto.notes = model.notes || '';

  return dto;
}

