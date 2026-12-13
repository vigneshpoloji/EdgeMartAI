# Shared checkout

All departments share authenticated pay-on-delivery checkout. The backend checks stored product prices and stock, calculates totals and offers, and commits the order with its stock reservations in one MongoDB Atlas transaction. Requests are idempotent. Buyer cancellation restores stock once before preparation begins.

Cash on Delivery is available across stores. A seller can add its receiving UPI ID under **Seller Studio → Store settings** to offer **UPI at delivery** on new orders. The buyer sees the store’s UPI ID and full total in **My orders** once the driver accepts pickup. At delivery, the buyer pays using a UPI app. The seller checks the order amount against the credit in their bank or UPI app, then records the 12-digit UPI reference in **Seller Studio → Orders**. The driver can then complete delivery.

UPI at delivery uses manual seller confirmation. EdgeMart AI does not initiate bank transfers, collect a payment PIN, or automatically check bank credits.

See [backend setup](../../../backend/README.md) and its Postman collection for the complete API flow.
