import { Router } from "express";

import { authRouter } from "./auth.routes";
import memberOrganizationRoutes from "./member-organization.route";
import userAccessRoutes from "./user-access.route";
import settingsRoutes from "./settings.route";
import workflowRoutes from "./workflow.route";
import assessmentRoutes from "./assessment.route";
import dashboardRoutes from "./dashboard.route";
import billingRoutes     from "./billing.route";
import orgProjectRoutes  from "./org-project.route";
import externalRoutes    from "./external.route";
import bluecollarRequestsRoutes, { bluecollarLogsRouter } from "./bluecollar-requests.route";
import webhookRoutes from "./webhook.route";
import apiKeyRoutes      from "./api-key.route";

export const apiRoutes = Router();
apiRoutes.use("/auth", authRouter);
apiRoutes.use("/member-organization", memberOrganizationRoutes);
apiRoutes.use("/user-access", userAccessRoutes);
apiRoutes.use("/settings", settingsRoutes);
apiRoutes.use("/workflows", workflowRoutes);
apiRoutes.use("/assessments", assessmentRoutes);
apiRoutes.use("/dashboard", dashboardRoutes);
apiRoutes.use("/billing", billingRoutes);
apiRoutes.use("/projects", orgProjectRoutes);
apiRoutes.use("/external", externalRoutes);
apiRoutes.use("/bluecollar/requests", bluecollarRequestsRoutes);
apiRoutes.use("/bluecollar/logs", bluecollarLogsRouter);
// No auth — Meta calls this directly from their servers
apiRoutes.use("/webhooks", webhookRoutes);
apiRoutes.use("/api-keys", apiKeyRoutes);
