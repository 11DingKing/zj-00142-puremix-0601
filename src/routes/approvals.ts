import { Router, Request, Response } from "express";
import {
  getApprovalRoles,
  getApprovalWithDetails,
  getProductApprovalStatus,
  createApproval,
  signApproval,
  finalizeFormula,
} from "../services/approvalService";
import { runQuery, getQuery, allQuery } from "../db/connection";
import { Formula } from "../types";
import { getLastApprovedBaselineVersion } from "../services/formulaCalculationService";

export const approvalRoutes = Router();

approvalRoutes.get("/roles", async (req: Request, res: Response) => {
  try {
    const roles = await getApprovalRoles();
    res.json(roles);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

approvalRoutes.get(
  "/formula/:formulaId",
  async (req: Request, res: Response) => {
    try {
      const { formulaId } = req.params;
      const approval = await getApprovalWithDetails(parseInt(formulaId));
      if (!approval) {
        res.status(404).json({ error: "该配方尚未启动会签流程" });
        return;
      }
      res.json(approval);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  },
);

approvalRoutes.get(
  "/product/:productId",
  async (req: Request, res: Response) => {
    try {
      const { productId } = req.params;
      const status = await getProductApprovalStatus(parseInt(productId));
      if (!status) {
        res.status(404).json({ error: "产品不存在或尚无配方" });
        return;
      }
      res.json(status);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  },
);

approvalRoutes.post(
  "/formula/:formulaId/start",
  async (req: Request, res: Response) => {
    try {
      const { formulaId } = req.params;
      const { submitted_by } = req.body;

      const formula = await getQuery<Formula>(
        "SELECT * FROM formulas WHERE id = ?",
        [formulaId],
      );
      if (!formula) {
        res.status(404).json({ error: "配方不存在" });
        return;
      }

      const existing = await getQuery(
        "SELECT * FROM formula_approvals WHERE formula_id = ?",
        [formulaId],
      );
      if (existing) {
        res.status(400).json({ error: "该配方已启动会签流程" });
        return;
      }

      const baselineVersion = await getLastApprovedBaselineVersion(
        formula.product_id,
        formula.version,
      );
      const approval = await createApproval(
        parseInt(formulaId),
        submitted_by || "系统",
        baselineVersion ?? undefined,
      );

      res.status(201).json({
        message: "会签流程已启动",
        approval,
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  },
);

approvalRoutes.post(
  "/formula/:formulaId/sign",
  async (req: Request, res: Response) => {
    try {
      const { formulaId } = req.params;
      const { action, signer_name, comments } = req.body;

      if (!action || !["通过", "驳回"].includes(action)) {
        res.status(400).json({ error: '操作类型必须是"通过"或"驳回"' });
        return;
      }

      if (!signer_name) {
        res.status(400).json({ error: "签署人姓名必填" });
        return;
      }

      const result = await signApproval(
        parseInt(formulaId),
        action as "通过" | "驳回",
        signer_name,
        comments,
      );

      let message = "";
      if (action === "驳回") {
        message = "已驳回，配方已退回研发修改";
      } else if (result.status === "已通过") {
        message = "所有角色已签通过，配方已定稿";
      } else {
        message = `已签通过，流转至下一角色: ${result.next_role?.name}`;
      }

      res.json({ message, approval: result });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  },
);

approvalRoutes.post(
  "/formula/:formulaId/finalize",
  async (req: Request, res: Response) => {
    try {
      const { formulaId } = req.params;
      await finalizeFormula(parseInt(formulaId));
      res.json({ message: "配方已正式定稿，可进入下一研发阶段" });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  },
);

approvalRoutes.get("/summary", async (req: Request, res: Response) => {
  try {
    const stats = await allQuery<any>(`
      SELECT
        fa.status,
        ar.name as current_role,
        COUNT(DISTINCT fa.id) as count,
        GROUP_CONCAT(p.name) as products
      FROM formula_approvals fa
      JOIN formulas f ON fa.formula_id = f.id
      JOIN products p ON f.product_id = p.id
      LEFT JOIN approval_roles ar ON fa.current_role_id = ar.id
      GROUP BY fa.status, ar.name
      ORDER BY fa.status, ar.order_index
    `);

    res.json(stats);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});
