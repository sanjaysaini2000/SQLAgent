import sqlite3 from 'sqlite3';
import { Client as PgClient } from 'pg';
import sql from 'mssql'; // for SQL Server

/**
 * Validates SQL query - only allows SELECT statements
 * @param {string} sqlQuery - The SQL query to validate
 * @throws {Error} If query is not a SELECT statement
 */
function validateQuery(sqlQuery) {
  const trimmed = sqlQuery.trim();
  // Enhanced validation: reject non-SELECT queries including those with comments/tricks
  if (!/^\s*select\s+/i.test(trimmed)) {
    throw new Error("Only SELECT queries are allowed. No INSERT, UPDATE, DELETE, DROP, or other modifications.");
  }
  // Additional check for common injection patterns
  if (/;\s*(?:insert|update|delete|drop|alter|create|exec|execute)/i.test(trimmed)) {
    throw new Error("Query contains forbidden SQL commands. Only SELECT is permitted.");
  }
}

/**
 * Formats query results for display
 * @param {Array} rows - Array of result rows
 * @param {string} format - 'json' or 'table' (default: 'json')
 * @returns {string} Formatted result
 */
function formatResults(rows, format = 'json') {
  if (!rows || rows.length === 0) {
    return "No results found.";
  }
  
  if (format === 'table') {
    // Create markdown table
    const keys = Object.keys(rows[0]);
    const header = "| " + keys.join(" | ") + " |";
    const separator = "| " + keys.map(() => "-").join(" | ") + " |";
    const body = rows.map(row => 
      "| " + keys.map(k => String(row[k] || "")).join(" | ") + " |"
    ).join("\n");
    return `${header}\n${separator}\n${body}`;
  }
  
  return JSON.stringify(rows, null, 2);
}

// Factory to pick DB client based on env
function getDbClient() {
  const dbType = process.env.DB_TYPE; // "sqlite" | "postgres" | "sqlserver"

  if (dbType === 'sqlite') {
    return {
      query: async (q) => {
        return new Promise((resolve, reject) => {
          const db = new sqlite3.Database(process.env.SQLITE_PATH);
          db.all(q, [], (err, rows) => {
            db.close();
            if (err) reject(err);
            else resolve(rows);
          });
        });
      }
    };
  }

  if (dbType === 'postgres') {
    const client = new PgClient({
      host: process.env.DB_HOST,
      user: process.env.DB_USER,
      password: process.env.DB_PASS,
      database: process.env.DB_NAME,
    });
    return {
      query: async (q) => {
        await client.connect();
        const res = await client.query(q);
        await client.end();
        return res.rows;
      }
    };
  }

  if (dbType === 'sqlserver') {
    return {
      query: async (q) => {
        const pool = await sql.connect({
          user: process.env.DB_USER,
          password: process.env.DB_PASS,
          server: process.env.DB_HOST,
          database: process.env.DB_NAME,
          options: { encrypt: true, trustServerCertificate: true }
        });
        const result = await pool.request().query(q);
        await pool.close();
        return result.recordset;
      }
    };
  }

  throw new Error(`Unsupported DB_TYPE: ${dbType}`);
}

/**
 * Main entry point - executes a validated SQL query
 * @param {string} sqlQuery - The SQL query to execute
 * @param {string} format - Result format: 'json' or 'table' (default: 'json')
 * @returns {Object} Contains rows and formatted output
 */
export async function runQuery(sqlQuery, format = 'json') {
  try {
    // Validate query for safety
    validateQuery(sqlQuery);

    const client = getDbClient();
    const rows = await client.query(sqlQuery);
    const formatted = formatResults(rows, format);
    
    return { 
      success: true,
      rowCount: rows.length,
      rows,
      formatted 
    };
  } catch (error) {
    // Sanitize error message to prevent credential exposure
    const message = error.message.replace(/password|credential|secret/gi, '***');
    return {
      success: false,
      error: message,
      rowCount: 0
    };
  }
}