CREATE TABLE IF NOT EXISTS pkwt_employees (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS pkwt_employees_nip_idx
ON pkwt_employees (json_extract(data, '$.nip'));

CREATE INDEX IF NOT EXISTS pkwt_employees_name_idx
ON pkwt_employees (json_extract(data, '$.employee_name'));
