# The solar system is plain files (no server code), so a small web server is all it needs.
# In Coolify: Base Directory /solar-system, Build Pack Dockerfile, port 80.
FROM nginx:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY . /usr/share/nginx/html
# the build files themselves are not part of the website
RUN rm /usr/share/nginx/html/Dockerfile /usr/share/nginx/html/nginx.conf

EXPOSE 80
HEALTHCHECK --interval=30s --timeout=5s CMD wget -q --spider http://127.0.0.1/ || exit 1
