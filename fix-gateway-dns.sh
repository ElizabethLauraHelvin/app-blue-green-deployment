#!/usr/bin/env bash
set -euo pipefail

echo "=========================================="
echo " FIX GATEWAY DNS - KUBERNETES FQDN"
echo "=========================================="

# Pastikan berada di repository Git
git rev-parse --is-inside-work-tree >/dev/null

# Simpan daftar file konfigurasi tracked yang mengandung upstream Gateway
mapfile -t FILES < <(
  git grep -IlE \
    'set[[:space:]]+\$up[[:space:]]+http://(auth|product|order|payment|notification)-service-(backend|frontend):' \
    -- '*.conf' '*.nginx' '*.yaml' '*.yml' 'nginx.conf' \
    || true
)

if [ "${#FILES[@]}" -eq 0 ]; then
  echo "ERROR: File konfigurasi Gateway tidak ditemukan."
  echo "Cari konfigurasi dengan:"
  git grep -n 'product-service-frontend'
  exit 1
fi

echo "File yang akan diperbaiki:"
printf ' - %s\n' "${FILES[@]}"

# Backup dan ubah hostname menjadi FQDN
for FILE in "${FILES[@]}"; do
  cp "$FILE" "$FILE.bak"

  sed -i -E \
    's@(http://)(auth|product|order|payment|notification)-service-(backend|frontend):([0-9]+)@\1\2-service-\3.ecommerce.svc.cluster.local:\4@g' \
    "$FILE"

  echo "Updated: $FILE"
done

echo
echo "=========================================="
echo " HASIL PERUBAHAN"
echo "=========================================="

git diff -- "${FILES[@]}"

echo
echo "=========================================="
echo " VALIDASI"
echo "=========================================="

if git grep -nE \
  'set[[:space:]]+\$up[[:space:]]+http://(auth|product|order|payment|notification)-service-(backend|frontend):' \
  -- "${FILES[@]}"; then
  echo "ERROR: Masih ditemukan hostname pendek."
  exit 1
else
  echo "OK: Semua upstream yang ditemukan sudah menggunakan FQDN."
fi

echo
echo "=========================================="
echo " GIT COMMIT"
echo "=========================================="

git add -- "${FILES[@]}"

if git diff --cached --quiet; then
  echo "Tidak ada perubahan baru untuk di-commit."
  exit 0
fi

git commit -m "fix: use Kubernetes FQDN for gateway upstreams"

echo
echo "=========================================="
echo " SYNC DAN PUSH KE GITHUB"
echo "=========================================="

git pull --rebase origin main
git push origin main

echo
echo "=========================================="
echo " SELESAI"
echo "=========================================="
echo "Perubahan sudah dikirim ke GitHub."
echo "Periksa GitHub Actions untuk proses deployment."
