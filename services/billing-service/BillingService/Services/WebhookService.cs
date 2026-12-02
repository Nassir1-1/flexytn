using Microsoft.AspNetCore.Mvc;
using BillingService.Model;
using BillingService.Utils;
using System.Security.Claims;

namespace BillingService.Services
{
    [ApiController]
    [Route("api/webhook/paypal")]
    public class PaypalWebhookController : ControllerBase
    {
        private readonly BillingServiceImpl _billingService;

        public PaypalWebhookController(BillingServiceImpl billingService)
        {
            _billingService = billingService;
        }

        [HttpPost]
        public IActionResult ReceiveWebhook([FromBody] PaypalWebhookRequest payload)
        {
            try
            {
                // Validate partner token and extract email from 'sub'
                ClaimsPrincipal principal = TokenValidator.Validate(payload.PartnerToken);

                string authEmail = principal.FindFirst(ClaimTypes.Email)?.Value
                                   ?? principal.FindFirst("sub")?.Value 
                                   ?? throw new UnauthorizedAccessException("Partner token has no email or sub claim");

                var now = DateTime.UtcNow;
                int months = payload.Plan switch
                {
                    "1 month" => 1,
                    "3 months" => 3,
                    "1 year" => 12,
                    _ => 1
                };

                switch (payload.Status.ToUpper())
                {
                    case "COMPLETED":
                        bool updated = _billingService.ModifySubscriber(
                            authEmail,
                            payload.Plan,
                            "ACTIVE",
                            now,
                            now.AddMonths(months),
                            payload.PartnerToken
                        ) == "Subscriber updated";

                        if (!updated)
                        {
                            _billingService.AddSubscriber(
                                authEmail,
                                payload.Plan,
                                "ACTIVE",
                                now,
                                now.AddMonths(months),
                                payload.PartnerToken
                            );
                        }
                        break;

                    case "CANCELED":
                        _billingService.DeleteSubscriber(authEmail, payload.PartnerToken);
                        break;

                    default:
                        return BadRequest("Invalid status value");
                }

                return Ok("Webhook processed successfully");
            }
            catch (UnauthorizedAccessException uex)
            {
                return Unauthorized($"Invalid partner token: {uex.Message}");
            }
            catch (Exception ex)
            {
                return BadRequest($"Error processing webhook: {ex.Message}");
            }
        }
    }

    // ----------------- Webhook DTO -----------------
    public class PaypalWebhookRequest
    {
        public string Plan { get; set; } = default!;
        public string Status { get; set; } = default!;          // "COMPLETED" or "CANCELED"
        public string PartnerToken { get; set; } = default!;   // Mandatory
    }
}