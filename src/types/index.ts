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
