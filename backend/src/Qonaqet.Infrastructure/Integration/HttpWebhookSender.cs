using System.Text;
using Qonaqet.Application.Abstractions.Services;

namespace Qonaqet.Infrastructure.Integration;

/// <summary>
/// Webhook-u partnyorun URL-inə POST edir (10 s timeout). 2xx uğurdur; qalan status və şəbəkə xətası uğursuz cəhddir. Cavab body-sinin yalnız
/// ilk hissəsi saxlanılır.
/// </summary>
public sealed class HttpWebhookSender(IHttpClientFactory clients) : IWebhookSender
{
    public const string ClientName = "webhooks";

    public const int SnippetLength = 500;

    public async Task<WebhookSendResult> SendAsync(WebhookRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        using var message = new HttpRequestMessage(HttpMethod.Post, request.Url)
        {
            Content = new StringContent(request.Body, Encoding.UTF8, "application/json"),
        };
        message.Headers.Add("X-Qonaqet-Event", request.EventType);
        message.Headers.Add("X-Qonaqet-Delivery", request.DeliveryId.ToString("D"));
        message.Headers.Add("X-Qonaqet-Timestamp", request.Timestamp);
        message.Headers.Add("X-Qonaqet-Signature", request.Signature);
        try
        {
            using var response = await clients.CreateClient(ClientName)
                .SendAsync(message, HttpCompletionOption.ResponseHeadersRead, cancellationToken).ConfigureAwait(false);
            return new WebhookSendResult(response.IsSuccessStatusCode, (int)response.StatusCode, await ReadSnippetAsync(response, cancellationToken).ConfigureAwait(false));
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException && !cancellationToken.IsCancellationRequested)
        {
            return new WebhookSendResult(false, null, ex.GetType().Name);
        }
    }

    /// <summary>Cavabdan ən çox <see cref="SnippetLength"/> simvol oxunur: partnyorun böyük cavabı yaddaşı doldura bilməz.</summary>
    private static async Task<string> ReadSnippetAsync(HttpResponseMessage response, CancellationToken cancellationToken)
    {
        var stream = await response.Content.ReadAsStreamAsync(cancellationToken).ConfigureAwait(false);
        await using (stream.ConfigureAwait(false))
        {
            using var reader = new StreamReader(stream, Encoding.UTF8);
            var buffer = new char[SnippetLength];
            var read = 0;
            while (read < buffer.Length)
            {
                var n = await reader.ReadAsync(buffer.AsMemory(read), cancellationToken).ConfigureAwait(false);
                if (n == 0)
                {
                    break;
                }

                read += n;
            }

            return new string(buffer, 0, read);
        }
    }
}
