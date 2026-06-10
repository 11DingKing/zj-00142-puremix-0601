import { Router, Request, Response } from "express";
import { ProductStage, StageType } from "../types";
import { runQuery, getQuery, allQuery } from "../db/connection";
import { canAdvanceStage } from "../services/approvalService";

export const stageRoutes = Router();

stageRoutes.get("/types", async (req: Request, res: Response) => {
  try {
    const types = await allQuery<StageType>(
      "SELECT * FROM stage_types ORDER BY order_index ASC",
    );
    res.json(types);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

stageRoutes.get("/product/:productId", async (req: Request, res: Response) => {
  try {
    const stages = await allQuery<any>(
      `SELECT ps.*, st.name, st.order_index, st.description
       FROM product_stages ps
       JOIN stage_types st ON ps.stage_type_id = st.id
       WHERE ps.product_id = ?
       ORDER BY st.order_index ASC`,
      [req.params.productId],
    );

    const mappedStages: (ProductStage & { stage_type: StageType })[] =
      stages.map((s) => ({
        id: s.id,
        product_id: s.product_id,
        stage_type_id: s.stage_type_id,
        status: s.status,
        notes: s.notes,
        started_at: s.started_at,
        completed_at: s.completed_at,
        stage_type: {
          id: s.stage_type_id,
          name: s.name,
          order_index: s.order_index,
          description: s.description,
        },
      }));

    const currentStage =
      mappedStages.find((s) => s.status === "进行中") ||
      mappedStages.find((s) => s.status === "未达标") ||
      mappedStages.find((s) => s.status === "未开始");

    const nextStage = mappedStages.find((s) => s.status === "未开始");
    const advanceCheck = nextStage
      ? await canAdvanceStage(
          parseInt(req.params.productId),
          nextStage.stage_type.order_index,
        )
      : { allowed: false };

    res.json({
      stages: mappedStages,
      current_stage: currentStage || null,
      can_advance:
        advanceCheck.allowed &&
        mappedStages.every((s) => s.status !== "未达标") &&
        mappedStages.filter((s) => s.status === "达标").length <
          mappedStages.length,
      advance_reason: advanceCheck.reason || null,
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

stageRoutes.get("/:id", async (req: Request, res: Response) => {
  try {
    const stage = await getQuery<any>(
      `SELECT ps.*, st.name, st.order_index, st.description
       FROM product_stages ps
       JOIN stage_types st ON ps.stage_type_id = st.id
       WHERE ps.id = ?`,
      [req.params.id],
    );

    if (!stage) {
      res.status(404).json({ error: "Stage not found" });
      return;
    }

    const mappedStage: ProductStage & { stage_type: StageType } = {
      id: stage.id,
      product_id: stage.product_id,
      stage_type_id: stage.stage_type_id,
      status: stage.status,
      notes: stage.notes,
      started_at: stage.started_at,
      completed_at: stage.completed_at,
      stage_type: {
        id: stage.stage_type_id,
        name: stage.name,
        order_index: stage.order_index,
        description: stage.description,
      },
    };

    res.json(mappedStage);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

stageRoutes.put("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status, notes } = req.body;

    const validStatuses = ["未开始", "进行中", "达标", "未达标"];
    if (status && !validStatuses.includes(status)) {
      res.status(400).json({
        error: `Invalid status. Must be one of: ${validStatuses.join(", ")}`,
      });
      return;
    }

    const currentStage = await getQuery<any>(
      `SELECT ps.*, st.order_index
       FROM product_stages ps
       JOIN stage_types st ON ps.stage_type_id = st.id
       WHERE ps.id = ?`,
      [id],
    );

    if (!currentStage) {
      res.status(404).json({ error: "Stage not found" });
      return;
    }

    if (status === "进行中" || status === "达标") {
      const previousStages = await allQuery<any>(
        `SELECT ps.*, st.order_index
         FROM product_stages ps
         JOIN stage_types st ON ps.stage_type_id = st.id
         WHERE ps.product_id = ? AND st.order_index < ?`,
        [currentStage.product_id, currentStage.order_index],
      );

      const unpassedPrevious = previousStages.filter(
        (s) => s.status !== "达标",
      );
      if (unpassedPrevious.length > 0) {
        res.status(400).json({
          error: "无法进入此阶段，前序阶段尚未全部达标",
          unpassed_stages: unpassedPrevious.map((s) => s.stage_type_id),
        });
        return;
      }

      const approvalCheck = await canAdvanceStage(
        currentStage.product_id,
        currentStage.order_index,
      );
      if (!approvalCheck.allowed) {
        res.status(400).json({
          error: approvalCheck.reason,
        });
        return;
      }
    }

    let startedAt = currentStage.started_at;
    let completedAt = currentStage.completed_at;

    if (status === "进行中" && currentStage.status === "未开始") {
      startedAt = new Date().toISOString();
    }
    if (status === "达标" && currentStage.status !== "达标") {
      completedAt = new Date().toISOString();
      if (!startedAt) {
        startedAt = new Date().toISOString();
      }
    }

    await runQuery(
      `UPDATE product_stages
       SET status = COALESCE(?, status),
           notes = COALESCE(?, notes),
           started_at = COALESCE(?, started_at),
           completed_at = COALESCE(?, completed_at)
       WHERE id = ?`,
      [status || null, notes || null, startedAt, completedAt, id],
    );

    const updated = await getQuery<any>(
      `SELECT ps.*, st.name, st.order_index, st.description
       FROM product_stages ps
       JOIN stage_types st ON ps.stage_type_id = st.id
       WHERE ps.id = ?`,
      [id],
    );

    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

stageRoutes.post(
  "/product/:productId/start-next",
  async (req: Request, res: Response) => {
    try {
      const { productId } = req.params;
      const { notes } = req.body;

      const stages = await allQuery<any>(
        `SELECT ps.*, st.order_index, st.name
       FROM product_stages ps
       JOIN stage_types st ON ps.stage_type_id = st.id
       WHERE ps.product_id = ?
       ORDER BY st.order_index ASC`,
        [productId],
      );

      if (stages.length === 0) {
        res.status(404).json({ error: "No stages found for this product" });
        return;
      }

      const inProgress = stages.find((s) => s.status === "进行中");
      if (inProgress) {
        res.status(400).json({
          error: `已有阶段进行中: ${inProgress.name}`,
          current_stage_id: inProgress.id,
        });
        return;
      }

      const nextStage = stages.find((s) => s.status === "未开始");
      if (!nextStage) {
        const allPassed = stages.every((s) => s.status === "达标");
        if (allPassed) {
          res.status(200).json({ message: "所有研发阶段已完成" });
        } else {
          res.status(400).json({ error: "存在未达标阶段，请先修正" });
        }
        return;
      }

      const previousStages = stages.filter(
        (s) => s.order_index < nextStage.order_index,
      );
      const unpassedPrevious = previousStages.filter(
        (s) => s.status !== "达标",
      );
      if (unpassedPrevious.length > 0) {
        res.status(400).json({
          error: "前序阶段尚未全部达标",
          unpassed_stages: unpassedPrevious.map((s) => ({
            id: s.id,
            name: s.name,
            status: s.status,
          })),
        });
        return;
      }

      const approvalCheck = await canAdvanceStage(
        parseInt(productId),
        nextStage.order_index,
      );
      if (!approvalCheck.allowed) {
        res.status(400).json({
          error: approvalCheck.reason,
        });
        return;
      }

      const startedAt = new Date().toISOString();
      await runQuery(
        "UPDATE product_stages SET status = ?, notes = COALESCE(?, notes), started_at = ? WHERE id = ?",
        ["进行中", notes || null, startedAt, nextStage.id],
      );

      const updated = await getQuery<any>(
        `SELECT ps.*, st.name, st.order_index, st.description
       FROM product_stages ps
       JOIN stage_types st ON ps.stage_type_id = st.id
       WHERE ps.id = ?`,
        [nextStage.id],
      );

      res.status(200).json({
        message: `已进入阶段: ${nextStage.name}`,
        stage: updated,
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  },
);
