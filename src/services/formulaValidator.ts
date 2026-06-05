import { FormulaIngredient, FormulaValidation, Ingredient } from '../types';
import { defaultThresholds } from '../db/schema';

export const validateFormula = (
  ingredients: FormulaIngredient[],
  thresholds = defaultThresholds
): FormulaValidation => {
  const ingredientCount = ingredients.length;
  const allergenIngredients = ingredients.filter(
    (fi) => fi.ingredient?.is_high_allergen === 1
  );
  const allergenCount = allergenIngredients.length;
  const allergenRatio = ingredientCount > 0 ? allergenCount / ingredientCount : 0;

  const fragranceIngredients = ingredients.filter(
    (fi) => fi.ingredient?.function === '香精'
  );
  const highRiskFragrances = fragranceIngredients.filter(
    (fi) => fi.ingredient?.is_high_allergen === 1
  ).map((fi) => fi.ingredient!);
  const hasHighRiskFragrance = highRiskFragrances.length > 0;

  const exceedsMaxIngredients = ingredientCount > thresholds.maxIngredientCount;
  const exceedsMaxAllergenRatio = allergenRatio > thresholds.maxAllergenRatio;

  const flaggedIngredients: FormulaIngredient[] = [];
  const warnings: string[] = [];

  if (exceedsMaxIngredients) {
    warnings.push(
      `成分总数 ${ingredientCount} 超过极简阈值 ${thresholds.maxIngredientCount}，建议精简配方`
    );
  }

  if (exceedsMaxAllergenRatio) {
    warnings.push(
      `致敏原料占比 ${(allergenRatio * 100).toFixed(1)}% 超过阈值 ${(thresholds.maxAllergenRatio * 100)}%`
    );
    flaggedIngredients.push(...allergenIngredients);
  }

  if (hasHighRiskFragrance) {
    warnings.push(
      `配方包含高致敏香精: ${highRiskFragrances.map((f) => f.name).join('、')}，建议更换为更温和的替代原料`
    );
    const highRiskFragranceInFormula = ingredients.filter(
      (fi) => fi.ingredient?.function === '香精' && fi.ingredient?.is_high_allergen === 1
    );
    flaggedIngredients.push(...highRiskFragranceInFormula);
  }

  allergenIngredients.forEach((ai) => {
    if (!flaggedIngredients.find((fi) => fi.id === ai.id)) {
      flaggedIngredients.push(ai);
    }
  });

  const isPassing = !exceedsMaxIngredients && !exceedsMaxAllergenRatio && !hasHighRiskFragrance;

  return {
    ingredientCount,
    allergenCount,
    allergenRatio,
    hasHighRiskFragrance,
    highRiskFragrances,
    exceedsMaxIngredients,
    exceedsMaxAllergenRatio,
    flaggedIngredients,
    warnings,
    isPassing
  };
};

export const diffFormulas = (
  oldIngredients: FormulaIngredient[],
  newIngredients: FormulaIngredient[]
) => {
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
      if (oldFi.amount !== fi.amount && fi.ingredient) {
        changed.push({
          ingredient: fi.ingredient,
          oldAmount: oldFi.amount,
          newAmount: fi.amount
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
