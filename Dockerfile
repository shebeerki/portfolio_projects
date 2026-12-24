# The frontend and backend stages build in parallel; the final image holds one program and the site.
FROM node:22-alpine AS web
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM golang:1.25-alpine AS api
WORKDIR /src
COPY backend/go.mod backend/go.sum ./
RUN go mod download
COPY backend/ ./
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /server ./cmd/server

FROM alpine:3.22
RUN adduser -D -u 10001 app && mkdir -p /data/uploads && chown app /data/uploads
COPY --from=api /server /usr/local/bin/server
COPY --from=web /web/dist /web
ENV WEB_DIR=/web UPLOAD_DIR=/data/uploads GIN_MODE=release
USER app
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=4s --start-period=20s CMD ["server", "healthcheck"]
CMD ["server"]
