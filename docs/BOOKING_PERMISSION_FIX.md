# Sheba Mate Preview — booking permission fix

This is a **targeted Firestore Rules patch**, not a replacement for the whole ruleset.

## Confirmed mismatch

The customer app writes these required booking fields:

- `name`, `phone`, `service`, `date`, `time`, `address`, `extra`, `status`, `createdAt`

It may also write:

- Area: `serviceAreaId`, `serviceAreaName`
- Cart: `items`, `totalPrice`, `itemCount`, `price`

The old rules required `serviceArea` and allowed only that optional field. They therefore reject the current app payload when the area/cart fields are present. The old create condition also rejected signed-in OTP customers because it allowed only unauthenticated users or the admin.

## 1. Replace only the existing validBooking() function

Keep the existing `isAdmin()` function and all unrelated match blocks.

```javascript
function validBooking() {
  let data = request.resource.data;
  let keys = data.keys();

  return keys.hasAll([
    'name', 'phone', 'service', 'date', 'time',
    'address', 'extra', 'status', 'createdAt'
  ])
  && keys.hasOnly([
    'name', 'phone', 'service', 'date', 'time',
    'address', 'extra', 'status', 'createdAt',
    'serviceAreaId', 'serviceAreaName',
    'items', 'totalPrice', 'itemCount', 'price'
  ])
  && data.name is string
  && data.name.size() >= 2
  && data.name.size() <= 80
  && data.phone is string
  && data.phone.size() >= 7
  && data.phone.size() <= 20
  && data.service is string
  && data.service.size() > 0
  && data.service.size() <= 160
  && data.date is string
  && data.date.size() > 0
  && data.time is string
  && data.time.size() > 0
  && data.address is string
  && data.address.size() >= 5
  && data.address.size() <= 1000
  && data.extra is string
  && data.extra.size() <= 1000
  && data.status == 'Pending'
  && data.createdAt is timestamp

  && (!keys.hasAny(['serviceAreaId'])
      || (data.serviceAreaId is string && data.serviceAreaId.size() <= 200))
  && (!keys.hasAny(['serviceAreaName'])
      || (data.serviceAreaName is string && data.serviceAreaName.size() <= 120))

  && (!keys.hasAny(['items'])
      || (data.items is list && data.items.size() > 0 && data.items.size() <= 50))
  && (!keys.hasAny(['totalPrice'])
      || ((data.totalPrice is int || data.totalPrice is float) && data.totalPrice >= 0))
  && (!keys.hasAny(['itemCount'])
      || (data.itemCount is int && data.itemCount > 0))
  && (!keys.hasAny(['price'])
      || ((data.price is int || data.price is float) && data.price >= 0));
}
```

## 2. Change only the bookings create condition

In the existing `match /bookings/{bookingId}` block, replace:

```javascript
allow create: if validBooking()
  && (request.auth == null || isAdmin());
```

with:

```javascript
allow create: if validBooking();
```

This permits both Guest bookings (unauthenticated) and OTP-authenticated customer bookings, while retaining the field/type/size validation above. Keep the existing admin-only read/delete/update rules unchanged.

## 3. Important: preserve the rest of the rules

Do not replace the full Firestore ruleset with this document. Keep all existing `orderTracking`, services, locations, serviceAreas, banners, categories, settings, promoPosters, notifications, and deny-all match blocks exactly as they are. This patch is not deployed automatically by GitHub Pages; it must be merged into the existing rules in Firebase Console.

## 4. Test after applying in Firebase Console

1. Guest customer submits a simple booking — should succeed.
2. OTP-signed-in customer submits a simple booking — should succeed.
3. Customer submits a cart booking with `items`, `totalPrice`, `itemCount`, and `price` — should succeed.
4. Customer submits a booking with an enabled service area (`serviceAreaId` and `serviceAreaName`) — should succeed.
5. Non-admin customer attempts to read all bookings — should remain denied.
6. Non-admin customer attempts to update or delete a booking — should remain denied.
7. Admin reads bookings and updates status — should continue to work.

If the Rules editor reports a syntax error, do not publish; copy the exact error and review it first.
