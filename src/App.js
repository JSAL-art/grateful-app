import React, { useEffect, useMemo, useState } from "react";
const STORAGE_KEY = "grateful.v1.entries";

function formatDateKey(d = new Date()) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function toLocalDateLabel(dateKey) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString(undefined, {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function download(filename, text) {
  const el = document.createElement("a");
  el.setAttribute(
    "href",
    "data:text/plain;charset=utf-8," + encodeURIComponent(text)
  );
  el.setAttribute("download", filename);
  el.style.display = "none";
  document.body.appendChild(el);
  el.click();
  document.body.removeChild(el);
}

export default function GratefulApp() {
  const todayKey = formatDateKey();
  const [entries, setEntries] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  });
  const [input, setInput] = useState("");
  const [showHistory, setShowHistory] = useState(true);
  const [filter, setFilter] = useState("");

  // Persist
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch {}
  }, [entries]);

  // Derived: today's list & all date keys sorted desc
  const todayList = entries[todayKey] || [];
  const dateKeysDesc = useMemo(
    () => Object.keys(entries).sort((a, b) => (a < b ? 1 : -1)),
    [entries]
  );

  // Streak calculation
  const streak = useMemo(() => {
    let s = 0;
    const now = new Date();
    for (let i = 0; i < 3650; i++) {
      // up to 10y
      const dt = new Date(now);
      dt.setDate(now.getDate() - i);
      const key = formatDateKey(dt);
      if (entries[key] && entries[key].length > 0) s++;
      else break;
    }
    return s;
  }, [entries]);

  function addItem() {
    const text = input.trim();
    if (!text) return;
    setEntries((prev) => {
      const list = prev[todayKey] ? [...prev[todayKey]] : [];
      list.unshift({ id: crypto.randomUUID(), text, createdAt: Date.now() });
      return { ...prev, [todayKey]: list };
    });
    setInput("");
  }

  function updateItem(dateKey, id, text) {
    setEntries((prev) => ({
      ...prev,
      [dateKey]: (prev[dateKey] || []).map((it) =>
        it.id === id ? { ...it, text } : it
      ),
    }));
  }

  function deleteItem(dateKey, id) {
    setEntries((prev) => ({
      ...prev,
      [dateKey]: (prev[dateKey] || []).filter((it) => it.id !== id),
    }));
  }

  function clearToday() {
    if (!todayList.length) return;
    // eslint-disable-next-line no-restricted-globals
    if (confirm("Clear today's entries?")) {
      setEntries((prev) => ({ ...prev, [todayKey]: [] }));
    }
  }

  function exportJSON() {
    download(`grateful-${todayKey}.json`, JSON.stringify(entries, null, 2));
  }

  function exportCSV() {
    const rows = ["date,text"]; // header
    for (const key of Object.keys(entries)) {
      for (const it of entries[key]) {
        const safe = '"' + (it.text || "").replaceAll('"', '""') + '"';
        rows.push(`${key},${safe}`);
      }
    }
    download(`grateful-${todayKey}.csv`, rows.join("\n"));
  }

  function importJSON(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const obj = JSON.parse(e.target?.result || "{}");
        if (typeof obj === "object" && obj) {
          setEntries((prev) => ({ ...prev, ...obj }));
        }
      } catch (err) {
        alert("Could not import file.");
      }
    };
    reader.readAsText(file);
  }

  // Filtered history
  const filteredDateKeys = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return dateKeysDesc;
    return dateKeysDesc.filter((k) =>
      (entries[k] || []).some((it) => it.text.toLowerCase().includes(q))
    );
  }, [filter, dateKeysDesc, entries]);

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100 flex items-start justify-center p-6">
      <div className="w-full max-w-2xl">
        {/* Header */}
        <header className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Grateful</h1>
            <p className="text-sm text-neutral-500 dark:text-neutral-400">
              A tiny daily gratitude journal.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm rounded-full border border-neutral-200 dark:border-neutral-800 px-3 py-1">
              Streak: <strong>{streak}</strong> {streak === 1 ? "day" : "days"}
            </span>
            <button
              onClick={exportCSV}
              className="text-sm rounded-full border px-3 py-1 hover:bg-neutral-100 dark:hover:bg-neutral-900 border-neutral-200 dark:border-neutral-800"
            >
              Export CSV
            </button>
            <button
              onClick={exportJSON}
              className="text-sm rounded-full border px-3 py-1 hover:bg-neutral-100 dark:hover:bg-neutral-900 border-neutral-200 dark:border-neutral-800"
            >
              Backup
            </button>
            <label className="text-sm rounded-full border px-3 py-1 hover:bg-neutral-100 dark:hover:bg-neutral-900 border-neutral-200 dark:border-neutral-800 cursor-pointer">
              Restore
              <input
                type="file"
                accept="application/json"
                className="hidden"
                onChange={(e) =>
                  e.target.files && importJSON(e.target.files[0])
                }
              />
            </label>
          </div>
        </header>

        {/* Today Card */}
        <section className="mb-8 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 bg-white/60 dark:bg-white/5 backdrop-blur">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold">
              Today • {toLocalDateLabel(todayKey)}
            </h2>
            <button
              onClick={clearToday}
              className="text-xs rounded-full border px-3 py-1 hover:bg-neutral-100 dark:hover:bg-neutral-900 border-neutral-200 dark:border-neutral-800"
            >
              Clear
            </button>
          </div>

          <div className="flex gap-2 mb-3">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  addItem();
                }
              }}
              placeholder="Write one thing you're grateful for…"
              className="flex-1 rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 py-2 bg-white dark:bg-neutral-900 outline-none focus:ring-2 focus:ring-neutral-300 dark:focus:ring-neutral-700"
            />
            <button
              onClick={addItem}
              className="rounded-xl px-4 py-2 border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-900"
            >
              Add
            </button>
          </div>

          {todayList.length === 0 ? (
            <p className="text-sm text-neutral-500 dark:text-neutral-400">
              Tip: Aim for 3 small things. Big joy, tiny notes.
            </p>
          ) : (
            <ul className="space-y-2">
              {todayList.map((it) => (
                <EditableItem
                  key={it.id}
                  item={it}
                  dateKey={todayKey}
                  onSave={updateItem}
                  onDelete={deleteItem}
                />
              ))}
            </ul>
          )}
        </section>

        {/* History */}
        <section className="rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 bg-white/60 dark:bg-white/5 backdrop-blur">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold">History</h2>
            <button
              onClick={() => setShowHistory((v) => !v)}
              className="text-xs rounded-full border px-3 py-1 hover:bg-neutral-100 dark:hover:bg-neutral-900 border-neutral-200 dark:border-neutral-800"
            >
              {showHistory ? "Hide" : "Show"}
            </button>
          </div>
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Search past notes…"
            className="mb-4 w-full rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 py-2 bg-white dark:bg-neutral-900 outline-none focus:ring-2 focus:ring-neutral-300 dark:focus:ring-neutral-700"
          />

          {showHistory && (
            <div className="space-y-4">
              {filteredDateKeys.length === 0 && (
                <p className="text-sm text-neutral-500 dark:text-neutral-400">
                  No matching days yet.
                </p>
              )}

              {filteredDateKeys.map((dateKey) => (
                <div
                  key={dateKey}
                  className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-3"
                >
                  <div className="text-sm font-medium mb-2">
                    {toLocalDateLabel(dateKey)}
                  </div>
                  {(entries[dateKey] || []).length === 0 ? (
                    <p className="text-sm text-neutral-500 dark:text-neutral-400">
                      (No entries)
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {(entries[dateKey] || []).map((it) => (
                        <EditableItem
                          key={it.id}
                          item={it}
                          dateKey={dateKey}
                          onSave={updateItem}
                          onDelete={deleteItem}
                        />
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Footer */}
        <footer className="text-center text-xs text-neutral-500 dark:text-neutral-500 mt-6">
          Private by default. Data stays in your browser. ✨
        </footer>
      </div>
    </div>
  );
}

function EditableItem({ item, dateKey, onSave, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(item.text);

  useEffect(() => setText(item.text), [item.text]);

  return (
    <li className="group flex items-start gap-2">
      {editing ? (
        <>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={2}
            className="flex-1 rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 py-2 bg-white dark:bg-neutral-900 outline-none focus:ring-2 focus:ring-neutral-300 dark:focus:ring-neutral-700"
          />
          <button
            className="text-xs rounded-full border px-3 py-1 hover:bg-neutral-100 dark:hover:bg-neutral-900 border-neutral-200 dark:border-neutral-800"
            onClick={() => {
              onSave(dateKey, item.id, text.trim());
              setEditing(false);
            }}
          >
            Save
          </button>
        </>
      ) : (
        <>
          <div className="flex-1 rounded-xl border border-transparent group-hover:border-neutral-200 dark:group-hover:border-neutral-800 px-3 py-2">
            <div className="whitespace-pre-wrap leading-relaxed">
              {item.text}
            </div>
            <div className="text-[10px] text-neutral-400 mt-1">
              {new Date(item.createdAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </div>
          </div>
          <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              className="text-xs rounded-full border px-3 py-1 hover:bg-neutral-100 dark:hover:bg-neutral-900 border-neutral-200 dark:border-neutral-800"
              onClick={() => setEditing(true)}
            >
              Edit
            </button>
            <button
              className="text-xs rounded-full border px-3 py-1 hover:bg-neutral-100 dark:hover:bg-neutral-900 border-neutral-200 dark:border-neutral-800"
              onClick={() => onDelete(dateKey, item.id)}
            >
              Delete
            </button>
          </div>
        </>
      )}
    </li>
  );
}
// import logo from './logo.svg';
// import './App.css';

// function App() {
//   return (
//     <div className="App">
//       <header className="App-header">
//         <img src={logo} className="App-logo" alt="logo" />
//         <p>
//           Edit <code>src/App.js</code> and save to reload.
//         </p>
//         <a
//           className="App-link"
//           href="https://reactjs.org"
//           target="_blank"
//           rel="noopener noreferrer"
//         >
//           Learn React
//         </a>
//       </header>
//     </div>
//   );
// }

// export default App;
