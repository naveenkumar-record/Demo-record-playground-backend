import { Request, Response } from "express";
import {
  createAssignmentService,
  listAssignmentsService,
  listOrgAssignmentsService,
  checkDuplicatesService,
  getAssignmentDetailService,
  getCandidateSessionService,
} from "../services/assessmentAssignment.service";

// POST /assessments/:assessmentId/assign
export const createAssignment = async (req: Request, res: Response): Promise<void> => {
  try {
    const { assessmentId } = req.params as { assessmentId: string };
    const { orgId, batchName, tag, candidates, mode } = req.body;

    const assignment = await createAssignmentService({
      assessmentId,
      orgId,
      mode: mode ?? "live",
      batchName,
      tag,
      candidates,
    });

    res.status(201).json({
      success: true,
      message: "Assessment assigned successfully",
      data: { assignment },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create assignment";
    res.status(500).json({ success: false, message });
  }
};

// GET /assessments/:assessmentId/assignments
export const listAssignments = async (req: Request, res: Response): Promise<void> => {
  try {
    const { assessmentId } = req.params as { assessmentId: string };
    const { orgId, mode } = req.query as { orgId: string; mode?: "test" | "live" };

    const assignments = await listAssignmentsService(assessmentId, orgId, mode ?? "live");

    res.status(200).json({
      success: true,
      message: "Assignments fetched successfully",
      data: { assignments, total: assignments.length },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to fetch assignments";
    res.status(500).json({ success: false, message });
  }
};

// GET /assessments/assignments?orgId=xxx  (all org-wide assignments)
export const listOrgAssignments = async (req: Request, res: Response): Promise<void> => {
  try {
    const orgId     = req.query.orgId     as string;
    const mode      = (req.query.mode     as "test" | "live" | undefined) ?? "live";
    const projectId = req.query.projectId as string | undefined;
    const assignments = await listOrgAssignmentsService(orgId, mode, projectId);
    res.status(200).json({
      success: true,
      message: "Assignments fetched successfully",
      data: { assignments, total: assignments.length },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to fetch assignments";
    res.status(500).json({ success: false, message });
  }
};

// GET /assessments/assignments/:assignmentId?orgId=xxx
export const getAssignmentDetail = async (req: Request, res: Response): Promise<void> => {
  try {
    const { assignmentId } = req.params as { assignmentId: string };
    const orgId = req.query.orgId as string;
    const mode  = (req.query.mode as "test" | "live" | undefined) ?? "live";

    const assignment = await getAssignmentDetailService(assignmentId, orgId, mode);
    if (!assignment) {
      res.status(404).json({ success: false, message: "Assignment not found" });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Assignment fetched successfully",
      data: { assignment },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to fetch assignment";
    res.status(500).json({ success: false, message });
  }
};

// POST /assessments/:assessmentId/assign/check
export const checkDuplicates = async (req: Request, res: Response): Promise<void> => {
  try {
    const { assessmentId } = req.params as { assessmentId: string };
    const { orgId, emails } = req.body;

    const alreadyAssigned = await checkDuplicatesService(assessmentId, orgId, emails);

    res.status(200).json({
      success: true,
      message: "Duplicate check complete",
      data: { alreadyAssigned },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Duplicate check failed";
    res.status(500).json({ success: false, message });
  }
};

// GET /assessments/candidate-session/:candidateId
export const getCandidateSession = async (req: Request, res: Response): Promise<void> => {
  try {
    const { candidateId } = req.params as { candidateId: string };
    const mode = (req.query.mode as "test" | "live") ?? "live";
    const session = await getCandidateSessionService(candidateId, mode);
    if (!session) {
      res.status(404).json({ success: false, message: "Session not found" });
      return;
    }
    res.status(200).json({
      success: true,
      message: "Session fetched successfully",
      data: { session },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to fetch session";
    res.status(500).json({ success: false, message });
  }
};
