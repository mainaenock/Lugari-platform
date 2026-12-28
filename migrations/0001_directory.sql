-- Reporting copy of the account directory. Authority stays in Constituency.
CREATE TABLE IF NOT EXISTS accounts (
  account_id INTEGER PRIMARY KEY,
  public_name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  email TEXT,
  ward TEXT NOT NULL,
  account_type TEXT NOT NULL,
  access_role TEXT NOT NULL,
  projects TEXT,
  sms_opt_in INTEGER NOT NULL CHECK (sms_opt_in IN (0,1)),
  consent_updated_ms INTEGER,
  last_login_ms INTEGER,
  revision INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS accounts_ward_sms ON accounts(ward,sms_opt_in);
CREATE INDEX IF NOT EXISTS accounts_type_role ON accounts(account_type,access_role);
