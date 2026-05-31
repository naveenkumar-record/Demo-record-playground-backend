import { Request, Response } from "express";
import {
  createAssignmentService,
  listAssignmentsService,
  listOrgAssignmentsService,
  checkDuplicatesService,
  getAssignmentDetailService,
} from "../services/assessmentAssignment.service";

// POST /assessments/:assessmentId/assign
export const createAssignment = async (req: Request, res: Response): Promise<void> => {
  try {
    const { assessmentId } = req.params as { assessmentId: string };
    const { orgId, batchName, tag, candidates } = req.body;

    const assignment = await createAssignmentService({
      assessmentId,
      orgId,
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
    const { orgId } = req.query as { orgId: string };

    const assignments = await listAssignmentsService(assessmentId, orgId);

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
    const orgId = req.query.orgId as string;
    const mode  = req.query.mode  as "test" | "live" | undefined;
    const assignments = await listOrgAssignmentsService(orgId, mode);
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

    const assignment = await getAssignmentDetailService(assignmentId, orgId);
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
