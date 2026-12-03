using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using BillingService.Model;
using BillingService.Utils;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Net.Cache;
using System.Security.Claims;
using Microsoft.IdentityModel.Tokens;


namespace BillingService.Services
{
    [ApiController]
    [Route("api/paypal")]
    public class PaypalService : ControllerBase
    {
        private readonly string clientID;
        private readonly string secret;
        private readonly string URL;
        private readonly HttpClient http;
        private readonly BillingServiceImpl _billingService;
        private readonly string baseUrl;
        private readonly string moviesPageUrl;
        private readonly ILogger<PaypalService> _logger;
        private readonly string jwtSecret = EnvLoader.PartnerSecret;

        public PaypalService(
            IConfiguration config, 
            BillingServiceImpl billingService,
            ILogger<PaypalService> logger)
        {
            clientID = config["PaypalSettings:ClientId"]!;
            secret = config["PaypalSettings:Secret"]!;
            URL = config["PaypalSettings:URL"] ?? "https://api-m.sandbox.paypal.com";
            baseUrl = config["AppSettings:BaseUrl"] ?? "http://localhost:5000";
            moviesPageUrl = config["AppSettings:MoviesPageUrl"] ?? $"{baseUrl}/movies";
            http = new HttpClient();
            _billingService = billingService;
            _logger = logger;

            if (string.IsNullOrEmpty(clientID) || string.IsNullOrEmpty(secret))
                _logger.LogWarning("PayPal credentials are not configured: payments will fail until PAYPAL_CLIENT_ID and PAYPAL_SECRET are set.");
            else
                _logger.LogInformation("PayPal Service initialized.");
        }

        // ----------------- Get PayPal Access Token -----------------
        private async Task<string> GetPaypalAccessTokenAsync()
        {
            try
            {
                var tokenUrl = $"{URL}/v1/oauth2/token";
                var authToken = Convert.ToBase64String(Encoding.UTF8.GetBytes($"{clientID}:{secret}"));

                using var request = new HttpRequestMessage(HttpMethod.Post, tokenUrl);
                request.Headers.Authorization = new AuthenticationHeaderValue("Basic", authToken);
                request.Content = new FormUrlEncodedContent(new Dictionary<string, string>
                {
                    { "grant_type", "client_credentials" }
                });

                _logger.LogInformation("Requesting PayPal access token...");
                var response = await http.SendAsync(request);
                var content = await response.Content.ReadAsStringAsync();
                
                if (!response.IsSuccessStatusCode)
                {
                    _logger.LogError($"Failed to get PayPal access token. Status: {response.StatusCode}, Response: {content}");
                    throw new Exception($"Failed to get PayPal access token: {content}");
                }

                var data = JsonSerializer.Deserialize<JsonElement>(content);
                var accessToken = data.GetProperty("access_token").GetString()!;
                _logger.LogInformation("Successfully obtained PayPal access token");
                return accessToken;
            }
            catch (Exception ex)
            {
                _logger.LogError($"Error getting PayPal access token: {ex.Message}");
                throw;
            }
        }




private string ExtractEmailFromBearer()
{
    // 1. Check Authorization header exists
    if (!Request.Headers.TryGetValue("Authorization", out var header))
        throw new UnauthorizedAccessException("Missing Authorization header");

    var authHeader = header.ToString();

    if (!authHeader.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
        throw new UnauthorizedAccessException("Authorization must be Bearer");

    // 2. Extract token
    var token = authHeader.Substring("Bearer ".Length).Trim();

    // 3. Validate token using TokenValidator
    var principal = TokenValidator.Validate(token);
    foreach (var claim in principal.Claims)
{
    Console.WriteLine($"Type: {claim.Type}, Value: {claim.Value}");
}

    // 4. Try to find email in common claim types
    string? email = principal.FindFirst("email")?.Value
                 ?? principal.FindFirst("emailAddress")?.Value
                 ?? principal.FindFirst(ClaimTypes.Email)?.Value
                ?? principal.FindFirst(ClaimTypes.NameIdentifier)?.Value
                 ?? principal.FindFirst("sub")?.Value;

    if (string.IsNullOrEmpty(email))
        throw new UnauthorizedAccessException("Email claim missing in token");

    return email;
}


        // ----------------- Create PayPal Order -----------------
        private async Task<(string OrderId, string ApprovalUrl)> CreatePaypalOrderAsync(string email, string plan)
        {
            
            
            
            try
            {
                decimal amount = plan switch
                {
                    "1 month" => 5.00m,
                    "3 months" => 12.00m,
                    "1 year" => 40.00m,
                    _ => throw new Exception("Invalid plan")
                };

                var paypalToken = await GetPaypalAccessTokenAsync();

                var orderPayload = new
                {
                    intent = "CAPTURE",
                    purchase_units = new[]
                    {
                        new
                        {
                            amount = new
                            {
                                currency_code = "USD",
                                value = amount.ToString("F2")
                            },
                            description = $"Subscription: {plan}",
                            custom_id = email
                        }
                    },
                    application_context = new
                    {
                        brand_name = "My SaaS Example",
                        return_url = $"{baseUrl}/api/paypal/paypal-success?email={Uri.EscapeDataString(email)}&plan={Uri.EscapeDataString(plan)}",
                        cancel_url = $"{baseUrl}/api/paypal/paypal-cancel?email={Uri.EscapeDataString(email)}&plan={Uri.EscapeDataString(plan)}",
                        landing_page = "BILLING",
                        user_action = "PAY_NOW",
                        shipping_preference = "NO_SHIPPING"
                    }
                };

                var jsonPayload = JsonSerializer.Serialize(orderPayload, new JsonSerializerOptions 
                { 
                    WriteIndented = true 
                });
                
                _logger.LogInformation($"Creating PayPal order for {email}, plan: {plan}, amount: ${amount}");
                _logger.LogDebug($"Order payload: {jsonPayload}");
                
                using var request = new HttpRequestMessage(HttpMethod.Post, $"{URL}/v2/checkout/orders");
                request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", paypalToken);
                request.Content = new StringContent(jsonPayload, Encoding.UTF8, "application/json");

                var response = await http.SendAsync(request);
                var content = await response.Content.ReadAsStringAsync();
                
                if (!response.IsSuccessStatusCode)
                {
                    _logger.LogError($"PayPal order creation failed. Status: {response.StatusCode}, Response: {content}");
                    throw new Exception($"PayPal order creation failed: {content}");
                }

                using var doc = JsonDocument.Parse(content);
                var orderId = doc.RootElement.GetProperty("id").GetString()!;
                var approvalUrl = doc.RootElement.GetProperty("links")
                    .EnumerateArray()
                    .First(l => l.GetProperty("rel").GetString() == "approve")
                    .GetProperty("href")
                    .GetString()!;

                _logger.LogInformation($"PayPal order created successfully - Order ID: {orderId}");
                _logger.LogInformation($"Approval URL: {approvalUrl}");
                
                return (orderId, approvalUrl);
            }
            catch (Exception ex)
            {
                _logger.LogError($"Error creating PayPal order: {ex.Message}");
                throw;
            }
        }

        // ----------------- Create Order Endpoint -----------------
        [HttpPost("create-order")]
        public async Task<IActionResult> CreateOrder([FromBody] CreatePaypalOrderRequest request)
        {
            string email;

            try
            {
                // 1. AUTHENTICATION
                email = ExtractEmailFromBearer();
            }
            catch (UnauthorizedAccessException ex)
            {
                return Unauthorized(new { error = ex.Message });
            }
            catch (SecurityTokenException ex)
            {
                return Unauthorized(new { error = "Invalid or expired token" });
            }

            // 2. INPUT VALIDATION
            if (string.IsNullOrEmpty(request.Plan))
            {
                return BadRequest(new { error = "Plan is required" });
            }

            _logger.LogInformation($"Creating order request received - Email: {email}, Plan: {request.Plan}");

            // 3. BUSINESS LOGIC
            var (hasActiveSubscription, currentPlan, endDate) =
                _billingService.CheckSubscription(email);

            if (hasActiveSubscription)
            {
                return Ok(new
                {
                    success = true,
                    alreadyPaid = true,
                    redirectUrl = moviesPageUrl,
                    currentPlan,
                    expiresAt = endDate,
                    message = $"You already have an active {currentPlan} subscription"
                });
            }

            var (orderId, approvalUrl) =
                await CreatePaypalOrderAsync(email, request.Plan);

            return Ok(new
            {
                success = true,
                alreadyPaid = false,
                orderId,
                approvalUrl
            });
        }

        // ----------------- Success Handler -----------------
        [HttpGet("paypal-success")]
        [AllowAnonymous] // Allow PayPal to call this without authentication
        public async Task<IActionResult> PaypalSuccess(
            [FromQuery] string token, 
            [FromQuery] string email, 
            [FromQuery] string plan)
        {
            try
            {
                _logger.LogInformation($"Payment success callback - Token: {token}, Email: {email}, Plan: {plan}");
                
                var paypalToken = await GetPaypalAccessTokenAsync();

                using var captureRequest = new HttpRequestMessage(
                    HttpMethod.Post, 
                    $"{URL}/v2/checkout/orders/{token}/capture");
                captureRequest.Headers.Authorization = new AuthenticationHeaderValue("Bearer", paypalToken);
                captureRequest.Content = new StringContent("{}", Encoding.UTF8, "application/json");

                _logger.LogInformation($"Capturing payment for order: {token}");
                var captureResponse = await http.SendAsync(captureRequest);
                var captureContent = await captureResponse.Content.ReadAsStringAsync();

                if (!captureResponse.IsSuccessStatusCode)
                {
                    _logger.LogError($"Payment capture failed. Status: {captureResponse.StatusCode}, Response: {captureContent}");
                    throw new Exception($"Failed to capture payment: {captureContent}");
                }

                _logger.LogInformation($"Payment captured successfully for {email}");
                _logger.LogDebug($"Capture response: {captureContent}");
                
                // Parse capture response to get transaction details
                using var captureDoc = JsonDocument.Parse(captureContent);
                
                // Safely get status
                string status = "UNKNOWN";
                if (captureDoc.RootElement.TryGetProperty("status", out var statusProperty))
                {
                    status = statusProperty.GetString() ?? "UNKNOWN";
                }
                
                _logger.LogInformation($"Payment status: {status}");
                
                if (status != "COMPLETED")
                {
                    _logger.LogWarning($"Payment status is {status}, expected COMPLETED. Full response: {captureContent}");
                    // Continue anyway - some sandbox payments might have different statuses
                }

                // Add subscriber to database
                var now = DateTime.UtcNow;
                var monthsToAdd = plan switch
                {
                    "1 month" => 1,
                    "3 months" => 3,
                    "1 year" => 12,
                    _ => 1
                };

                try
                {
                    _logger.LogInformation($"Adding subscriber to database: {email}");
                    _billingService.AddSubscriber(
                        email, 
                        plan, 
                        "ACTIVE", 
                        now, 
                        now.AddMonths(monthsToAdd), 
                        token);
                    _logger.LogInformation($"Subscription activated for {email}");
                }
                catch (Exception dbEx)
                {
                    _logger.LogError($"Database error while adding subscriber: {dbEx.Message}");
                    _logger.LogError($"Stack trace: {dbEx.StackTrace}");
                    throw new Exception($"Payment captured but failed to activate subscription: {dbEx.Message}");
                }

                // Return success page
                var html = $@"
                    <!DOCTYPE html>
                    <html>
                    <head>
                        <title>Payment Successful</title>
                        <meta charset='utf-8'>
                        <meta name='viewport' content='width=device-width, initial-scale=1'>
                        <style>
                            body {{ 
                                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
                                display: flex;
                                justify-content: center;
                                align-items: center;
                                min-height: 100vh;
                                margin: 0;
                                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                            }}
                            .container {{
                                background: white;
                                padding: 40px;
                                border-radius: 10px;
                                box-shadow: 0 10px 40px rgba(0,0,0,0.2);
                                text-align: center;
                                max-width: 500px;
                            }}
                            .success-icon {{
                                width: 80px;
                                height: 80px;
                                background: #4CAF50;
                                border-radius: 50%;
                                display: flex;
                                align-items: center;
                                justify-content: center;
                                margin: 0 auto 20px;
                                font-size: 48px;
                                color: white;
                            }}
                            h1 {{ 
                                color: #4CAF50; 
                                margin: 10px 0;
                            }}
                            .details {{
                                background: #f5f5f5;
                                padding: 20px;
                                border-radius: 5px;
                                margin: 20px 0;
                                text-align: left;
                            }}
                            .detail-row {{
                                display: flex;
                                justify-content: space-between;
                                margin: 10px 0;
                                padding: 5px 0;
                                border-bottom: 1px solid #e0e0e0;
                            }}
                            .detail-label {{
                                font-weight: bold;
                                color: #666;
                            }}
                            .detail-value {{
                                color: #333;
                            }}
                            .transaction-id {{
                                font-family: monospace;
                                font-size: 12px;
                                word-break: break-all;
                            }}
                            .close-button {{
                                background: #667eea;
                                color: white;
                                border: none;
                                padding: 12px 30px;
                                border-radius: 5px;
                                font-size: 16px;
                                cursor: pointer;
                                margin-top: 20px;
                            }}
                            .close-button:hover {{
                                background: #5568d3;
                            }}
                        </style>
                    </head>
                    <body>
                        <div class='container'>
                            <div class='success-icon'>✓</div>
                            <h1>Payment Successful!</h1>
                            <p>Your subscription has been activated successfully.</p>
                            
                            <div class='details'>
                                <div class='detail-row'>
                                    <span class='detail-label'>Email:</span>
                                    <span class='detail-value'>{email}</span>
                                </div>
                                <div class='detail-row'>
                                    <span class='detail-label'>Plan:</span>
                                    <span class='detail-value'>{plan}</span>
                                </div>
                                <div class='detail-row'>
                                    <span class='detail-label'>Status:</span>
                                    <span class='detail-value'>ACTIVE</span>
                                </div>
                                <div class='detail-row'>
                                    <span class='detail-label'>Transaction ID:</span>
                                    <span class='detail-value transaction-id'>{token}</span>
                                </div>
                            </div>
                            
                            <p style='color: #666; font-size: 14px;'>
                                You can now close this window and return to the application.
                            </p>
                            
                            <button class='close-button' onclick='window.close()'>Close Window</button>
                        </div>
                    </body>
                    </html>
                ";
                
                return Content(html, "text/html");
            }
            catch (Exception ex)
            {
                _logger.LogError($"Error in PaypalSuccess: {ex.Message}");
                _logger.LogError($"Error type: {ex.GetType().Name}");
                _logger.LogError($"Stack trace: {ex.StackTrace}");
                if (ex.InnerException != null)
                {
                    _logger.LogError($"Inner exception: {ex.InnerException.Message}");
                }
                
                var errorHtml = $@"
                    <!DOCTYPE html>
                    <html>
                    <head>
                        <title>Payment Error</title>
                        <meta charset='utf-8'>
                        <style>
                            body {{ 
                                font-family: Arial, sans-serif; 
                                display: flex;
                                justify-content: center;
                                align-items: center;
                                min-height: 100vh;
                                margin: 0;
                                background: #f5f5f5;
                            }}
                            .container {{
                                background: white;
                                padding: 40px;
                                border-radius: 10px;
                                box-shadow: 0 2px 10px rgba(0,0,0,0.1);
                                text-align: center;
                                max-width: 500px;
                            }}
                            .error-icon {{
                                font-size: 48px;
                                color: #f44336;
                            }}
                            h1 {{ color: #f44336; }}
                            .error-message {{
                                background: #ffebee;
                                padding: 15px;
                                border-radius: 5px;
                                margin: 20px 0;
                                color: #c62828;
                                font-family: monospace;
                                font-size: 12px;
                                word-break: break-word;
                            }}
                        </style>
                    </head>
                    <body>
                        <div class='container'>
                            <div class='error-icon'>✗</div>
                            <h1>Payment Processing Error</h1>
                            <p>There was an error processing your payment.</p>
                            <div class='error-message'>{ex.Message}</div>
                            <p>Please contact support or try again.</p>
                        </div>
                    </body>
                    </html>
                ";
                
                return Content(errorHtml, "text/html");
            }
        }

        // ----------------- Cancel Handler -----------------
        [HttpGet("paypal-cancel")]
        [AllowAnonymous] // Allow PayPal to call this without authentication
        public IActionResult PaypalCancel([FromQuery] string email, [FromQuery] string plan)
        {
            _logger.LogInformation($"Payment cancelled - Email: {email}, Plan: {plan}");
            
            var html = $@"
                <!DOCTYPE html>
                <html>
                <head>
                    <title>Payment Cancelled</title>
                    <meta charset='utf-8'>
                    <meta name='viewport' content='width=device-width, initial-scale=1'>
                    <style>
                        body {{ 
                            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
                            display: flex;
                            justify-content: center;
                            align-items: center;
                            min-height: 100vh;
                            margin: 0;
                            background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
                        }}
                        .container {{
                            background: white;
                            padding: 40px;
                            border-radius: 10px;
                            box-shadow: 0 10px 40px rgba(0,0,0,0.2);
                            text-align: center;
                            max-width: 500px;
                        }}
                        .cancel-icon {{
                            width: 80px;
                            height: 80px;
                            background: #ff9800;
                            border-radius: 50%;
                            display: flex;
                            align-items: center;
                            justify-content: center;
                            margin: 0 auto 20px;
                            font-size: 48px;
                            color: white;
                        }}
                        h1 {{ 
                            color: #ff9800; 
                            margin: 10px 0;
                        }}
                        .details {{
                            background: #fff3e0;
                            padding: 20px;
                            border-radius: 5px;
                            margin: 20px 0;
                        }}
                        .button {{
                            background: #ff9800;
                            color: white;
                            border: none;
                            padding: 12px 30px;
                            border-radius: 5px;
                            font-size: 16px;
                            cursor: pointer;
                            margin: 5px;
                            text-decoration: none;
                            display: inline-block;
                        }}
                        .button:hover {{
                            background: #f57c00;
                        }}
                        .button-secondary {{
                            background: #9e9e9e;
                        }}
                        .button-secondary:hover {{
                            background: #757575;
                        }}
                    </style>
                </head>
                <body>
                    <div class='container'>
                        <div class='cancel-icon'>⚠</div>
                        <h1>Payment Cancelled</h1>
                        <p>Your payment was not completed.</p>
                        
                        <div class='details'>
                            <p><strong>Email:</strong> {email}</p>
                            <p><strong>Plan:</strong> {plan}</p>
                        </div>
                        
                        <p style='color: #666;'>
                            No charges have been made to your account.<br>
                            You can try again or close this window.
                        </p>
                        
                        <div style='margin-top: 20px;'>
                            <button class='button button-secondary' onclick='window.close()'>Close Window</button>
                        </div>
                    </div>
                </body>
                </html>
            ";
            
            return Content(html, "text/html");
        }

        // ----------------- Check Subscription Status -----------------
        [HttpGet("check-subscription")]
        public IActionResult CheckSubscription()
{
    string email;

    try
    {
        email = ExtractEmailFromBearer();
    }
    catch (UnauthorizedAccessException ex)
    {
        return Unauthorized(new { error = ex.Message });
    }
    catch (SecurityTokenException)
    {
        return Unauthorized(new { error = "Invalid or expired token" });
    }

    _logger.LogInformation($"Checking subscription status for: {email}");

    var (hasActiveSubscription, plan, endDate) =
        _billingService.CheckSubscription(email);

    if (hasActiveSubscription)
    {
        return Ok(new
        {
            hasPaid = true,
            status = "ACTIVE",
            plan,
            endDate,
            message = "User has an active subscription. No need to repay."
        });
    }

    return Ok(new
    {
        hasPaid = false,
        status = "INACTIVE",
        message = "User needs to purchase a subscription."
    });
}

        // ----------------- Get Order Details (for debugging) -----------------
        [HttpGet("order/{orderId}")]
        public async Task<IActionResult> GetOrderDetails(string orderId)
        {
            try
            {
                var paypalToken = await GetPaypalAccessTokenAsync();

                using var request = new HttpRequestMessage(HttpMethod.Get, $"{URL}/v2/checkout/orders/{orderId}");
                request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", paypalToken);

                var response = await http.SendAsync(request);
                var content = await response.Content.ReadAsStringAsync();

                if (!response.IsSuccessStatusCode)
                {
                    return BadRequest(new { error = content });
                }

                return Ok(JsonSerializer.Deserialize<JsonElement>(content));
            }
            catch (Exception ex)
            {
                _logger.LogError($"Error getting order details: {ex.Message}");
                return BadRequest(new { error = ex.Message });
            }
        }
    }

    // ----------------- DTOs -----------------
    public class CreatePaypalOrderRequest
    {
        public string Plan { get; set; } = default!;
    }
}