# ---- Build stage ----
FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /build
COPY pom.xml .
RUN mvn -B -q dependency:go-offline
COPY src ./src
# compile + copy runtime dependencies next to the classes (no fat jar: keeps JAX-WS service files intact)
RUN mvn -B -q -Dmaven.test.skip=true package dependency:copy-dependencies \
    -DincludeScope=runtime -DoutputDirectory=target/lib

# ---- Runtime stage ----
FROM eclipse-temurin:17-jre
RUN useradd --system --create-home app
WORKDIR /app
COPY --from=build /build/target/classes ./classes
COPY --from=build /build/target/lib ./lib
USER app
EXPOSE 6002
CMD ["java", "-cp", "classes:lib/*", "com.university.course.MovieExtraPublish"]
