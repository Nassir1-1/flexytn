using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.DependencyInjection;
using SoapCore;
using BillingService.Contracts;
using BillingService.Services;
using BillingService.Utils;
using BillingService.Middleware;

var builder = WebApplication.CreateBuilder(args);

EnvLoader.Load();

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowReact", policy =>
    {
        policy.WithOrigins("http://localhost:3001") // React app URL
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});
builder.Services.AddControllers();

// Register SOAP service
builder.Services.AddSoapCore();
builder.Services.AddSingleton<IBillingService, BillingServiceImpl>();

// Register services for dependency injection
builder.Services.AddSingleton<BillingServiceImpl>();
builder.Services.AddSingleton<PaypalService>();

var app = builder.Build();

// Configure Kestrel port from .env
var port = int.Parse(EnvLoader.BillingServicePort);
app.Urls.Clear();
app.Urls.Add($"http://*:{port}");

// ADD THIS LINE - Enable CORS
app.UseCors("AllowReact");

app.UseRouting();

// Add PayPal token validation middleware
app.UsePaypalTokenValidation();

app.UseEndpoints(endpoints =>
{
    // SOAP endpoint
    endpoints.UseSoapEndpoint<IBillingService>(
        "/BillingService.svc",
        new SoapEncoderOptions(),
        SoapSerializer.XmlSerializer
    );

    // REST API controllers
    endpoints.MapControllers();
});

app.Run();