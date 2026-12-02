# Stage 1: Build
FROM mcr.microsoft.com/dotnet/sdk:7.0 AS build
WORKDIR /app

# Copy csproj and restore dependencies
COPY *.csproj ./
RUN dotnet restore

# Copy the rest of the source code
COPY . ./

# Build the project
RUN dotnet publish -c Release -o /out

# Stage 2: Runtime
FROM mcr.microsoft.com/dotnet/aspnet:7.0
WORKDIR /app

# Copy published files from build stage
COPY --from=build /out .

# Configuration (DB, secrets, PayPal) is injected at runtime by Docker Compose / the environment.
# Nothing sensitive is stored in the image. See the root .env.example for variable names.
ENV BILLING_SERVICE_PORT=5000

# Expose the port
EXPOSE 5000

# Run the service
ENTRYPOINT ["dotnet", "BillingService.dll"]
