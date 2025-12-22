import { Router } from 'express';
import oemRoute from './routes/oemRoute.js';
import operationPlanRoute from './routes/operationPlanRoute.js';
import vvnRoute from './routes/vvnRoute.js';
import incidentTypeRoute from "./routes/incidentTypeRoute.js";

export default () => {
	const app = Router();

	// Register OEM routes with authentication
	oemRoute(app);

	// Register OperationPlan routes with authentication
	operationPlanRoute(app);

	// Register IncidentType routes with authentication
	incidentTypeRoute(app);

	// Register VVN routes with authentication
	vvnRoute(app);

	return app
}
