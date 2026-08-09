# --- Build stage ---
FROM node:20-alpine AS build
WORKDIR /app
COPY app/package.json ./
RUN npm install --production
COPY app/ ./

# --- Runtime stage ---
FROM node:20-alpine
WORKDIR /app
# Run as non-root user for security
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
COPY --from=build /app /app
USER appuser
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://localhost:3000/healthz || exit 1
CMD ["node", "server.js"]
