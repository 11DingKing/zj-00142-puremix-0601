import {
  Formula,
  FormulaIngredient,
  FormulaValidation,
  FormulaDiff,
  FormulaWithIngredients,
  Ingredient,
  FormulaVersionInfo,
  SlimmingInfo,
  FormulaIterationInfo,
} from "../types";
import { defaultThresholds } from "../db/schema";
import { getQuery, allQuery } from "../db/connection";

const EPSILON = 0.0001;

const amountsAreEqual = (a: number, b: number): boolean => {
  return Math.abs(a - b) < EPSILON;
};

export const validateFormula = (
  ingredients: FormulaIngredient[],
  thresholds = defaultThresholds,
): FormulaValidation => {
  const ingredientCount = ingredients.length;

  const totalAmount = ingredients.reduce(
    (sum, fi) => sum + (fi.amount || 0),
    0,
  );

  const allergenIngredients = ingredients.filter(
    (fi) => fi.ingredient?.is_high_allergen === 1,
  );
  const allergenCount = allergenIngredients.length;
  const totalAllergenAmount = allergenIngredients.reduce(
    (sum, fi) => sum + (fi.amount || 0),
    0,
  );
  const allergenRatio = totalAmount > 0 ? totalAllergenAmount / totalAmount : 0;

  const fragranceIngredients = ingredients.filter(
    (fi) => fi.ingredient?.function === "香精",
  );
  const highRiskFragrances = fragranceIngredients
    .filter((fi) => fi.ingredient?.is_high_allergen === 1)
    .map((fi) => fi.ingredient!);
  const hasHighRiskFragrance = highRiskFragrances.length > 0;

  const exceedsMaxIngredients = ingredientCount > thresholds.maxIngredientCount;
  const exceedsMaxAllergenRatio = allergenRatio >= thresholds.maxAllergenRatio;

  const flaggedIngredients: FormulaIngredient[] = [];
  const warnings: string[] = [];

  if (exceedsMaxIngredients) {
    warnings.push(
      `成分总数 ${ingredientCount} 超过极简阈值 ${thresholds.maxIngredientCount}，建议精简配方`,
    );
  }

  if (exceedsMaxAllergenRatio) {
    warnings.push(
      `致敏原料占比 ${(allergenRatio * 100).toFixed(1)}% 超过阈值 ${thresholds.maxAllergenRatio * 100}%`,
    );
    flaggedIngredients.push(...allergenIngredients);
  }

  if (hasHighRiskFragrance) {
    warnings.push(
      `配方包含高致敏香精: ${highRiskFragrances.map((f) => f.name).join("、")}，建议更换为更温和的替代原料`,
    );
  }

  const uniqueFlagged = new Map<number, FormulaIngredient>();
  allergenIngredients.forEach((ai) => {
    uniqueFlagged.set(ai.id, ai);
  });
  flaggedIngredients.forEach((fi) => {
    uniqueFlagged.set(fi.id, fi);
  });
  const deduplicatedFlagged = Array.from(uniqueFlagged.values());

  const isPassing =
    !exceedsMaxIngredients && !exceedsMaxAllergenRatio && !hasHighRiskFragrance;

  return {
    ingredientCount,
    totalAmount,
    totalAllergenAmount,
    allergenCount,
    allergenRatio,
    hasHighRiskFragrance,
    highRiskFragrances,
    exceedsMaxIngredients,
    exceedsMaxAllergenRatio,
    flaggedIngredients: deduplicatedFlagged,
    warnings,
    isPassing,
  };
};

export const diffFormulas = (
  oldIngredients: FormulaIngredient[],
  newIngredients: FormulaIngredient[],
): FormulaDiff => {
  const oldMap = new Map(oldIngredients.map((fi) => [fi.ingredient_id, fi]));
  const newMap = new Map(newIngredients.map((fi) => [fi.ingredient_id, fi]));

  const added: FormulaIngredient[] = [];
  const removed: FormulaIngredient[] = [];
  const changed: {
    ingredient: Ingredient;
    oldAmount: number;
    newAmount: number;
  }[] = [];

  newIngredients.forEach((fi) => {
    if (!oldMap.has(fi.ingredient_id)) {
      added.push(fi);
    } else {
      const oldFi = oldMap.get(fi.ingredient_id)!;
      const ingredientInfo = fi.ingredient || oldFi.ingredient;
      if (!amountsAreEqual(oldFi.amount, fi.amount) && ingredientInfo) {
        changed.push({
          ingredient: ingredientInfo,
          oldAmount: oldFi.amount,
          newAmount: fi.amount,
        });
      }
    }
  });

  oldIngredients.forEach((fi) => {
    if (!newMap.has(fi.ingredient_id)) {
      removed.push(fi);
    }
  });

  return { added, removed, changed };
};

export const mapDbRowsToFormulaIngredients = (
  rows: Array<{
    id: number;
    formula_id: number;
    ingredient_id: number;
    amount: number;
    unit: string;
    ingredient_name: string;
    ingredient_function: string;
    ingredient_is_high_allergen: number;
  }>,
): FormulaIngredient[] => {
  return rows.map((fi) => ({
    id: fi.id,
    formula_id: fi.formula_id,
    ingredient_id: fi.ingredient_id,
    amount: fi.amount,
    unit: fi.unit,
    ingredient: {
      id: fi.ingredient_id,
      name: fi.ingredient_name,
      function: fi.ingredient_function as any,
      is_high_allergen: fi.ingredient_is_high_allergen,
      created_at: "",
      updated_at: "",
    },
  }));
};

export const mapSimpleDbRowsToFormulaIngredients = (
  rows: Array<{
    id: number;
    formula_id: number;
    ingredient_id: number;
    amount: number;
    unit: string;
    name: string;
    function: string;
    is_high_allergen: number;
  }>,
): FormulaIngredient[] => {
  return rows.map((ing: any) => ({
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
  }));
};

export const getFormulaWithIngredients = async (
  formulaId: number,
): Promise<FormulaWithIngredients | undefined> => {
  const formula = await getQuery<Formula>(
    "SELECT * FROM formulas WHERE id = ?",
    [formulaId],
  );
  if (!formula) return undefined;

  const ingredients = await allQuery<
    FormulaIngredient & {
      ingredient_name: string;
      ingredient_function: string;
      ingredient_is_high_allergen: number;
    }
  >(
    `SELECT fi.*, i.name as ingredient_name, i.function as ingredient_function, i.is_high_allergen as ingredient_is_high_allergen
     FROM formula_ingredients fi
     JOIN ingredients i ON fi.ingredient_id = i.id
     WHERE fi.formula_id = ?`,
    [formulaId],
  );

  const mappedIngredients: FormulaIngredient[] =
    mapDbRowsToFormulaIngredients(ingredients);

  return {
    ...formula,
    ingredients: mappedIngredients,
  };
};

export const calculateValidationImprovements = (
  oldValidation: FormulaValidation,
  newValidation: FormulaValidation,
): {
  ingredientCountReduced: number;
  allergenCountReduced: number;
  allergenRatioReduced: string;
} => {
  return {
    ingredientCountReduced:
      oldValidation.ingredientCount - newValidation.ingredientCount,
    allergenCountReduced:
      oldValidation.allergenCount - newValidation.allergenCount,
    allergenRatioReduced: (
      oldValidation.allergenRatio - newValidation.allergenRatio
    ).toFixed(4),
  };
};

type FormulaWithCounts = Formula & {
  ingredient_count: number;
  allergen_count: number;
  approval_status?: string | null;
};

export const findBaselineFormula = (
  formulas: FormulaWithCounts[],
): FormulaWithCounts | undefined => {
  if (formulas.length === 0) return undefined;

  const approvedFormulas = formulas.filter((f) => {
    const approvalStatus = (f as any).approval_status;
    return approvalStatus === "已通过" || approvalStatus === "已定稿";
  });

  return approvedFormulas.length > 0
    ? approvedFormulas[approvedFormulas.length - 1]
    : formulas[0];
};

export const calculateVersionChanges = (
  formulas: FormulaWithCounts[],
): FormulaVersionInfo[] => {
  const baseline = findBaselineFormula(formulas);

  return formulas.map((f, i) => {
    const prev = i > 0 ? formulas[i - 1] : null;
    return {
      version: f.version,
      created_at: f.created_at,
      ingredient_count: (f as any).ingredient_count,
      allergen_count: (f as any).allergen_count,
      notes: f.notes,
      approval_status: (f as any).approval_status || null,
      is_baseline: baseline ? f.id === baseline.id : i === 0,
      change_from_previous: prev
        ? {
            ingredients_changed:
              (f as any).ingredient_count - (prev as any).ingredient_count,
            allergens_changed:
              (f as any).allergen_count - (prev as any).allergen_count,
          }
        : null,
    };
  });
};

export const calculateSlimmingInfo = (
  product: { id: number; name: string; category: string },
  formulas: FormulaWithCounts[],
): {
  product: { id: number; name: string; category: string };
  has_multiple_versions: boolean;
  slimming: SlimmingInfo | null;
} => {
  if (formulas.length < 2) {
    return {
      product: {
        id: product.id,
        name: product.name,
        category: product.category,
      },
      has_multiple_versions: false,
      slimming: null,
    };
  }

  const first = formulas[0];
  const latest = formulas[formulas.length - 1];
  const baseline = findBaselineFormula(formulas)!;

  const ingredientsSlimmed = Math.max(
    0,
    (baseline as any).ingredient_count - (latest as any).ingredient_count,
  );
  const allergensSlimmed = Math.max(
    0,
    (baseline as any).allergen_count - (latest as any).allergen_count,
  );
  const slimPercentage =
    (baseline as any).ingredient_count > 0
      ? Math.round(
          (ingredientsSlimmed / (baseline as any).ingredient_count) * 100,
        )
      : 0;

  const versionHistory = calculateVersionChanges(formulas);

  return {
    product: {
      id: product.id,
      name: product.name,
      category: product.category,
    },
    has_multiple_versions: true,
    slimming: {
      baseline_version: baseline.version,
      baseline_ingredient_count: (baseline as any).ingredient_count,
      baseline_allergen_count: (baseline as any).allergen_count,
      original_ingredient_count: (first as any).ingredient_count,
      latest_ingredient_count: (latest as any).ingredient_count,
      ingredients_slimmed: ingredientsSlimmed,
      slim_percentage: slimPercentage,
      original_allergen_count: (first as any).allergen_count,
      latest_allergen_count: (latest as any).allergen_count,
      allergens_slimmed: allergensSlimmed,
      version_history: versionHistory,
    },
  };
};

export const getProductFormulasWithCounts = async (
  productId: number,
): Promise<FormulaWithCounts[]> => {
  return allQuery<any>(
    `SELECT f.*,
            (SELECT COUNT(*) FROM formula_ingredients fi WHERE fi.formula_id = f.id) as ingredient_count,
            (SELECT COUNT(*) FROM formula_ingredients fi
             JOIN ingredients i ON fi.ingredient_id = i.id
             WHERE fi.formula_id = f.id AND i.is_high_allergen = 1) as allergen_count,
            fa.status as approval_status
     FROM formulas f
     LEFT JOIN formula_approvals fa ON f.id = fa.formula_id
     WHERE f.product_id = ?
     ORDER BY f.version ASC`,
    [productId],
  );
};

export const calculateFormulaIterationInfo = async (
  formulas: FormulaWithCounts[],
  getValidationFn?: (
    formulaId: number,
  ) => Promise<FormulaValidation | null>,
): Promise<FormulaIterationInfo> => {
  const firstFormula = formulas[0];
  const latestFormula = formulas[formulas.length - 1];
  const baselineFormula = findBaselineFormula(formulas);

  const ingredientReduction =
    baselineFormula && latestFormula
      ? Math.max(
          0,
          (baselineFormula as any).ingredient_count -
            (latestFormula as any).ingredient_count,
        )
      : 0;

  const allergenReduction =
    baselineFormula && latestFormula
      ? Math.max(
          0,
          (baselineFormula as any).allergen_count -
            (latestFormula as any).allergen_count,
        )
      : 0;

  let latestValidation: FormulaIterationInfo["latest_validation"] = null;
  if (latestFormula && getValidationFn) {
    const validation = await getValidationFn(latestFormula.id);
    if (validation) {
      latestValidation = {
        ingredient_count: validation.ingredientCount,
        allergen_count: validation.allergenCount,
        allergen_ratio: validation.allergenRatio,
        is_passing: validation.isPassing,
        warnings: validation.warnings,
      };
    }
  }

  return {
    total_versions: formulas.length,
    first_version_date: firstFormula?.created_at,
    latest_version_date: latestFormula?.created_at,
    baseline_version: baselineFormula?.version,
    baseline_ingredient_count: baselineFormula
      ? (baselineFormula as any).ingredient_count
      : undefined,
    ingredient_reduction: ingredientReduction,
    allergen_reduction: allergenReduction,
    latest_validation: latestValidation,
  };
};

export const getFormulaIngredientsById = async (
  formulaId: number,
): Promise<FormulaIngredient[]> => {
  const ingredients = await allQuery<any>(
    `SELECT fi.*, i.name, i.function, i.is_high_allergen
     FROM formula_ingredients fi
     JOIN ingredients i ON fi.ingredient_id = i.id
     WHERE fi.formula_id = ?`,
    [formulaId],
  );
  return mapSimpleDbRowsToFormulaIngredients(ingredients);
};

export const validateFormulaById = async (
  formulaId: number,
): Promise<FormulaValidation> => {
  const ingredients = await getFormulaIngredientsById(formulaId);
  return validateFormula(ingredients);
};

export const getLastApprovedBaselineVersion = async (
  productId: number,
  fallbackVersion?: number,
): Promise<number | null> => {
  const lastApprovedFormula = await getQuery<any>(
    `SELECT f.version
     FROM formulas f
     JOIN formula_approvals fa ON f.id = fa.formula_id
     WHERE f.product_id = ? AND fa.status IN ('已通过', '已定稿')
     ORDER BY f.version DESC
     LIMIT 1`,
    [productId],
  );

  if (lastApprovedFormula?.version) {
    return lastApprovedFormula.version;
  }

  if (fallbackVersion !== undefined && fallbackVersion > 1) {
    return fallbackVersion - 1;
  }

  return null;
};
