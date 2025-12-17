import { ICargoManifestDTO, IDateDTO } from '../dto/operation-plan.dto';
import { ScheduleRowModel } from '../models/operation-plan.model';

/** Map a UI ScheduleRowModel to the backend ICargoManifestDTO expected by /generate */
export function mapScheduleRowToCargoManifestDTO(
  row: ScheduleRowModel,
  author: string,
  selectedDateISO?: string,
  algorithm = 'Heuristic'
): ICargoManifestDTO {

  // build date
  let day: IDateDTO;
  if (selectedDateISO) {
    const [y, m, d] = selectedDateISO.split('-').map((v) => Number(v));
    day = { day: d, month: m, year: y };
  } else {
    const now = new Date();
    day = { day: now.getDate(), month: now.getMonth() + 1, year: now.getFullYear() };
  }

  const preparingTimeHours = 1;
  const unloadingTimeHours = typeof row.unloadHours === 'number' ? row.unloadHours : 0;
  const loadingTimeHours = typeof row.loadHours === 'number' ? row.loadHours : 0;
  const totalTimeHours = preparingTimeHours + unloadingTimeHours + loadingTimeHours;

  const startHour =
    typeof row.requestedArrivalHour === 'number'
      ? row.requestedArrivalHour
      : typeof row.actualArrivalHour === 'number'
      ? row.actualArrivalHour
      : 0;

  return {
    imo: String(row.vesselIMO),
    day,
    author,
    algorithm,
    dockId: row.dock ?? '',
    resourceId: row.crane ?? '',
    staffId: Array.isArray(row.staffIds) && row.staffIds.length > 0 ? row.staffIds[0] : row.staff ?? '',
    totalTimeHours,
    preparingTimeHours,
    unloadingTimeHours,
    loadingTimeHours,
    startHour,
  } as ICargoManifestDTO;
}
