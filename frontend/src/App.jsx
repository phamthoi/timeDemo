import React, { useState, useEffect } from "react";

function App() {
  const [datetime, setDatetime] = useState("");
  const [records, setRecords] = useState([]);
  const [limit, setLimit] = useState("");
  const [tz, setTz] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Format date theo timezone
  function formatDate(dateString, tz) {
    if (!dateString) return "";
    const d = new Date(dateString);
    return new Intl.DateTimeFormat("en-GB", {
      dateStyle: "full",
      timeStyle: "long",
      timeZone: tz || "Asia/Ho_Chi_Minh",
    }).format(d);
  }

  // Parse form-urlencoded string -> array of objects
  function parseFormUrlEncoded(text) {
    if (!text) return [];
    const records = [];
    const parts = text.split("&id=").map((part, index) =>
      index === 0 ? part : "id=" + part
    );

    parts.forEach((part) => {
      const obj = {};
      part.split("&").forEach((pair) => {
        const [k, v] = pair.split("=");
        if (k) obj[decodeURIComponent(k)] = decodeURIComponent(v || "");
      });
      records.push(obj);
    });

    return records;
  }

  // Lưu thời gian
  const saveTime = async () => {
    if (!datetime) {
      alert("Vui lòng chọn ngày giờ!");
      return;
    }

    const dt = new Date(datetime);
    const isoUTC = dt.toISOString();

    try {
      const res = await fetch("http://localhost:4000/save", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: `datetime=${encodeURIComponent(isoUTC)}`,
      });

      const text = await res.text();

      if (!res.ok) {
        setError(`Save failed: ${text}`);
        return;
      }

      const [record] = parseFormUrlEncoded(text);

      setRecords((prev) => [
        ...prev,
        {
          id: record.id,
          clientTime: datetime,
          withTZ: record.ts_with_tz,
          withoutTZ: record.ts_without_tz,
        },
      ]);
    } catch (err) {
      setError("Save failed: " + err.message);
    }
  };

  // Delete record
  const deleteTime = async (id) => {
    try {
      const res = await fetch(`http://localhost:4000/delete/${id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const data = await res.json();
        setError(`Delete failed: ${data.error || "Unknown error"}`);
        return;
      }

      setRecords((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      setError("Delete failed: " + err.message);
    }
  };

  // Fetch tất cả records
  const fetchTimes = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("http://localhost:4000/times?format=form");
      const text = await res.text();

      if (!res.ok) {
        setError(`Fetch failed: ${text}`);
        return;
      }

      const parsed = parseFormUrlEncoded(text);
      const enriched = parsed.map((r) => ({
        id: r.id,
        clientTime: r.client_time ? new Date(r.client_time).toLocaleString() : "",
        withTZ: r.ts_with_tz_converted
          ? new Date(r.ts_with_tz_converted).toLocaleString()
          : r.ts_with_tz
          ? new Date(r.ts_with_tz).toLocaleString()
          : "",
        withoutTZ: r.ts_without_tz
          ? new Date(r.ts_without_tz).toLocaleString()
          : "",
      }));

      setRecords(enriched);
    } catch (err) {
      setError("Fetch failed: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  // Fetch filtered records
  const fetchFilteredTimes = async () => {
    setLoading(true);
    setError("");
    let url = "http://localhost:4000/times/filter";
    const params = [];
    if (limit) params.push(`limit=${limit}`);
    if (tz) params.push(`tz=${tz}`);
    if (params.length) url += "?" + params.join("&");

    try {
      const res = await fetch(url);
      const data = await res.json();

      if (!res.ok) {
        setError(`Fetch filtered failed: ${data.error || "Unknown error"}`);
        return;
      }

      const enriched = data.map((r) => ({
        id: r.id,
        clientTime: r.client_time || "",
        backendReceived: r.backend_received || "",
        withTZ: r.ts_with_tz_converted
          ? formatDate(r.ts_with_tz_converted, tz)
          : formatDate(r.ts_with_tz, tz),
        withoutTZ: formatDate(r.ts_without_tz, tz),
      }));

      setRecords(enriched);
    } catch (err) {
      setError("Fetch filtered failed: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTimes();
  }, []);

  return (
    <div style={{ padding: "20px" }}>
      <h2>🔍 So sánh thời gian</h2>
      {error && <div style={{ color: "red", marginBottom: "10px" }}>{error}</div>}
      {loading && <div>Loading...</div>}

      <label>
        Chọn ngày giờ:
        <input
          type="datetime-local"
          value={datetime}
          onChange={(e) => setDatetime(e.target.value)}
          style={{ marginLeft: "10px" }}
        />
      </label>
      <button onClick={saveTime} style={{ marginLeft: "10px" }}>
        💾 Lưu thời gian
      </button>

      <div style={{ marginTop: "20px" }}>
        <h3>🔎 Lọc với Query Param</h3>
        <label>
          Limit:
          <input
            type="number"
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            style={{ marginLeft: "10px", marginRight: "20px" }}
          />
        </label>
        <label>
          Timezone:
          <input
            type="text"
            placeholder="VD: Asia/Tokyo"
            value={tz}
            onChange={(e) => setTz(e.target.value)}
            style={{ marginLeft: "10px" }}
          />
        </label>
        <button onClick={fetchFilteredTimes} style={{ marginLeft: "10px" }}>
          📥 Lọc từ DB
        </button>
      </div>

      <h3 style={{ marginTop: "20px" }}>📋 TIME GET</h3>
      <table border="1" cellPadding="5">
        <thead>
          <tr>
            <th>ID</th>
            <th>Client gửi</th>
            <th>DB ts_with_tz</th>
            <th>DB ts_without_tz</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {records.map((r, idx) => (
            <tr key={r.id || idx}>
              <td>{r.id}</td>
              <td>{r.clientTime}</td>
              <td>{r.withTZ}</td>
              <td>{r.withoutTZ}</td>
              <td>
                <button onClick={() => deleteTime(r.id)}>❌ Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default App;
