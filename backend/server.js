// backend/server.js
import http from "http";
import url from "url";
import pkg from "pg";

const { Pool } = pkg;

// ================= Config PostgreSQL =================
const pool = new Pool({
  user: "postgres",
  host: "localhost",
  database: "testdb",
  password: "1234",
  port: 5432,
});

// ================= Utility =================

// đọc body x-www-form-urlencoded hoặc raw
function getRequestBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk.toString()));
    req.on("end", () => {
      try {
        const contentType = req.headers["content-type"] || "";
        if (contentType.includes("application/x-www-form-urlencoded")) {
          const params = {};
          body.split("&").forEach((pair) => {
            const [k, v] = pair.split("=");
            params[decodeURIComponent(k)] = decodeURIComponent(v || "");
          });
          resolve(params);
        } else {
          resolve({ raw: body });
        }
      } catch (err) {
        reject(err);
      }
    });
  });
}

// parse path param kiểu /delete/:id
function getPathParam(pathname, pattern) {
  const parts = pathname.split("/").filter(Boolean);
  const patParts = pattern.split("/").filter(Boolean);
  if (parts.length !== patParts.length) return null;

  const params = {};
  for (let i = 0; i < patParts.length; i++) {
    if (patParts[i].startsWith(":")) {
      params[patParts[i].slice(1)] = parts[i];
    } else if (patParts[i] !== parts[i]) {
      return null;
    }
  }
  return params;
}

// set header CORS
function setCors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

// convert object hoặc array thành x-www-form-urlencoded
function toFormUrlEncoded(data) {
  if (Array.isArray(data)) {
    return data
      .map((row) =>
        Object.entries(row)
          .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
          .join("&")
      )
      .join("&");
  } else {
    return Object.entries(data)
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join("&");
  }
}

// ================= HTTP Server =================
const server = http.createServer(async (req, res) => {
  setCors(res);

  if (req.method === "OPTIONS") {
    res.writeHead(204); // No Content
    res.end();
    return;
  }

  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;

  // -------- POST /save --------
  if (req.method === "POST" && pathname === "/save") {
    try {
      const body = await getRequestBody(req);
      const { datetime } = body;

      if (!datetime) {
        res.writeHead(400, { "Content-Type": "application/x-www-form-urlencoded" });
        res.end("error=Missing+datetime+field");
        return;
      }

      const sql = `INSERT INTO time_test (ts_with_tz, ts_without_tz)
                   VALUES ($1, $2) RETURNING *`;
      const result = await pool.query(sql, [datetime, datetime]);

      res.writeHead(200, { "Content-Type": "application/x-www-form-urlencoded" });
      res.end(toFormUrlEncoded(result.rows[0]));
    } catch (err) {
      console.error(err);
      res.writeHead(500, { "Content-Type": "application/x-www-form-urlencoded" });
      res.end("error=Server+error");
    }
    return;
  }

  // -------- GET /times --------
  if (req.method === "GET" && pathname === "/times") {
    try {
      const result = await pool.query("SELECT * FROM time_test ORDER BY id DESC");
      const format = parsedUrl.query.format;

      res.writeHead(200, {
        "Content-Type":
          format === "form"
            ? "application/x-www-form-urlencoded"
            : "application/x-www-form-urlencoded",
      });

      res.end(toFormUrlEncoded(result.rows));
    } catch (err) {
      console.error(err);
      res.writeHead(500, { "Content-Type": "application/x-www-form-urlencoded" });
      res.end("error=Server+error");
    }
    return;
  }

  // -------- GET /times/filter?limit=&tz= --------
  if (req.method === "GET" && pathname === "/times/filter") {
    const { limit, tz } = parsedUrl.query;

    try {
      let sql, params = [];

      if (tz && limit) {
        sql = `SELECT id,
                      ts_with_tz AT TIME ZONE $1 AS ts_with_tz_converted,
                      ts_without_tz
               FROM time_test
               ORDER BY id DESC
               LIMIT $2`;
        params = [tz, parseInt(limit)];
      } else if (tz) {
        sql = `SELECT id,
                      ts_with_tz AT TIME ZONE $1 AS ts_with_tz_converted,
                      ts_without_tz
               FROM time_test
               ORDER BY id DESC`;
        params = [tz];
      } else if (limit) {
        sql = `SELECT id, ts_with_tz, ts_without_tz
               FROM time_test
               ORDER BY id DESC
               LIMIT $1`;
        params = [parseInt(limit)];
      } else {
        sql = `SELECT id, ts_with_tz, ts_without_tz
               FROM time_test
               ORDER BY id DESC`;
      }

      const result = await pool.query(sql, params);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(result.rows));
    } catch (err) {
      console.error("❌ Error in /times/filter:", err);
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Something went wrong" }));
    }
    return;
  }

  // -------- DELETE /delete/:id --------
  if (req.method === "DELETE") {
    const params = getPathParam(pathname, "/delete/:id");
    if (params) {
      try {
        await pool.query("DELETE FROM time_test WHERE id=$1", [params.id]);
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ success: true }));
      } catch (err) {
        console.error(err);
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "delete failed" }));
      }
      return;
    }
  }

  // -------- 404 --------
  res.writeHead(404, { "Content-Type": "text/plain" });
  res.end("Not Found");
});

// listen
server.listen(4000, () => console.log("🚀 Server running on http://localhost:4000"));
