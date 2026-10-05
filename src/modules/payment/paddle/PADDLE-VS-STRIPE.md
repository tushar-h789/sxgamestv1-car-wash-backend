# Stripe vs Paddle API Comparison

This document outlines the key differences between the Stripe and Paddle implementations in this project.

## Endpoint URLs

| Feature | Stripe | Paddle |
|---------|--------|--------|
| Create Subscription | `POST /payment/stripe/subscribe` | `POST /payment/paddle/subscribe` |
| Cancel Subscription | `POST /payment/stripe/cancel-subscription` | `POST /payment/paddle/cancel-subscription` |
| One-time Payment | `POST /payment/stripe/instant-payment` | `POST /payment/paddle/instant-payment` |
| Webhooks | `POST /payment/stripe/webhook` | `POST /payment/paddle/webhook` |

## Request/Response Format

Both implementations maintain the same request and response structure for easy migration:

### Subscription Creation
```json
// Request (same for both)
{
  "email": "user@example.com",
  "paymentMethodId": "payment_method_id",
  "userId": "user_uuid"
}

// Response (same structure)
{
  "success": true,
  "message": "Subscription created successfully!",
  "customerId": "customer_id",
  "subscriptionId": "subscription_id"
}
```

## Environment Variables

### Stripe
```env
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_MONTHLY_PRICE_ID=price_...
```

### Paddle
```env
PADDLE_API_KEY=your_api_key
PADDLE_API_URL=https://sandbox-api.paddle.com
PADDLE_WEBHOOK_SECRET=your_webhook_secret
PADDLE_MONTHLY_PRICE_ID=pri_...
```

## Database Storage

Both implementations use the same database columns for compatibility:

| Purpose | Column Name | Stripe Value | Paddle Value |
|---------|-------------|--------------|--------------|
| Customer ID | `stripe_customer_id` | `cus_...` | `ctm_...` |
| Subscription ID | `stripe_subscription_id` | `sub_...` | `sub_...` |
| Price ID | `stripe_price_id` | `price_...` | `pri_...` |

## Webhook Events

### Stripe Events
- `invoice.paid`
- `payment_intent.succeeded`
- `invoice.payment_failed`
- `customer.subscription.deleted`

### Paddle Events
- `transaction.completed`
- `transaction.payment_failed`
- `subscription.canceled`
- `subscription.updated`

## Key Implementation Differences

### API Communication
- **Stripe**: Uses official Stripe SDK with built-in error handling
- **Paddle**: Uses native fetch API with custom error handling

### Payment Processing
- **Stripe**: Payment Intent based flow
- **Paddle**: Transaction based flow

### Customer Management
- **Stripe**: Customer-centric approach
- **Paddle**: Transaction-centric approach

### Error Handling
- **Stripe**: SDK provides typed errors
- **Paddle**: Custom error parsing from API responses

## Migration Steps

To switch from Stripe to Paddle:

1. **Frontend**: Update payment collection to use Paddle.js instead of Stripe.js
2. **Backend**: Change endpoint URLs from `/stripe/` to `/paddle/`
3. **Environment**: Add Paddle environment variables
4. **Webhooks**: Update webhook URLs in payment provider dashboard
5. **Testing**: Verify all payment flows work correctly

## Testing

Both implementations support the same testing approach:
- Unit tests for controllers and services
- Integration tests with sandbox environments
- Webhook testing with provider simulators

The implementations are designed to be drop-in replacements for each other with minimal code changes required. 