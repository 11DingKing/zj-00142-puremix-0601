import { initDb, runQuery, getQuery, allQuery } from "./connection";

const seedIngredients = [
  {
    name: "甜杏仁油",
    function: "保湿",
    is_high_allergen: 0,
    description: "温和保湿，富含维生素E",
  },
  {
    name: "乳木果油",
    function: "保湿",
    is_high_allergen: 0,
    description: "天然保湿，滋润肌肤",
  },
  {
    name: "可可脂",
    function: "保湿",
    is_high_allergen: 0,
    description: "天然植物油脂，温和滋润",
  },
  {
    name: "橄榄油",
    function: "保湿",
    is_high_allergen: 0,
    description: "冷压橄榄油，温和滋养",
  },
  {
    name: "霍霍巴油",
    function: "保湿",
    is_high_allergen: 0,
    description: "结构类似皮脂，易吸收",
  },
  {
    name: "食用级红色素",
    function: "着色",
    is_high_allergen: 0,
    description: "食品级天然红色色素",
  },
  {
    name: "食用级黄色素",
    function: "着色",
    is_high_allergen: 0,
    description: "食品级天然黄色色素",
  },
  {
    name: "食用级蓝色素",
    function: "着色",
    is_high_allergen: 0,
    description: "食品级天然蓝色色素",
  },
  {
    name: "云母",
    function: "着色",
    is_high_allergen: 0,
    description: "天然矿物，提供珠光效果",
  },
  {
    name: "二氧化钛",
    function: "着色",
    is_high_allergen: 0,
    description: "物理防晒，增白作用",
  },
  {
    name: "滑石粉",
    function: "着色",
    is_high_allergen: 0,
    description: "天然矿物粉，填充剂",
  },
  {
    name: "氧化铁红",
    function: "着色",
    is_high_allergen: 0,
    description: "天然矿物颜料，温和安全",
  },
  {
    name: "蜂蜡",
    function: "成膜",
    is_high_allergen: 0,
    description: "天然蜂蜡，形成保护膜",
  },
  {
    name: "小烛树蜡",
    function: "成膜",
    is_high_allergen: 0,
    description: "植物蜡，增强持久度",
  },
  {
    name: "巴西棕榈蜡",
    function: "成膜",
    is_high_allergen: 0,
    description: "天然植物蜡，提升光泽",
  },
  {
    name: "维生素E",
    function: "防腐",
    is_high_allergen: 0,
    description: "天然抗氧化剂，防腐作用",
  },
  {
    name: "迷迭香提取物",
    function: "防腐",
    is_high_allergen: 0,
    description: "天然植物防腐剂",
  },
  {
    name: "苯氧乙醇",
    function: "防腐",
    is_high_allergen: 1,
    description: "广谱防腐剂，有一定致敏性",
  },
  {
    name: "尼泊金酯",
    function: "防腐",
    is_high_allergen: 1,
    description: "常见防腐剂，致敏性较高",
  },
  {
    name: "草莓香精",
    function: "香精",
    is_high_allergen: 1,
    description: "人工草莓香味，高致敏",
  },
  {
    name: "樱桃香精",
    function: "香精",
    is_high_allergen: 1,
    description: "人工樱桃香味，高致敏",
  },
  {
    name: "香草香精",
    function: "香精",
    is_high_allergen: 1,
    description: "人工香草香味，高致敏",
  },
  {
    name: "天然草莓提取物",
    function: "香精",
    is_high_allergen: 0,
    description: "天然草莓提取，温和香气",
  },
  {
    name: "天然香草提取物",
    function: "香精",
    is_high_allergen: 0,
    description: "天然香草提取，温和香气",
  },
  {
    name: "甘油",
    function: "保湿",
    is_high_allergen: 0,
    description: "保湿剂，锁住水分",
  },
  {
    name: "透明质酸钠",
    function: "保湿",
    is_high_allergen: 0,
    description: "高效保湿，温和安全",
  },
  {
    name: "卵磷脂",
    function: "乳化",
    is_high_allergen: 0,
    description: "天然乳化剂，温和安全",
  },
  {
    name: "硬脂酸甘油酯",
    function: "乳化",
    is_high_allergen: 0,
    description: "温和乳化剂",
  },
  {
    name: "黄原胶",
    function: "增稠",
    is_high_allergen: 0,
    description: "天然增稠剂",
  },
  {
    name: "卡波姆",
    function: "增稠",
    is_high_allergen: 0,
    description: "温和增稠剂",
  },
  {
    name: "泛醇",
    function: "调理",
    is_high_allergen: 0,
    description: "维生素B5，舒缓修护",
  },
  {
    name: "金盏花提取物",
    function: "调理",
    is_high_allergen: 0,
    description: "舒缓抗敏，温和修护",
  },
  {
    name: "洋甘菊提取物",
    function: "调理",
    is_high_allergen: 0,
    description: "舒缓敏感，温和镇静",
  },
];

const seedProducts = [
  {
    name: "儿童水润口红-草莓粉",
    category: "口红",
    description: "专为儿童设计的温和水润口红",
    status: "研发中",
  },
  {
    name: "儿童腮红套装",
    category: "腮红",
    description: "多色儿童腮红，自然好气色",
    status: "研发中",
  },
  {
    name: "儿童保湿唇釉",
    category: "唇釉",
    description: "滋润不粘腻的儿童唇釉",
    status: "研发中",
  },
  {
    name: "儿童眼影盘-公主梦",
    category: "眼影",
    description: "柔和配色儿童眼影盘",
    status: "研发中",
  },
];

const seedReplacements = [
  {
    original: "苯氧乙醇",
    replacement: "维生素E",
    reason: "天然抗氧化替代合成防腐剂",
    safety_score: 9,
  },
  {
    original: "苯氧乙醇",
    replacement: "迷迭香提取物",
    reason: "植物防腐替代化学防腐",
    safety_score: 8,
  },
  {
    original: "尼泊金酯",
    replacement: "维生素E",
    reason: "天然防腐替代致敏防腐剂",
    safety_score: 10,
  },
  {
    original: "草莓香精",
    replacement: "天然草莓提取物",
    reason: "天然香料替代人工香精",
    safety_score: 9,
  },
  {
    original: "樱桃香精",
    replacement: "天然草莓提取物",
    reason: "天然香料替代人工香精",
    safety_score: 8,
  },
  {
    original: "香草香精",
    replacement: "天然香草提取物",
    reason: "天然香料替代人工香精",
    safety_score: 9,
  },
];

const seed = async () => {
  console.log("Starting database seed...");
  await initDb();

  const ingredientIds: Record<string, number> = {};
  for (const ing of seedIngredients) {
    const result = await runQuery(
      "INSERT OR IGNORE INTO ingredients (name, function, is_high_allergen, description) VALUES (?, ?, ?, ?)",
      [ing.name, ing.function, ing.is_high_allergen, ing.description],
    );
    if ((result as any).changes > 0) {
      const row = await getQuery<{ id: number }>(
        "SELECT id FROM ingredients WHERE name = ?",
        [ing.name],
      );
      if (row) ingredientIds[ing.name] = row.id;
    } else {
      const row = await getQuery<{ id: number }>(
        "SELECT id FROM ingredients WHERE name = ?",
        [ing.name],
      );
      if (row) ingredientIds[ing.name] = row.id;
    }
  }
  console.log(`Seeded ${Object.keys(ingredientIds).length} ingredients`);

  for (const rep of seedReplacements) {
    const originalId = ingredientIds[rep.original];
    const replacementId = ingredientIds[rep.replacement];
    if (originalId && replacementId) {
      await runQuery(
        "INSERT OR IGNORE INTO ingredient_replacements (original_ingredient_id, replacement_ingredient_id, reason, safety_score) VALUES (?, ?, ?, ?)",
        [originalId, replacementId, rep.reason, rep.safety_score],
      );
    }
  }
  console.log(`Seeded ${seedReplacements.length} replacements`);

  for (const product of seedProducts) {
    const existing = await getQuery<{ id: number }>(
      "SELECT id FROM products WHERE name = ?",
      [product.name],
    );
    if (!existing) {
      const result = await runQuery(
        "INSERT INTO products (name, category, description, status) VALUES (?, ?, ?, ?)",
        [product.name, product.category, product.description, product.status],
      );
      const productId = (result as any).lastID;

      await runQuery(
        `INSERT INTO product_stages (product_id, stage_type_id, status)
         SELECT ?, id, '未开始' FROM stage_types ORDER BY order_index`,
        [productId],
      );

      if (product.name === "儿童水润口红-草莓粉") {
        await seedLipstickFormulas(productId, ingredientIds);
        await setProductStages(productId, [
          { order: 1, status: "达标" },
          { order: 2, status: "进行中" },
          { order: 3, status: "未开始" },
        ]);
      } else if (product.name === "儿童腮红套装") {
        await seedBlushFormulas(productId, ingredientIds);
        await setProductStages(productId, [
          { order: 1, status: "未达标" },
          { order: 2, status: "未开始" },
          { order: 3, status: "未开始" },
        ]);
      } else if (product.name === "儿童保湿唇釉") {
        await seedLipGlossFormulas(productId, ingredientIds);
        await setProductStages(productId, [
          { order: 1, status: "达标" },
          { order: 2, status: "达标" },
          { order: 3, status: "进行中" },
        ]);
      } else if (product.name === "儿童眼影盘-公主梦") {
        await seedEyeshadowFormulas(productId, ingredientIds);
        await setProductStages(productId, [
          { order: 1, status: "未开始" },
          { order: 2, status: "未开始" },
          { order: 3, status: "未开始" },
        ]);
      }

      console.log(`Seeded product: ${product.name}`);
    } else {
      console.log(`Product already exists: ${product.name}`);
    }
  }

  await seedApprovals();

  console.log("Database seeding completed!");
  process.exit(0);
};

const seedLipstickFormulas = async (
  productId: number,
  ingredientIds: Record<string, number>,
) => {
  const v1Ingredients = [
    { id: ingredientIds["甜杏仁油"], amount: 35.0 },
    { id: ingredientIds["乳木果油"], amount: 20.0 },
    { id: ingredientIds["蜂蜡"], amount: 18.0 },
    { id: ingredientIds["小烛树蜡"], amount: 12.0 },
    { id: ingredientIds["食用级红色素"], amount: 5.0 },
    { id: ingredientIds["云母"], amount: 3.0 },
    { id: ingredientIds["草莓香精"], amount: 2.0 },
    { id: ingredientIds["苯氧乙醇"], amount: 1.0 },
    { id: ingredientIds["卵磷脂"], amount: 2.0 },
    { id: ingredientIds["泛醇"], amount: 1.0 },
    { id: ingredientIds["尼泊金酯"], amount: 1.0 },
  ];

  const v2Ingredients = [
    { id: ingredientIds["甜杏仁油"], amount: 38.0 },
    { id: ingredientIds["乳木果油"], amount: 22.0 },
    { id: ingredientIds["蜂蜡"], amount: 18.0 },
    { id: ingredientIds["小烛树蜡"], amount: 12.0 },
    { id: ingredientIds["食用级红色素"], amount: 5.0 },
    { id: ingredientIds["云母"], amount: 2.0 },
    { id: ingredientIds["天然草莓提取物"], amount: 1.0 },
    { id: ingredientIds["维生素E"], amount: 1.0 },
    { id: ingredientIds["卵磷脂"], amount: 1.0 },
  ];

  const v3Ingredients = [
    { id: ingredientIds["甜杏仁油"], amount: 42.0 },
    { id: ingredientIds["乳木果油"], amount: 25.0 },
    { id: ingredientIds["蜂蜡"], amount: 15.0 },
    { id: ingredientIds["小烛树蜡"], amount: 8.0 },
    { id: ingredientIds["食用级红色素"], amount: 4.0 },
    { id: ingredientIds["云母"], amount: 2.0 },
    { id: ingredientIds["天然草莓提取物"], amount: 1.0 },
    { id: ingredientIds["维生素E"], amount: 1.0 },
    { id: ingredientIds["泛醇"], amount: 2.0 },
  ];

  await insertFormula(
    productId,
    1,
    v1Ingredients,
    "初始配方，含人工香精和合成防腐剂",
    "研发员A",
  );
  await insertFormula(
    productId,
    2,
    v2Ingredients,
    "替换人工香精为天然提取物，替换合成防腐剂为维生素E，精简至9种成分",
    "研发员A",
  );
  await insertFormula(
    productId,
    3,
    v3Ingredients,
    "优化保湿比例，进一步精简成分，增加泛醇舒缓成分",
    "研发员B",
  );
};

const seedBlushFormulas = async (
  productId: number,
  ingredientIds: Record<string, number>,
) => {
  const v1Ingredients = [
    { id: ingredientIds["滑石粉"], amount: 40.0 },
    { id: ingredientIds["云母"], amount: 20.0 },
    { id: ingredientIds["二氧化钛"], amount: 10.0 },
    { id: ingredientIds["氧化铁红"], amount: 8.0 },
    { id: ingredientIds["甜杏仁油"], amount: 5.0 },
    { id: ingredientIds["乳木果油"], amount: 4.0 },
    { id: ingredientIds["硬脂酸甘油酯"], amount: 3.0 },
    { id: ingredientIds["黄原胶"], amount: 2.0 },
    { id: ingredientIds["草莓香精"], amount: 3.0 },
    { id: ingredientIds["苯氧乙醇"], amount: 1.5 },
    { id: ingredientIds["尼泊金酯"], amount: 1.0 },
    { id: ingredientIds["卡波姆"], amount: 2.0 },
    { id: ingredientIds["橄榄油"], amount: 0.5 },
  ];

  const v2Ingredients = [
    { id: ingredientIds["云母"], amount: 52.0 },
    { id: ingredientIds["二氧化钛"], amount: 12.0 },
    { id: ingredientIds["氧化铁红"], amount: 8.0 },
    { id: ingredientIds["甜杏仁油"], amount: 8.0 },
    { id: ingredientIds["乳木果油"], amount: 6.0 },
    { id: ingredientIds["硬脂酸甘油酯"], amount: 3.0 },
    { id: ingredientIds["黄原胶"], amount: 2.0 },
    { id: ingredientIds["天然草莓提取物"], amount: 3.0 },
    { id: ingredientIds["维生素E"], amount: 2.0 },
    { id: ingredientIds["卡波姆"], amount: 2.0 },
    { id: ingredientIds["金盏花提取物"], amount: 2.0 },
  ];

  await insertFormula(
    productId,
    1,
    v1Ingredients,
    "初始配方，13种成分，含高致敏香精和防腐剂",
    "研发员C",
  );
  await insertFormula(
    productId,
    2,
    v2Ingredients,
    "去除滑石粉，替换香精和防腐剂，添加金盏花舒缓成分，精简至11种",
    "研发员C",
  );
};

const seedLipGlossFormulas = async (
  productId: number,
  ingredientIds: Record<string, number>,
) => {
  const v1Ingredients = [
    { id: ingredientIds["霍霍巴油"], amount: 30.0 },
    { id: ingredientIds["甜杏仁油"], amount: 25.0 },
    { id: ingredientIds["橄榄油"], amount: 15.0 },
    { id: ingredientIds["蜂蜡"], amount: 8.0 },
    { id: ingredientIds["甘油"], amount: 6.0 },
    { id: ingredientIds["食用级红色素"], amount: 3.0 },
    { id: ingredientIds["云母"], amount: 4.0 },
    { id: ingredientIds["卵磷脂"], amount: 2.0 },
    { id: ingredientIds["樱桃香精"], amount: 2.0 },
    { id: ingredientIds["苯氧乙醇"], amount: 1.0 },
    { id: ingredientIds["泛醇"], amount: 2.0 },
    { id: ingredientIds["维生素E"], amount: 2.0 },
  ];

  const v2Ingredients = [
    { id: ingredientIds["霍霍巴油"], amount: 35.0 },
    { id: ingredientIds["甜杏仁油"], amount: 25.0 },
    { id: ingredientIds["橄榄油"], amount: 12.0 },
    { id: ingredientIds["蜂蜡"], amount: 8.0 },
    { id: ingredientIds["甘油"], amount: 6.0 },
    { id: ingredientIds["食用级红色素"], amount: 3.0 },
    { id: ingredientIds["云母"], amount: 4.0 },
    { id: ingredientIds["卵磷脂"], amount: 2.0 },
    { id: ingredientIds["天然草莓提取物"], amount: 1.0 },
    { id: ingredientIds["维生素E"], amount: 2.0 },
    { id: ingredientIds["洋甘菊提取物"], amount: 2.0 },
  ];

  const v3Ingredients = [
    { id: ingredientIds["霍霍巴油"], amount: 40.0 },
    { id: ingredientIds["甜杏仁油"], amount: 28.0 },
    { id: ingredientIds["橄榄油"], amount: 10.0 },
    { id: ingredientIds["蜂蜡"], amount: 6.0 },
    { id: ingredientIds["甘油"], amount: 5.0 },
    { id: ingredientIds["食用级红色素"], amount: 3.0 },
    { id: ingredientIds["云母"], amount: 3.0 },
    { id: ingredientIds["维生素E"], amount: 3.0 },
    { id: ingredientIds["洋甘菊提取物"], amount: 2.0 },
  ];

  const v4Ingredients = [
    { id: ingredientIds["霍霍巴油"], amount: 45.0 },
    { id: ingredientIds["甜杏仁油"], amount: 30.0 },
    { id: ingredientIds["橄榄油"], amount: 8.0 },
    { id: ingredientIds["蜂蜡"], amount: 5.0 },
    { id: ingredientIds["甘油"], amount: 4.0 },
    { id: ingredientIds["食用级红色素"], amount: 3.0 },
    { id: ingredientIds["维生素E"], amount: 3.0 },
    { id: ingredientIds["洋甘菊提取物"], amount: 2.0 },
  ];

  await insertFormula(
    productId,
    1,
    v1Ingredients,
    "初始配方，含人工樱桃香精和苯氧乙醇",
    "研发员D",
  );
  await insertFormula(
    productId,
    2,
    v2Ingredients,
    "替换人工香精，添加洋甘菊，精简成分",
    "研发员D",
  );
  await insertFormula(
    productId,
    3,
    v3Ingredients,
    "优化油脂比例，去除云母减少配方复杂度",
    "研发员D",
  );
  await insertFormula(
    productId,
    4,
    v4Ingredients,
    "最终极简配方，8种成分，全部温和安全",
    "研发员D",
  );
};

const seedEyeshadowFormulas = async (
  productId: number,
  ingredientIds: Record<string, number>,
) => {
  const v1Ingredients = [
    { id: ingredientIds["滑石粉"], amount: 45.0 },
    { id: ingredientIds["云母"], amount: 25.0 },
    { id: ingredientIds["二氧化钛"], amount: 8.0 },
    { id: ingredientIds["食用级蓝色素"], amount: 5.0 },
    { id: ingredientIds["食用级黄色素"], amount: 3.0 },
    { id: ingredientIds["氧化铁红"], amount: 2.0 },
    { id: ingredientIds["甜杏仁油"], amount: 4.0 },
    { id: ingredientIds["硬脂酸甘油酯"], amount: 2.0 },
    { id: ingredientIds["黄原胶"], amount: 1.5 },
    { id: ingredientIds["卡波姆"], amount: 1.0 },
    { id: ingredientIds["香草香精"], amount: 1.5 },
    { id: ingredientIds["苯氧乙醇"], amount: 1.0 },
    { id: ingredientIds["尼泊金酯"], amount: 1.0 },
  ];

  await insertFormula(
    productId,
    1,
    v1Ingredients,
    "初始配方，13种成分，待优化精简",
    "研发员E",
  );
};

const insertFormula = async (
  productId: number,
  version: number,
  ingredients: { id: number; amount: number }[],
  notes: string,
  createdBy: string,
) => {
  const result = await runQuery(
    "INSERT INTO formulas (product_id, version, notes, created_by) VALUES (?, ?, ?, ?)",
    [productId, version, notes, createdBy],
  );
  const formulaId = (result as any).lastID;

  for (const ing of ingredients) {
    await runQuery(
      "INSERT INTO formula_ingredients (formula_id, ingredient_id, amount, unit) VALUES (?, ?, ?, ?)",
      [formulaId, ing.id, ing.amount, "%"],
    );
  }

  console.log(
    `  Created formula v${version} with ${ingredients.length} ingredients`,
  );
};

const setProductStages = async (
  productId: number,
  stages: { order: number; status: string }[],
) => {
  for (const stage of stages) {
    const stageType = await getQuery<{ id: number }>(
      "SELECT id FROM stage_types WHERE order_index = ?",
      [stage.order],
    );
    if (stageType) {
      const updates: any[] = [stage.status];
      let sql = "UPDATE product_stages SET status = ?";

      if (stage.status === "进行中" || stage.status === "达标") {
        sql += ", started_at = CURRENT_TIMESTAMP";
      }
      if (stage.status === "达标") {
        sql += ", completed_at = CURRENT_TIMESTAMP";
      }

      sql += " WHERE product_id = ? AND stage_type_id = ?";
      updates.push(productId, stageType.id);

      await runQuery(sql, updates);
    }
  }
};

const seedApprovals = async () => {
  const roles = await allQuery<any>(
    "SELECT * FROM approval_roles ORDER BY order_index",
  );
  const roleMap: Record<string, number> = {};
  roles.forEach((r) => (roleMap[r.code] = r.id));

  const products = await allQuery<any>("SELECT * FROM products");

  for (const product of products) {
    const formulas = await allQuery<any>(
      "SELECT * FROM formulas WHERE product_id = ? ORDER BY version DESC",
      [product.id],
    );

    if (formulas.length === 0) continue;

    const latestFormula = formulas[0];

    const existingApproval = await getQuery(
      "SELECT * FROM formula_approvals WHERE formula_id = ?",
      [latestFormula.id],
    );
    if (existingApproval) continue;

    if (product.name === "儿童水润口红-草莓粉") {
      await createCompletedApproval(latestFormula.id, 2, roleMap, "研发员A", [
        {
          role: "FORMULATOR",
          signer: "配方师李工",
          action: "通过",
          comments: "配方比例合理，稳定性良好",
        },
        {
          role: "SAFETY_ASSESSOR",
          signer: "安评员王工",
          action: "通过",
          comments: "所有成分均符合儿童化妆品安全标准",
        },
        {
          role: "RND_MANAGER",
          signer: "研发张主管",
          action: "通过",
          comments: "同意定稿，可以进入下一阶段",
        },
      ]);
    } else if (product.name === "儿童腮红套装") {
      await createPartialApproval(
        latestFormula.id,
        1,
        roleMap,
        "研发员C",
        [
          {
            role: "FORMULATOR",
            signer: "配方师李工",
            action: "通过",
            comments: "粉体配比合理",
          },
          {
            role: "SAFETY_ASSESSOR",
            signer: "安评员王工",
            action: "驳回",
            comments: "金盏花提取物添加量偏高，建议降低至1.5%以下",
          },
        ],
        null,
      );
    } else if (product.name === "儿童保湿唇釉") {
      await createCompletedApproval(latestFormula.id, 3, roleMap, "研发员D", [
        {
          role: "FORMULATOR",
          signer: "配方师刘工",
          action: "通过",
          comments: "极简配方，质地和肤感都很好",
        },
        {
          role: "SAFETY_ASSESSOR",
          signer: "安评员赵工",
          action: "通过",
          comments: "成分精简，全部为低致敏成分",
        },
        {
          role: "RND_MANAGER",
          signer: "研发张主管",
          action: "通过",
          comments: "配方优秀，同意定稿",
        },
      ]);
    } else if (product.name === "儿童眼影盘-公主梦") {
      await createPartialApproval(
        latestFormula.id,
        null,
        roleMap,
        "研发员E",
        [],
        roleMap["FORMULATOR"],
      );
    }
  }

  console.log("Seeded approval records for formulas");
};

const createCompletedApproval = async (
  formulaId: number,
  baselineVersion: number,
  roleMap: Record<string, number>,
  submittedBy: string,
  records: { role: string; signer: string; action: string; comments: string }[],
) => {
  const approvalResult: any = await runQuery(
    `INSERT INTO formula_approvals (formula_id, baseline_version, status, current_role_id, submitted_by, submitted_at, completed_at)
     VALUES (?, ?, '已定稿', NULL, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
    [formulaId, baselineVersion, submittedBy],
  );
  const approvalId = approvalResult.lastID;

  for (const record of records) {
    await runQuery(
      `INSERT INTO approval_records (approval_id, role_id, signer_name, action, comments, signed_at)
       VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
      [
        approvalId,
        roleMap[record.role],
        record.signer,
        record.action,
        record.comments,
      ],
    );
  }

  console.log(`  Created completed approval for formula #${formulaId}`);
};

const createPartialApproval = async (
  formulaId: number,
  baselineVersion: number | null,
  roleMap: Record<string, number>,
  submittedBy: string,
  records: { role: string; signer: string; action: string; comments: string }[],
  currentRoleId: number | null,
) => {
  const status =
    records.length > 0 && records[records.length - 1].action === "驳回"
      ? "已驳回"
      : "会签中";

  const approvalResult: any = await runQuery(
    `INSERT INTO formula_approvals (formula_id, baseline_version, status, current_role_id, submitted_by, submitted_at, completed_at)
     VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, ${status === "已驳回" ? "CURRENT_TIMESTAMP" : "NULL"})`,
    [formulaId, baselineVersion, status, currentRoleId, submittedBy],
  );
  const approvalId = approvalResult.lastID;

  for (const record of records) {
    await runQuery(
      `INSERT INTO approval_records (approval_id, role_id, signer_name, action, comments, signed_at)
       VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
      [
        approvalId,
        roleMap[record.role],
        record.signer,
        record.action,
        record.comments,
      ],
    );
  }

  console.log(`  Created ${status} approval for formula #${formulaId}`);
};

seed().catch((err) => {
  console.error("Seeding failed:", err);
  process.exit(1);
});
