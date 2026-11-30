#!/usr/bin/env bash
set -Eeuo pipefail

# Run from the repository root on the self-hosted runner/VM.
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_DIR="$ROOT_DIR/ecommerce-microservices"
K8S_DIR="$APP_DIR/k8s"
NAMESPACE="ecommerce"
CLUSTER="k3d-bluegreen-cluster"

: "${DOCKERHUB_USERNAME:?Set DOCKERHUB_USERNAME before running this script}"

command -v kubectl >/dev/null || { echo "kubectl tidak ditemukan"; exit 1; }
command -v openssl >/dev/null || { echo "openssl tidak ditemukan"; exit 1; }

kubectl config use-context "$CLUSTER"
kubectl cluster-info

echo "== Apply namespace =="
kubectl apply -f "$K8S_DIR/namespace.yaml"

echo "== Create shared secret only if it does not already exist =="
if ! kubectl get secret ecommerce-secret -n "$NAMESPACE" >/dev/null 2>&1; then
  JWT_SECRET="${JWT_SECRET:-$(openssl rand -hex 32)}"
  INTERNAL_TOKEN="${INTERNAL_TOKEN:-$(openssl rand -hex 32)}"
  kubectl create secret generic ecommerce-secret \
    -n "$NAMESPACE" \
    --from-literal=JWT_SECRET="$JWT_SECRET" \
    --from-literal=INTERNAL_TOKEN="$INTERNAL_TOKEN"
else
  echo "Secret ecommerce-secret sudah ada; nilai existing dipertahankan."
fi

echo "== Apply persistent volumes and claims =="
kubectl apply -f "$K8S_DIR/storage.yaml"

echo "== Render and apply service manifests with :latest images =="
for manifest in \
  auth-service.yaml \
  product-service.yaml \
  order-service.yaml \
  payment-service.yaml \
  notification-service.yaml \
  gateway.yaml
do
  rendered="$(mktemp)"
  sed \
    -e "s|__DOCKERHUB_USERNAME__|${DOCKERHUB_USERNAME}|g" \
    -e 's|__IMAGE_TAG__|latest|g' \
    "$K8S_DIR/$manifest" > "$rendered"

  if grep -Eq '__DOCKERHUB_USERNAME__|__IMAGE_TAG__' "$rendered"; then
    echo "Placeholder belum terganti pada $manifest"
    rm -f "$rendered"
    exit 1
  fi

  kubectl apply -f "$rendered"
  rm -f "$rendered"
done

echo "== Apply ingress =="
kubectl apply -f "$K8S_DIR/ingress.yaml"

echo "== Wait for all deployments =="
for deployment in \
  auth-service-backend auth-service-frontend \
  product-service-backend product-service-frontend \
  order-service-backend order-service-frontend \
  payment-service-backend payment-service-frontend \
  notification-service-backend notification-service-frontend \
  gateway
do
  kubectl rollout status "deployment/$deployment" -n "$NAMESPACE" --timeout=300s
done

echo "== Result =="
kubectl get deployments -n "$NAMESPACE" -o wide
kubectl get pods -n "$NAMESPACE" -o wide
kubectl get services -n "$NAMESPACE"

echo "Bootstrap selesai."
