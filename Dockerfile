# Image produksi NAKESA (web). Berisi halaman, API PHP, dan CSS yang sudah disusun; tanpa Laravel, slide, dan data demo
# (lihat .dockerignore). Cara memasang: docs/deploy.md
#
#   docker build -t nakesa .
#   docker run --rm -p 8080:80 --env-file .env -e APP_ENV=production nakesa     → http://localhost:8080

# ---------- 1. Susun CSS (pengganti Tailwind Play CDN, yang hanya untuk pengembangan) ----------
FROM node:24-alpine AS css
WORKDIR /kerja
RUN npm init -y >/dev/null && npm install --no-audit --no-fund tailwindcss@3.4.17
COPY . /app
RUN node /app/docker/build-css.mjs /app /kerja && rm -rf /app/docker/build-css.mjs /app/js/tailwind-setup.js

# ---------- 2. Server ----------
FROM php:8.3-apache
RUN a2enmod rewrite headers expires deflate \
 && mv "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini"
COPY docker/php.ini "$PHP_INI_DIR/conf.d/nakesa.ini"
COPY docker/apache.conf /etc/apache2/conf-enabled/nakesa.conf
COPY docker/mulai.sh /usr/local/bin/mulai
COPY --from=css /app /var/www/html
RUN chmod +x /usr/local/bin/mulai && rm -rf /var/www/html/docker
ENV APP_ENV=production
CMD ["mulai"]
