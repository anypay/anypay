#!/usr/bin/env bash
# Generate a JWT signing key pair (RS512 needs RSA) OUTSIDE version control.
#
#   scripts/generate-jwt-keys.sh [output-dir]      (default: .jwt-keys, git-ignored)
#
# Then either point at the files:
#   JWT_PRIVATE_KEY_PATH=.jwt-keys/private.pem JWT_PUBLIC_KEY_PATH=.jwt-keys/public.pem
# or pass PEM contents through the environment / your secret manager:
#   JWT_PRIVATE_KEY="$(cat .jwt-keys/private.pem)" JWT_PUBLIC_KEY="$(cat .jwt-keys/public.pem)"
set -euo pipefail
dir="${1:-.jwt-keys}"
mkdir -p "$dir"
umask 077
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:4096 -out "$dir/private.pem"
openssl pkey -in "$dir/private.pem" -pubout -out "$dir/public.pem"
echo "Wrote $dir/private.pem and $dir/public.pem (do not commit them)."
