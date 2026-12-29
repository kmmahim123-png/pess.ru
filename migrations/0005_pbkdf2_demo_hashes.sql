-- Upgrade seeded demo user passwordHash from slow pure-JS bcrypt to native Web Crypto PBKDF2-SHA256 (<1ms on Cloudflare Workers)
UPDATE "User"
SET "passwordHash" = 'pbkdf2_sha256$100000$2b7047e72b23879814995df774c8e7a5$ad9901eaa17905a30bfe67ef6e815a4e3c8a9f2fb985afe8981f3cad4e710650'
WHERE "passwordHash" LIKE '$2%';
