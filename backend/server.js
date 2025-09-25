// backend/server.js
import express from "express";
import bodyParser from "body-parser";
import cors from "cors";
import pkg from "pg";

// process.env.TZ = "Asia/Dubai";

console.log('=====TZ', process.env.TZ)

const { Pool, types } = pkg;
const app = express();
app.use(bodyParser.json());
app.use(cors());

// ==================
// Override parser
// ==================


const pool = new Pool({
  user: "postgres",
  host: "localhost",
  database: "testdb",
  password: "1234",
  port: 5432,
});

// ================= Lưu thời gian =================
app.post("/save", async (req, res) => {
  try {
    const { datetime } = req.body;
    //chuyển string từ frontend thành đối tượng Date
    //const utcDate = new Date(datetime);

    // ép về UTC 
    //const utcstring = utcDate.toISOString();

    console.log("--- thời gian trước khi lưu (frontend gửi): " + datetime);
    console.log("-- thời gian new date" + new Date(datetime).toISOString());
    const test = `INSERT INTO time_test (ts_with_tz, ts_without_tz) VALUES ('${datetime}', '${datetime}') RETURNING *`;
    console.log("test=====", test);
    
    //console.log(`INSERT INTO time_test (ts_with_tz, ts_without_tz) VALUES ('${datetime}', '${datetime}') RETURNING *`);
    const result = await pool.query(test);

    //console.log("💾 Inserted:", result.rows[0]);
    res.json({ ...result.rows[0]});
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong" });
  }
});

// ================= Lấy danh sách raw từ DB =================
app.get("/times", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM time_test ORDER BY id DESC");
    console.log("get time from DB: ", result.rows);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong" });
  }
});

// ============ delete function ==============
app.delete("/delete/:id", async(req, res) => {
  const {id} = req.params;
  try{
    await pool.query("DELETE FROM time_test WHERE id =$1", [id]); //postgreSQL
    res.json({success: true});
  } catch(err){
    console.error("Delete error: ", err.message);
    res.status(500).json({error: "delete failed"});
  }
})

/*
async function main() {
  const result = await pool.query("SELECT id, ts_with_tz, ts_without_tz FROM time_test ORDER BY id DESC LIMIT 1");

  console.log("📌 Raw data từ PostgreSQL:");
  console.log(result.rows[0]);
}
*/
//main().catch(console.error);
app.listen(4000, () => console.log("🚀 Backend chạy ở http://localhost:4000"));
