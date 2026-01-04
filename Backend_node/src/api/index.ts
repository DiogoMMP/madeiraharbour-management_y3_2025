import { Router } from 'express';
import oemRoute from './routes/oemRoute.js';
import operationPlanRoute from './routes/operationPlanRoute.js';
import vvnRoute from './routes/vvnRoute.js';
import incidentTypeRoute from "./routes/incidentTypeRoute.js";
import vveRoute from './routes/vveRoute.js';
import complementaryTaskCategoryRoute from "./routes/complementaryTaskCategoryRoute.js";
import complementaryTaskRecordRoute from "./routes/complementaryTaskRecordRoute.js";
import incidentRoute from './routes/incidentRoute.js';

export default () => {
	const app = Router();

	// Register OEM routes with authentication
	oemRoute(app);

	// Register OperationPlan routes with authentication
	operationPlanRoute(app);

	// Register Incident routes
	incidentRoute(app);

	// Register IncidentType routes with authentication
	incidentTypeRoute(app);

	// Register ComplementaryTaskCategory routes with authentication
	complementaryTaskCategoryRoute(app);

	// Register ComplementaryTaskRecord routes with authentication
	complementaryTaskRecordRoute(app);

	// Register VVN routes with authentication
	vvnRoute(app);

	// Register VVE routes with authentication
	vveRoute(app);

	return app
}
