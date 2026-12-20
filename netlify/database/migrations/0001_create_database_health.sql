CREATE TABLE database_health (
  id integer PRIMARY KEY CHECK (id = 1)
);

INSERT INTO database_health (id) VALUES (1);
