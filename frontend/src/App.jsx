import React, { useState, useEffect } from "react";

function App() {
  const [datetime, setDatetime] = useState(""); // datetime user chọn
  const [records, setRecords] = useState([]);

  // Lưu thời gian
  const saveTime = async () => {
    if (!datetime) {
      alert("Vui lòng chọn ngày giờ!");
      return;
    }

     // Chuyển từ local time sang UTC ISO string
    //const dt = new Date(datetime);       // datetime-local được coi là local
    //const isoUTC = dt.toISOString();     // "YYYY-MM-DDTHH:mm:ss.sssZ"

    const res = await fetch("http://localhost:4000/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ datetime }), 
    });
    const data = await res.json();

    setRecords((prev) => [
      ...prev,
      {
        id: data.id,
        clientTime: datetime,           // giữ nguyên giờ client
        withTZ: data.ts_with_tz,
        withoutTZ: data.ts_without_tz,
      },
    ]);
  };

  //delete function
  const deleteTime = async(id) => {
    const res = await fetch(`http://localhost:4000/delete/${id}`,{
      method: "DELETE",
    });
    
    if(res.ok){
        setRecords((prev) => prev.filter((r) => r.id !== id));
    } else{
      alert("delete failure");
    }
  }

  // Fetch dữ liệu từ DB để hiển thị
  const fetchTimes = async () => {
    const res = await fetch("http://localhost:4000/times");
    const dbData = await res.json();


    const enriched = dbData.map((r) => ({
      id: r.id,
      clientTime: r.client_time || "",        // nếu backend lưu client_time, dùng luôn
      backendReceived: r.backend_received || "", // nếu backend lưu backend_received
      withTZ: new Date(r.ts_with_tz).toString(), 
      withoutTZ: new Date(r.ts_without_tz).toString(),
    }));

    setRecords(enriched);
  };

  useEffect(() => {
    fetchTimes();
  }, []);

  return (
    <div style={{ padding: "20px" }}>
      <h2>🔍 So sánh thời gian</h2>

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

      <h3>TIME GET</h3>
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
          {records.map((r) => (
            <tr key={r.id}>
              <td>{r.id}</td>
              <td>{r.clientTime}</td>
              <td>{r.withTZ}</td>
              <td>{r.withoutTZ}</td>
              <td>
                <button onClick={() => deleteTime(r.id)}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default App;