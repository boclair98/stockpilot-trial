FROM node:22-alpine
WORKDIR /app
COPY build/trial/index.html build/trial/index.html
COPY trial/serve.mjs trial/start.mjs trial/
USER node
EXPOSE 8080
CMD ["node", "trial/start.mjs"]
