# SQL Query Agent for VS Code Copilot

A custom VS Code Copilot agent that safely executes SQL queries against multiple databases (SQLite, PostgreSQL, SQL Server) without using MCP servers.

## Overview

This project provides a lightweight SQL execution agent that allows you to:
- Execute SELECT queries directly from VS Code Copilot chat
- Query SQLite, PostgreSQL, or SQL Server databases
- Get results in JSON or Markdown table format
- Maintain query safety with validation rules

## Architecture

```
├── .github/
│   ├── agents/
│   │   └── sql-agent.agent.md          # Agent definition & configuration
│   └── workflow/
│       └── graph.yaml                  # Workflow orchestration
├── plugins/
│   └── db-plugin.js                    # Database connection & query logic
├── config/
│   └── .env                            # Database configuration
├── data/
│   └── mydb.db                         # SQLite database (example)
├── package.json                        # Dependencies
└── README.md                           # This file
```

## Installation

### 1. Clone or Download the Project
```bash
cd SQLAgent
```

### 2. Install Dependencies
```bash
npm install
```

This installs:
- `sqlite3` — For SQLite databases
- `pg` — For PostgreSQL
- `mssql` — For SQL Server
- `dotenv` — For environment variable management

### 3. Configure Database Connection

Edit `config/.env` and set your database type:

**For SQLite (default):**
```env
DB_TYPE=sqlite
SQLITE_PATH=./data/mydb.db
```

**For PostgreSQL:**
```env
DB_TYPE=postgres
DB_HOST=localhost
DB_USER=your_user
DB_PASS=your_password
DB_NAME=your_database
```

**For SQL Server:**
```env
DB_TYPE=sqlserver
DB_HOST=localhost
DB_USER=your_user
DB_PASS=your_password
DB_NAME=your_database
```

## Usage

### In VS Code Chat

If you have this agent configured in your workspace:

```
@sql-executor SELECT * FROM customers LIMIT 5
```

Or describe what you want:

```
@sql-executor get all customers with their order counts
```

### Via Command Line

```bash
# Query in JSON format
node --input-type=module --eval "
import('dotenv').then(m => { 
  m.config({ path: './config/.env' }); 
  import('./plugins/db-plugin.js').then(db => 
    db.runQuery('SELECT * FROM customers LIMIT 5').then(r => 
      console.log(JSON.stringify(r, null, 2))
    )
  );
})
"

# Query in table format
node --input-type=module --eval "
import('dotenv').then(m => { 
  m.config({ path: './config/.env' }); 
  import('./plugins/db-plugin.js').then(db => 
    db.runQuery('SELECT * FROM customers LIMIT 5', 'table').then(r => 
      console.log(r.formatted)
    )
  );
})
"
```

## Agent Features

### ✅ Query Safety

The agent enforces strict security rules:

- **SELECT Only** — Rejects INSERT, UPDATE, DELETE, DROP, and other modification queries
- **Injection Prevention** — Blocks common SQL injection patterns
- **Credential Sanitization** — Hides passwords/credentials from error messages

### ✅ Multi-Database Support

Automatically detects and connects to the configured database:
- SQLite (file-based, no server needed)
- PostgreSQL (production-grade)
- SQL Server (enterprise databases)

### ✅ Flexible Output Format

Results can be returned as:
- **JSON** (default) — Easy for programmatic processing
- **Markdown Table** — Human-readable format

### ✅ Error Handling

- Validates queries before execution
- Returns structured error responses
- Sanitizes error messages to prevent information leakage

## API Reference

### `runQuery(sqlQuery, format)`

Execute a SQL SELECT query.

**Parameters:**
- `sqlQuery` (string, required) — A SQL SELECT statement
- `format` (string, optional) — Output format: `'json'` (default) or `'table'`

**Returns:**
```javascript
{
  success: true,           // Query execution success
  rowCount: 5,            // Number of rows returned
  rows: [...],            // Array of result rows
  formatted: "..."        // Formatted output (JSON or table)
}
```

**Error Response:**
```javascript
{
  success: false,
  error: "Error message",
  rowCount: 0
}
```

**Example:**
```javascript
import { runQuery } from './plugins/db-plugin.js';

const result = await runQuery('SELECT * FROM customers');
console.log(`Found ${result.rowCount} customers`);
```

## Examples

### Count Customers
```
@sql-executor How many customers do we have?
```

```bash
SELECT COUNT(*) as customer_count FROM customers
```

### List Customer Names
```
@sql-executor Get all customer names
```

```bash
SELECT name FROM customers
```

### Top Customers by Orders
```
@sql-executor Show me the top 2 customers with most orders
```

```bash
SELECT c.name, COUNT(o.id) as order_count 
FROM customers c 
LEFT JOIN orders o ON c.id = o.customer_id 
GROUP BY c.id 
ORDER BY order_count DESC 
LIMIT 2
```

### Filter by Condition
```
@sql-executor Find all pending orders
```

```bash
SELECT * FROM orders WHERE status = 'Pending'
```

## Configuration Files

### Agent Definition (`.github/agents/sql-agent.agent.md`)

Defines the agent's behavior, description, and tools:
```yaml
---
description: "Execute SQL SELECT queries and retrieve results"
name: "SQL Query Executor"
tools: [execute, read]
user-invocable: true
---
```

### Workflow (`.github/workflow/graph.yaml`)

Orchestrates the agent execution:
```yaml
nodes:
  - id: sql-agent
    type: agent
    definition: ../agents/sql-agent.agent.md
    implementation: ../plugins/db-plugin.js
```

### Database Plugin (`plugins/db-plugin.js`)

Implements the core logic:
- Query validation
- Database connection
- Result formatting
- Error handling

## Troubleshooting

### "Only SELECT queries are allowed"
The agent only permits SELECT statements for safety. INSERT, UPDATE, DELETE, and DROP queries are rejected.

### "Unsupported DB_TYPE: undefined"
Make sure `config/.env` exists and is properly configured. The environment variables may not be loading.

**Fix:**
```bash
# Check if .env exists
ls config/.env

# Manually load it
export $(cat config/.env | xargs)
```

### Database Connection Fails
Verify your database credentials in `config/.env`:
- Host is correct
- Username/password are valid
- Database name exists
- Port (if needed) is specified

### No Results Returned
- Check that your table names are correct
- Verify the data exists in the database
- Try a simpler query first: `SELECT * FROM your_table LIMIT 1`

## Security Best Practices

1. **Never commit credentials** — Add `config/.env` to `.gitignore` (already done)
2. **Use SELECT only** — Agent blocks modification queries
3. **Sanitize inputs** — The agent validates all queries before execution
4. **Log access** — Consider adding audit logging for production use
5. **Encrypt credentials** — Use environment variable vaults for sensitive data

## Performance Considerations

- **Connection pooling** — Each query opens/closes a connection (acceptable for light load)
- **Query limits** — Use `LIMIT` clause to restrict large result sets
- **Timeout** — Node.js default timeout is 10 seconds
- **Memory** — Results must fit in Node.js memory (~2GB typical)

For high-volume production use, consider:
- Adding connection pooling
- Implementing caching
- Adding query execution timeout

## Contributing

To extend this agent:

1. **Add new database type** — Update `getDbClient()` in `db-plugin.js`
2. **Add new validation rules** — Modify `validateQuery()` function
3. **Add result formatters** — Extend `formatResults()` function
4. **Add logging** — Implement audit trail for queries

## License

MIT

## Support

For issues or questions:
1. Check the Troubleshooting section
2. Verify `.env` configuration
3. Test with a simple `SELECT` query first
4. Check Node.js version (requires v16+)
