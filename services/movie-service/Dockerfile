FROM node:18-alpine


RUN addgroup app
RUN adduser -S -G app app

WORKDIR /app

COPY package*.json ./


RUN npm install

COPY . .

RUN chown -R app:app .


USER app

EXPOSE 3000

CMD ["npm", "start"]
