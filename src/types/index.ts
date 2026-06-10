export interface Ingredient {
  id: number;
  name: string;
  function:
    | "着色"
    | "保湿"
    | "成膜"
    | "防腐"
    | "香精"
    | "乳化"
    | "增稠"
    | "调理";
  is_high_allergen: number;
  description?: string;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: number;
  name: string;
  category: string;
  description?: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface Formula {
  id: number;
  product_id: number;
  version: number;
  notes?: string;
  created_by?: string;
  created_at: string;
}

export interface FormulaIngredient {
  id: number;
  formula_id: number;
  ingredient_id: number;
  amount: number;
  unit: string;
  ingredient?: Ingredient;
}

export interface FormulaWithIngredients extends Formula {
  ingredients: FormulaIngredient[];
}

export interface FormulaValidation {
  ingredientCount: number;
  totalAmount: number;
  totalAllergenAmount: number;
  allergenCount: number;
  allergenRatio: number;
  hasHighRiskFragrance: boolean;
  highRiskFragrances: Ingredient[];
  exceedsMaxIngredients: boolean;
  exceedsMaxAllergenRatio: boolean;
  flaggedIngredients: FormulaIngredient[];
  warnings: string[];
  isPassing: boolean;
}

export interface IngredientReplacement {
  id: number;
  original_ingredient_id: number;
  replacement_ingredient_id: number;
  reason: string;
  safety_score: number;
  created_at: string;
  original?: Ingredient;
  replacement?: Ingredient;
}

export interface StageType {
  id: number;
  name: string;
  order_index: number;
  description?: string;
}

export interface ProductStage {
  id: number;
  product_id: number;
  stage_type_id: number;
  status: "未开始" | "进行中" | "达标" | "未达标";
  notes?: string;
  started_at?: string;
  completed_at?: string;
  stage_type?: StageType;
}

export interface FormulaDiff {
  added: FormulaIngredient[];
  removed: FormulaIngredient[];
  changed: {
    ingredient: Ingredient;
    oldAmount: number;
    newAmount: number;
  }[];
}

export interface FormulaVersionInfo {
  version: number;
  created_at: string;
  ingredient_count: number;
  allergen_count: number;
  notes?: string;
  approval_status?: string | null;
  is_baseline: boolean;
  change_from_previous?: {
    ingredients_changed: number;
    allergens_changed: number;
  } | null;
}

export interface SlimmingInfo {
  baseline_version: number;
  baseline_ingredient_count: number;
  baseline_allergen_count: number;
  original_ingredient_count: number;
  latest_ingredient_count: number;
  ingredients_slimmed: number;
  slim_percentage: number;
  original_allergen_count: number;
  latest_allergen_count: number;
  allergens_slimmed: number;
  version_history: FormulaVersionInfo[];
}

export interface FormulaIterationInfo {
  total_versions: number;
  first_version_date?: string;
  latest_version_date?: string;
  baseline_version?: number;
  baseline_ingredient_count?: number;
  ingredient_reduction: number;
  allergen_reduction: number;
  latest_validation?: {
    ingredient_count: number;
    allergen_count: number;
    allergen_ratio: number;
    is_passing: boolean;
    warnings: string[];
  } | null;
}

export interface ApprovalRole {
  id: number;
  code: string;
  name: string;
  order_index: number;
  description?: string;
}

export type ApprovalStatus =
  | "待会签"
  | "会签中"
  | "已通过"
  | "已驳回"
  | "已定稿";
export type ApprovalAction = "通过" | "驳回";

export interface FormulaApproval {
  id: number;
  formula_id: number;
  baseline_version?: number;
  status: ApprovalStatus;
  current_role_id?: number;
  submitted_by?: string;
  submitted_at: string;
  completed_at?: string;
  current_role?: ApprovalRole;
}

export interface ApprovalRecord {
  id: number;
  approval_id: number;
  role_id: number;
  signer_name: string;
  action: ApprovalAction;
  comments?: string;
  signed_at: string;
  role?: ApprovalRole;
}

export interface FormulaApprovalWithDetails extends FormulaApproval {
  records: ApprovalRecord[];
  formula?: Formula;
  next_role?: ApprovalRole;
  can_sign?: boolean;
}
