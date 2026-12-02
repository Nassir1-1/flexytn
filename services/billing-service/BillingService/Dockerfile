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

# Set environment variables (can also be passed at runtime)
ENV BILLING_DB_SERVER=hopper.proxy.rlwy.net
ENV BILLING_DB_PORT=13996
ENV BILLING_DB_NAME=railway
ENV BILLING_DB_USER=root
ENV BILLING_DB_PASSWORD=TnScFaMwUroKPIiDZDfrZbIMoHQWpsWd
ENV BILLING_DB_ALLOWPUBLICKEYRETRIEVAL=true
ENV BILLING_DB_SSLMODE=None
ENV PARTNER_SECRET=your_partner_secret_here
ENV BILLING_SERVICE_PORT=5000

# Expose the port
EXPOSE 5000

# Run the service
ENTRYPOINT ["dotnet", "BillingService.dll"]
