# Stage 1: Build the JAR using Maven Wrapper and JDK 25
FROM eclipse-temurin:25-jdk AS build
WORKDIR /src

COPY mvnw .
COPY .mvn .mvn
COPY pom.xml .
RUN chmod +x mvnw && ./mvnw -B -ntp dependency:go-offline

COPY src ./src
RUN ./mvnw -B -ntp package -DskipTests

# Stage 2: Lightweight JRE runtime image
FROM eclipse-temurin:25-jre
WORKDIR /app

COPY --from=build /src/target/demo-*.jar app.jar
RUN useradd --create-home appuser
USER appuser

EXPOSE 8083
ENTRYPOINT ["java", "-jar", "app.jar"]
