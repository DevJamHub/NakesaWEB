#!/bin/sh
# Dijalankan setiap kali server dinyalakan: port dan alamat website mengikuti pengaturan hosting.
set -e

# Render dan hosting sejenis menentukan port lewat variabel PORT.
PORT="${PORT:-80}"
sed -ri "s/^Listen [0-9]+/Listen $PORT/" /etc/apache2/ports.conf
sed -ri "s/<VirtualHost \*:[0-9]+>/<VirtualHost *:$PORT>/" /etc/apache2/sites-available/000-default.conf

# Alamat utama halaman publik (canonical, robots.txt, sitemap.xml) di repo masih http://localhost:3000.
ALAMAT="${APP_URL:-$RENDER_EXTERNAL_URL}"
if [ -n "$ALAMAT" ]; then
  cd /var/www/html
  sed -i "s#http://localhost:3000#${ALAMAT%/}#g" html/index.html layanan/index.html robots.txt sitemap.xml
fi
# Laravel API (Week 9-14) hanya ada di laptop.
sed -i '/<link rel="preconnect" href="http:\/\/localhost:8000"/d' /var/www/html/layanan/index.html

exec apache2-foreground
