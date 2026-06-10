import { runQuery, getQuery, allQuery } from "../db/connection";
import {
  ApprovalRole,
  FormulaApproval,
  ApprovalRecord,
  FormulaApprovalWithDetails,
  ApprovalAction,
  ApprovalStatus,
  FormulaIngredient,
} from "../types";
import { validateFormula } from "./formulaValidator";

export const getApprovalRoles = async (): Promise<ApprovalRole[]> => {
  return allQuery<ApprovalRole>(
    "SELECT * FROM approval_roles ORDER BY order_index ASC",
  );
};

export const getApprovalByFormulaId = async (
  formulaId: number,
): Promise<FormulaApproval | undefined> => {
  return getQuery<FormulaApproval>(
    "SELECT * FROM formula_approvals WHERE formula_id = ?",
    [formulaId],
  );
};

export const getApprovalWithDetails = async (
  formulaId: number,
): Promise<FormulaApprovalWithDetails | undefined> => {
  const approval = await getQuery<any>(
    `SELECT fa.*, ar.code as current_role_code, ar.name as current_role_name,
            ar.order_index as current_role_order, ar.description as current_role_desc
     FROM formula_approvals fa
     LEFT JOIN approval_roles ar ON fa.current_role_id = ar.id
     WHERE fa.formula_id = ?`,
    [formulaId],
  );

  if (!approval) return undefined;

  const records = await allQuery<any>(
    `SELECT apr.*, ar.code as role_code, ar.name as role_name,
            ar.order_index as role_order, ar.description as role_desc
     FROM approval_records apr
     JOIN approval_roles ar ON apr.role_id = ar.id
     WHERE apr.approval_id = ?
     ORDER BY ar.order_index ASC`,
    [approval.id],
  );

  const allRoles = await getApprovalRoles();
  const signedRoleIds = records.map((r: any) => r.role_id);
  const nextRole = allRoles.find(
    (r: ApprovalRole) => !signedRoleIds.includes(r.id),
  );

  const mappedRecords: ApprovalRecord[] = records.map((r: any) => ({
    id: r.id,
    approval_id: r.approval_id,
    role_id: r.role_id,
    signer_name: r.signer_name,
    action: r.action,
    comments: r.comments,
    signed_at: r.signed_at,
    role: {
      id: r.role_id,
      code: r.role_code,
      name: r.role_name,
      order_index: r.role_order,
      description: r.role_desc,
    },
  }));

  const result: FormulaApprovalWithDetails = {
    id: approval.id,
    formula_id: approval.formula_id,
    baseline_version: approval.baseline_version,
    status: approval.status,
    current_role_id: approval.current_role_id,
    submitted_by: approval.submitted_by,
    submitted_at: approval.submitted_at,
    completed_at: approval.completed_at,
    current_role: approval.current_role_id
      ? {
          id: approval.current_role_id,
          code: approval.current_role_code,
          name: approval.current_role_name,
          order_index: approval.current_role_order,
          description: approval.current_role_desc,
        }
      : undefined,
    records: mappedRecords,
    next_role: nextRole,
    can_sign: approval.status === "会签中" && nextRole !== undefined,
  };

  return result;
};

export const getProductApprovalStatus = async (
  productId: number,
): Promise<any> => {
  const latestFormula = await getQuery<any>(
    `SELECT f.*, fa.status as approval_status, fa.current_role_id,
            ar.name as current_role_name
     FROM formulas f
     LEFT JOIN formula_approvals fa ON f.id = fa.formula_id
     LEFT JOIN approval_roles ar ON fa.current_role_id = ar.id
     WHERE f.product_id = ?
     ORDER BY f.version DESC
     LIMIT 1`,
    [productId],
  );

  if (!latestFormula) return null;

  const approvalDetails = latestFormula.id
    ? await getApprovalWithDetails(latestFormula.id)
    : null;

  return {
    formula_id: latestFormula.id,
    version: latestFormula.version,
    approval_status: latestFormula.approval_status || "待会签",
    current_role: latestFormula.current_role_name,
    approved_count:
      approvalDetails?.records?.filter(
        (r: ApprovalRecord) => r.action === "通过",
      ).length || 0,
    total_roles: 3,
    records: approvalDetails?.records || [],
  };
};

export const createApproval = async (
  formulaId: number,
  submittedBy: string,
  baselineVersion?: number,
): Promise<FormulaApproval> => {
  const roles = await getApprovalRoles();
  const firstRole = roles[0];

  const result: any = await runQuery(
    `INSERT INTO formula_approvals (formula_id, baseline_version, status, current_role_id, submitted_by)
     VALUES (?, ?, '会签中', ?, ?)`,
    [formulaId, baselineVersion || null, firstRole.id, submittedBy],
  );

  const approval = await getQuery<FormulaApproval>(
    "SELECT * FROM formula_approvals WHERE id = ?",
    [result.lastID],
  );

  return approval!;
};

export const signApproval = async (
  formulaId: number,
  action: ApprovalAction,
  signerName: string,
  comments?: string,
): Promise<FormulaApprovalWithDetails> => {
  const approval = await getQuery<any>(
    "SELECT * FROM formula_approvals WHERE formula_id = ?",
    [formulaId],
  );

  if (!approval) {
    throw new Error("该配方未启动会签流程");
  }

  if (approval.status !== "会签中") {
    throw new Error(`当前状态为"${approval.status}"，无法签署`);
  }

  const currentRole = await getQuery<ApprovalRole>(
    "SELECT * FROM approval_roles WHERE id = ?",
    [approval.current_role_id],
  );

  if (!currentRole) {
    throw new Error("当前会签角色不存在");
  }

  const allRoles = await getApprovalRoles();

  await runQuery(
    `INSERT INTO approval_records (approval_id, role_id, signer_name, action, comments)
     VALUES (?, ?, ?, ?, ?)`,
    [approval.id, currentRole.id, signerName, action, comments || null],
  );

  if (action === "驳回") {
    await runQuery(
      "UPDATE formula_approvals SET status = ?, completed_at = CURRENT_TIMESTAMP WHERE id = ?",
      ["已驳回", approval.id],
    );
  } else {
    const allRecords = await allQuery<ApprovalRecord>(
      "SELECT * FROM approval_records WHERE approval_id = ?",
      [approval.id],
    );
    const approvedCount = allRecords.filter((r) => r.action === "通过").length;

    if (approvedCount >= allRoles.length) {
      await runQuery(
        "UPDATE formula_approvals SET status = ?, current_role_id = NULL, completed_at = CURRENT_TIMESTAMP WHERE id = ?",
        ["已通过", approval.id],
      );
    } else {
      const signedRoleIds = allRecords.map((r) => r.role_id);
      const nextRole = allRoles.find((r) => !signedRoleIds.includes(r.id));
      if (nextRole) {
        await runQuery(
          "UPDATE formula_approvals SET current_role_id = ? WHERE id = ?",
          [nextRole.id, approval.id],
        );
      }
    }
  }

  const updated = await getApprovalWithDetails(formulaId);
  return updated!;
};

export const finalizeFormula = async (formulaId: number): Promise<void> => {
  const approval = await getApprovalByFormulaId(formulaId);
  if (!approval) {
    throw new Error("该配方未启动会签流程");
  }
  if (approval.status !== "已通过") {
    throw new Error(`配方会签尚未通过，当前状态: ${approval.status}`);
  }

  await runQuery(
    "UPDATE formula_approvals SET status = ? WHERE formula_id = ?",
    ["已定稿", formulaId],
  );
};

export const getLatestFormulaValidation = async (
  productId: number,
): Promise<any> => {
  const latestFormula = await getQuery<any>(
    `SELECT f.*, fa.status as approval_status
     FROM formulas f
     LEFT JOIN formula_approvals fa ON f.id = fa.formula_id
     WHERE f.product_id = ?
     ORDER BY f.version DESC
     LIMIT 1`,
    [productId],
  );

  if (!latestFormula) {
    return { formula: null, validation: null };
  }

  const ingredients = await allQuery<any>(
    `SELECT fi.*, i.name, i.function, i.is_high_allergen
     FROM formula_ingredients fi
     JOIN ingredients i ON fi.ingredient_id = i.id
     WHERE fi.formula_id = ?`,
    [latestFormula.id],
  );

  const mappedIngredients: FormulaIngredient[] = ingredients.map(
    (ing: any) => ({
      id: ing.id,
      formula_id: ing.formula_id,
      ingredient_id: ing.ingredient_id,
      amount: ing.amount,
      unit: ing.unit,
      ingredient: {
        id: ing.ingredient_id,
        name: ing.name,
        function: ing.function,
        is_high_allergen: ing.is_high_allergen,
        created_at: "",
        updated_at: "",
      },
    }),
  );

  const validation = validateFormula(mappedIngredients);
  return { formula: latestFormula, validation };
};

export const getProductTrialStageStatus = async (
  productId: number,
): Promise<any> => {
  const trialStage = await getQuery<any>(
    `SELECT ps.*, st.name, st.order_index
     FROM product_stages ps
     JOIN stage_types st ON ps.stage_type_id = st.id
     WHERE ps.product_id = ? AND st.order_index = 1`,
    [productId],
  );
  return trialStage || null;
};

export const canAdvanceStage = async (
  productId: number,
  targetStageOrder?: number,
): Promise<{ allowed: boolean; reason?: string }> => {
  const latestFormula = await getQuery<any>(
    `SELECT f.*, fa.status as approval_status
     FROM formulas f
     LEFT JOIN formula_approvals fa ON f.id = fa.formula_id
     WHERE f.product_id = ?
     ORDER BY f.version DESC
     LIMIT 1`,
    [productId],
  );

  if (!latestFormula) {
    return { allowed: false, reason: "产品尚无配方" };
  }

  if (!latestFormula.approval_status) {
    return { allowed: false, reason: "最新配方未启动会签" };
  }

  if (
    latestFormula.approval_status !== "已通过" &&
    latestFormula.approval_status !== "已定稿"
  ) {
    const statusMap: Partial<Record<ApprovalStatus, string>> = {
      待会签: "待提交会签",
      会签中: "会签中",
      已驳回: "会签已被驳回",
    };
    const status = latestFormula.approval_status as ApprovalStatus;
    return {
      allowed: false,
      reason: `最新配方${statusMap[status] || latestFormula.approval_status}，需会签通过后方可进入下一阶段`,
    };
  }

  const { validation } = await getLatestFormulaValidation(productId);
  if (validation && !validation.isPassing) {
    return {
      allowed: false,
      reason: `最新配方未通过极简验证：${validation.warnings.join("；")}，需修正配方后方可进入下一阶段`,
    };
  }

  if (targetStageOrder && targetStageOrder > 1) {
    const trialStage = await getProductTrialStageStatus(productId);
    if (!trialStage || trialStage.status !== "达标") {
      return {
        allowed: false,
        reason:
          "小样试制阶段尚未达标，需先完成小样试制并标记为达标后方可进入后续阶段",
      };
    }
  }

  return { allowed: true };
};
