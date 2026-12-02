namespace BillingService.Model
{
    public class CreatePaypalOrderRequest
    {
        public string Email { get; set; } = null!;        // PayPal payer email
        public string Plan { get; set; } = null!;
        public string PartnerToken { get; set; } = null!;
    }
}
