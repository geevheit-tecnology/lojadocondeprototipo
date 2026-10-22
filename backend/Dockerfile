FROM golang:1.26.10-alpine AS build
WORKDIR /app
COPY backend/go.mod backend/go.sum ./
RUN go mod download
COPY backend/ .
RUN CGO_ENABLED=0 go build -o /api ./cmd/api && CGO_ENABLED=0 go build -o /migrate ./cmd/migrate
FROM alpine:3.23
RUN apk add --no-cache ca-certificates && adduser -D -u 10001 conde
USER conde
WORKDIR /app
COPY --from=build /api /migrate ./
COPY migrations ./migrations
ENV HTTP_ADDR=:8080
EXPOSE 8080
CMD ["./api"]
