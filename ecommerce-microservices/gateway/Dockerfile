FROM nginx:1.27-alpine

RUN rm -f /etc/nginx/conf.d/default.conf

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY proxy_params /etc/nginx/proxy_params
COPY 10-resolver.sh /docker-entrypoint.d/10-resolver.sh
COPY shared/ /usr/share/nginx/html/shared/

# Pastikan skrip bisa dieksekusi walau di-build dari Windows
RUN sed -i 's/\r$//' /docker-entrypoint.d/10-resolver.sh /etc/nginx/conf.d/default.conf /etc/nginx/proxy_params \
    && chmod +x /docker-entrypoint.d/10-resolver.sh

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s \
    CMD wget -qO- http://127.0.0.1/health >/dev/null || exit 1
