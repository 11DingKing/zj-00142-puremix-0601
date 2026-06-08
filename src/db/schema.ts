export const schema = `
CREATE TABLE IF NOT EXISTS ingredients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  function TEXT NOT NULL CHECK(function IN ('着色', '保湿', '成膜', '防腐', '香精', '乳化', '增稠', '调理')),
  is_high_allergen INTEGER NOT NULL DEFAULT 0,
  description TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT '研发中',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS formulas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  notes TEXT,
  created_by TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  UNIQUE(product_id, version)
);

CREATE TABLE IF NOT EXISTS formula_ingredients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  formula_id INTEGER NOT NULL,
  ingredient_id INTEGER NOT NULL,
  amount REAL NOT NULL,
  unit TEXT NOT NULL DEFAULT '%',
  FOREIGN KEY (formula_id) REFERENCES formulas(id) ON DELETE CASCADE,
  FOREIGN KEY (ingredient_id) REFERENCES ingredients(id),
  UNIQUE(formula_id, ingredient_id)
);

CREATE TABLE IF NOT EXISTS ingredient_replacements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  original_ingredient_id INTEGER NOT NULL,
  replacement_ingredient_id INTEGER NOT NULL,
  reason TEXT NOT NULL,
  safety_score INTEGER NOT NULL CHECK(safety_score BETWEEN 1 AND 10),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (original_ingredient_id) REFERENCES ingredients(id) ON DELETE CASCADE,
  FOREIGN KEY (replacement_ingredient_id) REFERENCES ingredients(id) ON DELETE CASCADE,
  UNIQUE(original_ingredient_id, replacement_ingredient_id)
);

CREATE TABLE IF NOT EXISTS stage_types (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  order_index INTEGER NOT NULL UNIQUE,
  description TEXT
);

CREATE TABLE IF NOT EXISTS product_stages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL,
  stage_type_id INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT '未开始' CHECK(status IN ('未开始', '进行中', '达标', '未达标')),
  notes TEXT,
  started_at DATETIME,
  completed_at DATETIME,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  FOREIGN KEY (stage_type_id) REFERENCES stage_types(id),
  UNIQUE(product_id, stage_type_id)
);

CREATE TABLE IF NOT EXISTS approval_roles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL UNIQUE,
  order_index INTEGER NOT NULL UNIQUE,
  description TEXT
);

CREATE TABLE IF NOT EXISTS formula_approvals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  formula_id INTEGER NOT NULL UNIQUE,
  baseline_version INTEGER,
  status TEXT NOT NULL DEFAULT '待会签' CHECK(status IN ('待会签', '会签中', '已通过', '已驳回', '已定稿')),
  current_role_id INTEGER,
  submitted_by TEXT,
  submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  completed_at DATETIME,
  FOREIGN KEY (formula_id) REFERENCES formulas(id) ON DELETE CASCADE,
  FOREIGN KEY (current_role_id) REFERENCES approval_roles(id)
);

CREATE TABLE IF NOT EXISTS approval_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  approval_id INTEGER NOT NULL,
  role_id INTEGER NOT NULL,
  signer_name TEXT NOT NULL,
  action TEXT NOT NULL CHECK(action IN ('通过', '驳回')),
  comments TEXT,
  signed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (approval_id) REFERENCES formula_approvals(id) ON DELETE CASCADE,
  FOREIGN KEY (role_id) REFERENCES approval_roles(id)
);

CREATE INDEX IF NOT EXISTS idx_formula_ingredients_formula ON formula_ingredients(formula_id);
CREATE INDEX IF NOT EXISTS idx_formulas_product ON formulas(product_id);
CREATE INDEX IF NOT EXISTS idx_product_stages_product ON product_stages(product_id);
CREATE INDEX IF NOT EXISTS idx_formula_approvals_formula ON formula_approvals(formula_id);
CREATE INDEX IF NOT EXISTS idx_approval_records_approval ON approval_records(approval_id);
`;

export const stageTypes = [
  {
    name: "小样试制",
    order_index: 1,
    description: "实验室小批量试生产，验证配方可行性",
  },
  {
    name: "稳定性观察",
    order_index: 2,
    description: "高温、低温、光照稳定性测试",
  },
  {
    name: "肤感评估",
    order_index: 3,
    description: "专业评估团队进行皮肤安全性和使用感受测试",
  },
];

export const defaultThresholds = {
  maxIngredientCount: 8,
  maxAllergenRatio: 0.15,
};

export const approvalRoles = [
  {
    code: "FORMULATOR",
    name: "配方师",
    order_index: 1,
    description: "审核配方的科学性和可行性",
  },
  {
    code: "SAFETY_ASSESSOR",
    name: "安全评估员",
    order_index: 2,
    description: "评估配方的安全性和合规性",
  },
  {
    code: "RND_MANAGER",
    name: "研发主管",
    order_index: 3,
    description: "最终确认配方是否定稿",
  },
];
