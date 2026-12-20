CREATE TABLE companies (
  id text PRIMARY KEY,
  name text NOT NULL CHECK (length(trim(name)) > 0)
);

CREATE TABLE company_memberships (
  identity_user_id uuid NOT NULL,
  company_id text NOT NULL REFERENCES companies (id) ON DELETE CASCADE,
  PRIMARY KEY (identity_user_id, company_id)
);

INSERT INTO companies (id, name) VALUES ('demo-aiph3', 'Firma testowa AIPH3');
