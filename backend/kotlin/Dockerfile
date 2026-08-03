FROM gradle:8.10.2-jdk21 AS build
WORKDIR /app
COPY . .
RUN gradle --no-daemon installDist

FROM eclipse-temurin:21-jre
WORKDIR /opt/moni
COPY --from=build /app/build/install/moni-kotlin-api ./
EXPOSE 8080
CMD ["./bin/moni-kotlin-api"]
