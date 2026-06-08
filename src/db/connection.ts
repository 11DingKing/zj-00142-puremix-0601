import sqlite3 from "sqlite3";
import { schema, stageTypes, approvalRoles } from "./schema";

let db: sqlite3.Database;

export const initDb = (): Promise<sqlite3.Database> => {
  return new Promise((resolve, reject) => {
    db = new sqlite3.Database("./data/puremix.db", (err) => {
      if (err) {
        reject(err);
        return;
      }
      console.log("Connected to SQLite database");

      db.exec(schema, (err) => {
        if (err) {
          reject(err);
          return;
        }
        console.log("Database schema initialized");

        insertStageTypes()
          .then(() => {
            return insertApprovalRoles();
          })
          .then(() => {
            resolve(db);
          })
          .catch(reject);
      });
    });
  });
};

const insertStageTypes = (): Promise<void> => {
  return new Promise((resolve, reject) => {
    const checkStmt = db.prepare("SELECT COUNT(*) as count FROM stage_types");
    checkStmt.get((err, row: { count: number }) => {
      if (err) {
        reject(err);
        return;
      }
      if (row.count > 0) {
        resolve();
        return;
      }

      const stmt = db.prepare(
        "INSERT INTO stage_types (name, order_index, description) VALUES (?, ?, ?)",
      );
      let completed = 0;
      stageTypes.forEach((stage) => {
        stmt.run(
          stage.name,
          stage.order_index,
          stage.description,
          (err: Error | null) => {
            if (err) {
              reject(err);
              return;
            }
            completed++;
            if (completed === stageTypes.length) {
              stmt.finalize();
              console.log("Stage types initialized");
              resolve();
            }
          },
        );
      });
    });
  });
};

const insertApprovalRoles = (): Promise<void> => {
  return new Promise((resolve, reject) => {
    const checkStmt = db.prepare(
      "SELECT COUNT(*) as count FROM approval_roles",
    );
    checkStmt.get((err, row: { count: number }) => {
      if (err) {
        reject(err);
        return;
      }
      if (row.count > 0) {
        resolve();
        return;
      }

      const stmt = db.prepare(
        "INSERT INTO approval_roles (code, name, order_index, description) VALUES (?, ?, ?, ?)",
      );
      let completed = 0;
      approvalRoles.forEach((role) => {
        stmt.run(
          role.code,
          role.name,
          role.order_index,
          role.description,
          (err: Error | null) => {
            if (err) {
              reject(err);
              return;
            }
            completed++;
            if (completed === approvalRoles.length) {
              stmt.finalize();
              console.log("Approval roles initialized");
              resolve();
            }
          },
        );
      });
    });
  });
};

export const getDb = (): sqlite3.Database => {
  if (!db) {
    throw new Error("Database not initialized");
  }
  return db;
};

export const runQuery = <T = void>(
  sql: string,
  params: any[] = [],
): Promise<T> => {
  return new Promise((resolve, reject) => {
    getDb().run(sql, params, function (err) {
      if (err) reject(err);
      else resolve(this as unknown as T);
    });
  });
};

export const getQuery = <T>(
  sql: string,
  params: any[] = [],
): Promise<T | undefined> => {
  return new Promise((resolve, reject) => {
    getDb().get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row as T);
    });
  });
};

export const allQuery = <T>(sql: string, params: any[] = []): Promise<T[]> => {
  return new Promise((resolve, reject) => {
    getDb().all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows as T[]);
    });
  });
};

export const serialize = (fn: () => void): void => {
  getDb().serialize(fn);
};
