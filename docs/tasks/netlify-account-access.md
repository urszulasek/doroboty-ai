# Test account permissions

Use the verified Netlify Identity user ID for candidate access. Employer access requires an explicit company membership in PostgreSQL. Account access is read-only and returns only the caller's memberships. The migration seeds one synthetic company and grants no memberships.

Verify an anonymous request returns 401, a new account returns an empty employer company list, and a manager-granted membership appears only for its intended account. Future offer and application endpoints must enforce ownership at every read and write.
