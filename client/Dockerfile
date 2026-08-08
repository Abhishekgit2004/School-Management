FROM node:22-alpine AS base
WORKDIR /app
COPY package*.json ./

FROM base AS development
RUN npm install
COPY . .
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]

FROM base AS build
ARG VITE_APP_NAME="School Management ERP"
ARG VITE_API_BASE_URL
ARG VITE_SOCKET_URL
ARG VITE_SOCKET_PATH=/socket.io
ARG VITE_DEFAULT_LANGUAGE=en
ARG VITE_SUPPORTED_LANGUAGES=en,hi,mr
ARG VITE_ENABLE_PWA=true
ARG VITE_VAPID_PUBLIC_KEY=""
ENV VITE_APP_NAME=$VITE_APP_NAME \
    VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_SOCKET_URL=$VITE_SOCKET_URL \
    VITE_SOCKET_PATH=$VITE_SOCKET_PATH \
    VITE_DEFAULT_LANGUAGE=$VITE_DEFAULT_LANGUAGE \
    VITE_SUPPORTED_LANGUAGES=$VITE_SUPPORTED_LANGUAGES \
    VITE_ENABLE_PWA=$VITE_ENABLE_PWA \
    VITE_VAPID_PUBLIC_KEY=$VITE_VAPID_PUBLIC_KEY
RUN npm install
COPY . .
RUN npm run build

FROM nginx:1.27-alpine AS production
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1
CMD ["nginx", "-g", "daemon off;"]
