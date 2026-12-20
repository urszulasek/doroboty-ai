CREATE TABLE shared_scenario (
  id integer PRIMARY KEY CHECK (id = 1),
  revision integer NOT NULL CHECK (revision >= 1),
  snapshot jsonb NOT NULL
);
