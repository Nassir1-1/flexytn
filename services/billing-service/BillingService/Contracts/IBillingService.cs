using System;
using System.ServiceModel;
namespace BillingService.Contracts;

[ServiceContract]
public interface IBillingService
{
    [OperationContract]
    string AddSubscriber(
        string email,
        string plan,
        string status,
        DateTime startDate,
        DateTime endDate,
        string partnerAccessToken
    );

    [OperationContract]
    string ModifySubscriber(
        string email,
        string plan,
        string status,
        DateTime startDate,
        DateTime endDate,
        string partnerAccessToken
    );

    [OperationContract]
    string DeleteSubscriber(
        string email,
        string partnerAccessToken
    );
}
