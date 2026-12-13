CREATE TABLE worker_request_limits (
  bucket CHAR(64) PRIMARY KEY,
  hits INTEGER NOT NULL,
  expires_at TIMESTAMPTZ(6) NOT NULL
);
