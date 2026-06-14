#!/usr/bin/env bash
# Seed inicial: crea (o resetea password de) admin con creds conocidas.
# Uso: ./infra/seed-admin.sh   [desde el root del repo, con el stack arriba]
set -euo pipefail

USERNAME="${1:-admin}"
PASSWORD="${2:-password123}"
ROLE="${3:-admin}"

# Generar hash bcrypt con cost 10 usando el bcrypt del backend container
HASH=$(docker exec atlas-backend node -e "
const bcrypt = require('bcrypt');
bcrypt.hash(process.argv[1], 10).then(h => console.log(h));
" "$PASSWORD")

# Upsert via psql en el container postgres
docker exec atlas-postgres psql -U atlas_admin -d proyecto_gestestion -c "
INSERT INTO users (id, username, password, role, status, \"createdAt\", \"updatedAt\")
VALUES (gen_random_uuid(), '$USERNAME', '$HASH', '$ROLE', 'Activo', NOW(), NOW())
ON CONFLICT (username) DO UPDATE
  SET password = EXCLUDED.password, role = EXCLUDED.role, status = 'Activo';
"

echo ""
echo "Usuario seedeado:"
echo "  username: $USERNAME"
echo "  password: $PASSWORD"
echo "  role:     $ROLE"
echo ""
echo "Login en: http://localhost"
