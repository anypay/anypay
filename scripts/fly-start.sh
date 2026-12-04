#!/usr/bin/env bash
# Container entrypoint: start the local RabbitMQ broker when AMQP_URL points at
# this machine, then run the server (src/main.ts) with ts-node in transpile-only mode.
set -euo pipefail

case "${AMQP_URL:-}" in
  *127.0.0.1*|*localhost*)
    export RABBITMQ_NODENAME=rabbit@localhost
    rabbitmq-server -detached
    for i in $(seq 1 60); do
      rabbitmq-diagnostics -q check_port_connectivity >/dev/null 2>&1 && break
      sleep 1
    done
    echo "rabbitmq ready"
    ;;
esac

exec node -r ts-node/register/transpile-only -r tsconfig-paths/register src/main.ts
