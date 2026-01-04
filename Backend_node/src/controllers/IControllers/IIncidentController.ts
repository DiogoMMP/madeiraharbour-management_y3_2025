import type {Request, Response, NextFunction} from 'express';

export default interface IIncidentController {
  /** POST /api/incidents - create an incident */
  createIncident(req: Request, res: Response, next: NextFunction): Promise<Response | void>;
  /** PUT /api/incidents - update an incident */
  updateIncident(req: Request, res: Response, next: NextFunction): Promise<Response | void>;
  /** GET /api/incidents - get all incidents */
  getAllIncidents(req: Request, res: Response, next: NextFunction): Promise<Response | void>;
  /** GET /api/incidents/:id - get incident by id */
  getIncidentById(req: Request, res: Response, next: NextFunction): Promise<Response | void>;
  /** GET /api/incidents/filtered - get filtered incidents */
  getFilteredIncidents(req: Request, res: Response, next: NextFunction): Promise<Response | void>;
  /** GET /api/incidents/date-range - get incidents by date range */
  getByDateRange(req: Request, res: Response, next: NextFunction): Promise<Response | void>;
  /** GET /api/incidents/severity - get incidents by severity */
  getBySeverity(req: Request, res: Response, next: NextFunction): Promise<Response | void>;
  /** GET /api/incidents/status - get incidents by status */
  getByStatus(req: Request, res: Response, next: NextFunction): Promise<Response | void>;
  /** GET /api/incidents/type - get incidents by incidentTypeId */
  getByType(req: Request, res: Response, next: NextFunction): Promise<Response | void>;
  /** GET /api/incidents/vve - get incidents by VVE domain id */
  getByVve(req: Request, res: Response, next: NextFunction): Promise<Response | void>;
  /** DELETE /api/incidents/:id - delete incident by id */
  deleteIncident(req: Request, res: Response, next: NextFunction): Promise<Response | void>;
}
