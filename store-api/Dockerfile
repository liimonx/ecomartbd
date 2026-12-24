FROM dunglas/frankenphp:1-php8.4
WORKDIR /app
RUN install-php-extensions pdo_pgsql mbstring intl bcmath zip opcache
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
COPY . .
RUN composer install --no-dev --prefer-dist --no-interaction --optimize-autoloader
CMD ["sh", "-c", "exec frankenphp php-server --root public --listen :${PORT:-8080}"]
