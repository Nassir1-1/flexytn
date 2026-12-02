FROM eclipse-temurin:21-jdk-alpine


WORKDIR /app

COPY mvnw .
COPY .mvn .mvn
COPY pom.xml .


RUN chmod +x mvnw

RUN ./mvnw dependency:go-offline -B

COPY . .


RUN ./mvnw clean package -DskipTests

EXPOSE 8080

ENTRYPOINT ["java","-jar","target/authservice-0.0.1-SNAPSHOT.jar"]
